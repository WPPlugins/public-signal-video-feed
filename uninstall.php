<?php
/**
 * Plugin uninstall entry point for site and Multisite data cleanup.
 *
 * Visits every site in a network because settings may remain after a site
 * deactivates the plugin. Only plugin-owned options, tracked caches, and the
 * maintenance schedule are targeted; active refresh leases are left to expire.
 *
 * @since 1.0.0
 * @package PublicSignalVideoFeed
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

// Share cache cleanup without loading the bootstrap or registering plugin hooks.
require_once __DIR__ . '/includes/psvf-cache.php';

/**
 * Removes plugin settings and available tracked caches from the current site.
 *
 * Cache cleanup respects active refresh leases; credential and settings removal
 * does not depend on those leases. Unrelated options and post content remain.
 *
 * @since 1.0.2
 *
 * @see psvf_cleanup_cache_records()
 *
 * @return void
 */
function psvf_uninstall_site() {
	psvf_cleanup_cache_records( true );
	wp_clear_scheduled_hook( 'psvf_prune_caches' );

	foreach ( array( 'psvf_youtube_api_key', 'psvf_cache_duration', 'psvf_color_bg', 'psvf_color_title', 'psvf_color_meta', 'psvf_color_border', 'psvf_cache_buster', 'psvf_cache_keys' ) as $option ) {
		delete_option( $option );
	}
}

if ( is_multisite() ) {
	// Fetch site IDs in batches rather than retaining the entire network in memory.
	$psvf_offset = 0;
	do {
		$psvf_sites = get_sites(
			array(
				'fields'  => 'ids',
				'number'  => 100,
				'offset'  => $psvf_offset,
				'orderby' => 'id',
				'order'   => 'ASC',
			)
		);
		foreach ( $psvf_sites as $psvf_site_id ) {
			switch_to_blog( $psvf_site_id );
			try {
				psvf_uninstall_site();
			} finally {
				// Restore the caller's site if site-specific cleanup throws.
				restore_current_blog();
			}
		}
		$psvf_count   = count( $psvf_sites );
		$psvf_offset += $psvf_count;
	} while ( 100 === $psvf_count );
} else {
	psvf_uninstall_site();
}
