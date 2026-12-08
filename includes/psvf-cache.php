<?php
/**
 * Playlist cache tracking and database-backed refresh leases.
 *
 * This file can also be loaded by uninstall.php without the plugin bootstrap.
 *
 * @since 1.0.2
 * @package PublicSignalVideoFeed
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Removes an option only when its stored value matches the observed value.
 *
 * Used for both lease ownership and tracking-record expiry checks. An exact
 * match prevents cleanup from deleting a record replaced by another request.
 *
 * @since 1.0.2
 *
 * @global wpdb $wpdb WordPress database abstraction object.
 *
 * @param string $name  Internal option name.
 * @param string $value Observed database value.
 * @return bool True if removed; false if no value matched or the query failed.
 */
function psvf_delete_owned_option( $name, $value ) {
	global $wpdb;

	// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- A conditional delete is required to avoid releasing another request's lock.
	$deleted = $wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name = %s AND option_value = %s", $name, $value ) );
	if ( $deleted ) {
		wp_cache_delete( $name, 'options' );
		wp_cache_delete( 'notoptions', 'options' );
	}
	return (bool) $deleted;
}

/**
 * Acquires an exclusive refresh lease in the current site's options table.
 *
 * Tokens contain a Unix expiry timestamp followed by a UUID, separated by a
 * colon. The 30-second lease permits recovery after an interrupted refresh.
 * Callers release a lease using its complete token, never its name alone.
 *
 * @since 1.0.2
 *
 * @global wpdb $wpdb WordPress database abstraction object.
 *
 * @param string $cache_key Playlist cache key.
 * @return string|false Lease token, or false if occupied or insertion failed.
 */
function psvf_acquire_refresh_lock( $cache_key ) {
	global $wpdb;
	$name = 'psvf_refresh_' . $cache_key;

	// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- Locks must read the database directly, bypassing request-local option caches.
	$previous = $wpdb->get_var( $wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", $name ) );
	if ( null !== $previous && (int) $previous <= time() ) {
		psvf_delete_owned_option( $name, $previous );
	}

	$token = ( time() + 30 ) . ':' . wp_generate_uuid4();
	// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- INSERT IGNORE provides exclusive acquisition without overwriting an existing owner.
	$added = $wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO {$wpdb->options} (option_name, option_value, autoload) VALUES (%s, %s, 'no')", $name, $token ) );
	return $added ? $token : false;
}

/**
 * Tracks a transient's retention deadline and schedules expiry cleanup.
 *
 * Independent, non-autoloaded options avoid concurrent updates to a shared
 * playlist index. The deadline matches the transient's absolute expiry, not
 * its freshness period. WP-Cron prunes expired records daily.
 *
 * @since 1.0.0
 * @since 1.0.2 Replaced the shared index with independently expiring records.
 *
 * @param string $cache_key Cache key.
 * @param int    $expires   Absolute expiration time as a Unix timestamp.
 * @return void
 */
function psvf_track_cache_key( $cache_key, $expires ) {
	update_option( 'psvf_cache_entry_' . $cache_key, $expires, false );
	if ( ! wp_next_scheduled( 'psvf_prune_caches' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'psvf_prune_caches' );
	}
}

/**
 * Cleans legacy tracking, expired transients, and abandoned refresh leases.
 *
 * Transient deletion uses WordPress APIs, including persistent object caches.
 * Keyset pagination uses batches of 100 to avoid skipping deleted rows.
 * Active refreshes are skipped even during full cleanup. Their leases must
 * expire or be released before a later cleanup can safely remove their data.
 *
 * @since 1.0.2
 *
 * @global wpdb $wpdb WordPress database abstraction object.
 *
 * @param bool $all Optional. Whether to include unexpired tracking records.
 *                  Does not override active refresh leases. Default false.
 * @return void
 */
function psvf_cleanup_cache_records( $all = false ) {
	global $wpdb;
	// Remove the pre-1.0.2 index as well as the transients it still tracks.
	$legacy = get_option( 'psvf_cache_keys', array() );
	if ( is_array( $legacy ) ) {
		foreach ( $legacy as $key ) {
			if ( is_string( $key ) && 0 === strpos( $key, 'psvf_yt_' ) ) {
				delete_transient( $key );
			}
		}
	}
	delete_option( 'psvf_cache_keys' );

	$cursor = '';
	do {
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- Maintenance enumerates only plugin-owned records; results must not be cached.
		$rows  = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT option_name, option_value FROM {$wpdb->options} WHERE (option_name LIKE %s OR option_name LIKE %s) AND option_name > %s AND (%d = 1 OR CAST(option_value AS UNSIGNED) <= %d) ORDER BY option_name LIMIT 100",
				$wpdb->esc_like( 'psvf_cache_entry_psvf_yt_' ) . '%',
				$wpdb->esc_like( 'psvf_refresh_psvf_yt_' ) . '%',
				$cursor,
				(int) $all,
				time()
			)
		);
		$count = count( $rows );
		foreach ( $rows as $row ) {
			$cursor = $row->option_name;
			if ( 0 === strpos( $row->option_name, 'psvf_cache_entry_' ) ) {
				$key   = substr( $row->option_name, strlen( 'psvf_cache_entry_' ) );
				$lease = psvf_acquire_refresh_lock( $key );
				if ( false === $lease ) {
					// Cleanup and writers use the same lease to avoid deleting fresh data.
					continue;
				}
				try {
					// A refresh after enumeration may have extended this entry's lifetime.
					if ( psvf_delete_owned_option( $row->option_name, $row->option_value ) ) {
						delete_transient( $key );
					}
				} finally {
					psvf_delete_owned_option( 'psvf_refresh_' . $key, $lease );
				}
			} elseif ( (int) $row->option_value <= time() ) {
				psvf_delete_owned_option( $row->option_name, $row->option_value );
			}
		}
	} while ( 100 === $count );
}

/**
 * Advances the current site's cache generation and removes available records.
 *
 * Subsequent requests use a different cache identity. In-flight requests
 * are not canceled and may still write old-generation records; those records
 * remain unreachable through the new identity and expire normally.
 *
 * @since 1.0.0
 * @since 1.0.2 Added generation UUIDs and lease-aware cleanup.
 *
 * @return void
 */
function psvf_delete_tracked_caches() {
	update_option( 'psvf_cache_buster', wp_generate_uuid4(), false );
	psvf_cleanup_cache_records( true );
}

/**
 * Invalidates playlist caches when integration options change.
 *
 * Receives the option name from the added_option, updated_option, and
 * deleted_option actions so Settings API and programmatic writes agree.
 *
 * @since 1.0.2
 *
 * @param string $option Changed option name.
 * @return void
 */
function psvf_invalidate_integration_cache( $option ) {
	if ( in_array( $option, array( 'psvf_youtube_api_key', 'psvf_cache_duration' ), true ) ) {
		psvf_delete_tracked_caches();
	}
}
