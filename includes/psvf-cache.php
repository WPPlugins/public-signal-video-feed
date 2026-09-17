<?php
/**
 * Expiring cache tracking and refresh coordination, also used during uninstall.
 *
 * @package PublicSignalVideoFeed
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Remove an option only if it still belongs to the observed owner.
 *
 * @param string $name  Internal option name.
 * @param string $value Observed database value.
 * @return bool Whether the row was removed.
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
 * Acquire a database-backed lease shared by all PHP workers and cache backends.
 *
 * @param string $cache_key Playlist cache key.
 * @return string|false Lease token, or false when another worker is refreshing.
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
 * Track each transient independently so concurrent playlists cannot lose entries.
 *
 * @param string $cache_key Cache key.
 * @param int    $expires   Absolute expiration time.
 * @return void
 */
function psvf_track_cache_key( $cache_key, $expires ) {
	update_option( 'psvf_cache_entry_' . $cache_key, $expires, false );
	if ( ! wp_next_scheduled( 'psvf_prune_caches' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'psvf_prune_caches' );
	}
}

/**
 * Clean legacy tracking and current records in bounded database batches.
 *
 * Transient deletion uses WordPress APIs, including persistent object caches.
 * Keyset pagination prevents skipped rows while entries are being removed.
 *
 * @param bool $all Whether to remove live entries as well as expired entries.
 * @return void
 */
function psvf_cleanup_cache_records( $all = false ) {
	global $wpdb;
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
 * Invalidate all current-site playlist data, including in-flight generations.
 *
 * @return void
 */
function psvf_delete_tracked_caches() {
	update_option( 'psvf_cache_buster', wp_generate_uuid4(), false );
	psvf_cleanup_cache_records( true );
}

/**
 * React to integration changes through the Settings API, CLI, or option APIs.
 *
 * @param string $option Changed option name.
 * @return void
 */
function psvf_invalidate_integration_cache( $option ) {
	if ( in_array( $option, array( 'psvf_youtube_api_key', 'psvf_cache_duration' ), true ) ) {
		psvf_delete_tracked_caches();
	}
}
