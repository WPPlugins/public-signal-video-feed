<?php
/**
 * Remove settings, credentials, and caches from every site using the plugin.
 *
 * @package PublicSignalVideoFeed
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

require_once __DIR__ . '/includes/psvf-cache.php';

/**
 * Remove plugin data in the current site's option and transient namespaces.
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
				restore_current_blog();
			}
		}
		$psvf_count   = count( $psvf_sites );
		$psvf_offset += $psvf_count;
	} while ( 100 === $psvf_count );
} else {
	psvf_uninstall_site();
}
