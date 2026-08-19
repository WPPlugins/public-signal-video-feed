<?php
/**
 * Remove Public Signal Video Feed settings and cached playlist data.
 *
 * @package PublicSignalVideoFeed
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

$psvf_cache_keys = get_option( 'psvf_cache_keys', array() );

if ( is_array( $psvf_cache_keys ) ) {
	foreach ( $psvf_cache_keys as $psvf_cache_key ) {
		if ( is_string( $psvf_cache_key ) && 0 === strpos( $psvf_cache_key, 'psvf_yt_' ) ) {
			delete_transient( $psvf_cache_key );
		}
	}
}

$psvf_options = array(
	'psvf_youtube_api_key',
	'psvf_cache_duration',
	'psvf_color_bg',
	'psvf_color_title',
	'psvf_color_meta',
	'psvf_color_border',
	'psvf_cache_buster',
	'psvf_cache_keys',
);

foreach ( $psvf_options as $psvf_option ) {
	delete_option( $psvf_option );
}
