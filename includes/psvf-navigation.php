<?php
/**
 * Shared configuration and server rendering for optional feed navigation.
 *
 * @since 1.1.0
 * @package PublicSignalVideoFeed
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Normalizes navigation settings supplied through the shared feed arguments.
 *
 * Counts accept whole numeric values or decimal digit strings from 1 to 100.
 * Invalid counts fall back to 12 rather than being rounded or made positive.
 * Preferences remain available in inactive modes so switching editor modes
 * does not discard them. This function does not read or write site settings.
 *
 * @since 1.1.0
 *
 * @see psvf_string_to_bool() For accepted boolean-like values.
 *
 * @param array $args {
 *     Optional. Feed arguments; unknown keys are ignored. Default empty array.
 *
 *     @type string           $navigation   'none', 'pagination', or 'load_more'.
 *                                         Case-insensitive. Default 'none'.
 *     @type int|float|string $per_page     Whole count from 1 to 100. Default 12.
 *     @type bool|string      $page_numbers Whether to show numbered page controls
 *                                         in Pagination mode. Default false.
 * }
 * @return array {
 *     Canonical settings for shared rendering and frontend initialization.
 *
 *     @type string $navigation   Validated navigation mode.
 *     @type int    $per_page     Validated batch size.
 *     @type bool   $page_numbers Preserved numbered-page preference.
 * }
 */
function psvf_normalize_navigation_settings( $args = array() ) {
	$args       = is_array( $args ) ? $args : array();
	$navigation = isset( $args['navigation'] ) && is_string( $args['navigation'] ) ? strtolower( trim( $args['navigation'] ) ) : 'none';

	if ( ! in_array( $navigation, array( 'none', 'pagination', 'load_more' ), true ) ) {
		$navigation = 'none';
	}

	$per_page = isset( $args['per_page'] ) ? $args['per_page'] : 12;
	if ( is_string( $per_page ) && 1 === preg_match( '/^[0-9]+$/', trim( $per_page ) ) ) {
		$per_page = (int) trim( $per_page );
	}

	// Reject booleans and fractions before integer conversion can change meaning.
	if ( ( is_int( $per_page ) || is_float( $per_page ) ) && $per_page >= 1 && $per_page <= 100 && floor( (float) $per_page ) === (float) $per_page ) {
		$per_page = (int) $per_page;
	} else {
		$per_page = 12;
	}

	return array(
		'navigation'   => $navigation,
		'per_page'     => $per_page,
		'page_numbers' => isset( $args['page_numbers'] ) && psvf_string_to_bool( $args['page_numbers'] ),
	);
}

/**
 * Builds per-instance navigation data after the feed's total limit is applied.
 *
 * A false result preserves the legacy rendering path for None and single-batch
 * feeds. Numbered controls are effective only in Pagination mode. Runtime IDs
 * are used on the frontend only; previews omit them to avoid collisions across
 * separate ServerSideRender requests inserted into the same editor document.
 *
 * @since 1.1.0
 *
 * @see psvf_normalize_navigation_settings() For the required settings shape.
 *
 * @param array $settings Normalized navigation settings.
 * @param int   $total    Video count after applying the total display limit.
 * @return array|false Settings plus counts, an instance number, and the id,
 *                     items_id, controls_id, and status_id strings; false when
 *                     navigation is unnecessary.
 */
function psvf_get_navigation_context( $settings, $total ) {
	$total = max( 0, (int) $total );
	if ( 'none' === $settings['navigation'] || $total <= $settings['per_page'] ) {
		return false;
	}

	static $instance_number = 0;
	++$instance_number;
	$id = wp_unique_id( 'psvf-feed-' );

	return array(
		'navigation'   => $settings['navigation'],
		'per_page'     => $settings['per_page'],
		'page_numbers' => 'pagination' === $settings['navigation'] && $settings['page_numbers'],
		'total'        => $total,
		'pages'        => (int) ceil( $total / $settings['per_page'] ),
		'number'       => $instance_number,
		'id'           => $id,
		'items_id'     => $id . '-videos',
		'controls_id'  => $id . '-controls',
		'status_id'    => $id . '-status',
	);
}

/**
 * Builds a bounded page-number window with zeroes marking noninteractive gaps.
 *
 * Includes the first/last page and the current page's immediate neighbors.
 * A single missing page is included instead of displaying an ellipsis.
 *
 * @since 1.1.0
 *
 * @param int $pages   Total page count.
 * @param int $current Optional. Current page, clamped to the range. Default 1.
 * @return int[] Page numbers and zero gap markers in ascending display order.
 */
function psvf_get_navigation_page_items( $pages, $current = 1 ) {
	$pages    = max( 1, (int) $pages );
	$current  = min( $pages, max( 1, (int) $current ) );
	$selected = array_unique( array( 1, $pages, $current - 1, $current, $current + 1 ) );
	sort( $selected, SORT_NUMERIC );
	$items    = array();
	$previous = 0;

	foreach ( $selected as $page ) {
		if ( $page < 1 || $page > $pages ) {
			continue;
		}
		if ( $previous && $page - $previous > 1 ) {
			$items[] = 2 === $page - $previous ? $previous + 1 : 0;
		}
		$items[]  = $page;
		$previous = $page;
	}
	return $items;
}

/**
 * Wraps a feed with initial controls and, on the frontend, enhancement metadata.
 *
 * Frontend controls stay hidden until JavaScript successfully initializes;
 * all permitted cards remain available without JavaScript. Preview controls
 * are visible but disabled and omit runtime IDs, configuration, and live regions.
 *
 * @since 1.1.0
 *
 * @see psvf_get_navigation_context() For the context fields.
 *
 * @param string $feed_html       Card HTML already escaped by the shared renderer.
 * @param array  $context         Per-instance navigation context.
 * @param bool   $interactive     Whether this is an interactive frontend feed.
 * @param string $style_attribute Optional. Validated palette declarations shared by cards and controls. Default empty.
 * @param bool   $border_disabled Optional. Whether an alpha hex disables borders. Default false.
 * @return string Complete feed and initial navigation markup.
 */
function psvf_render_navigation_feed( $feed_html, $context, $interactive, $style_attribute = '', $border_disabled = false ) {
	/* translators: %d: Feed instance number on the page. */
	$pagination_label = sprintf( __( 'Video feed %d pagination', 'public-signal-video-feed' ), $context['number'] );
	/* translators: %d: Feed instance number on the page. */
	$previous_label = sprintf( __( 'Previous page of video feed %d', 'public-signal-video-feed' ), $context['number'] );
	/* translators: %d: Feed instance number on the page. */
	$next_label = sprintf( __( 'Next page of video feed %d', 'public-signal-video-feed' ), $context['number'] );
	/* translators: %d: Feed instance number on the page. */
	$more_label = sprintf( __( 'Load more videos from video feed %d', 'public-signal-video-feed' ), $context['number'] );

	ob_start();
	?>
	<div
		class="psvf-feed<?php echo $interactive ? '' : ' psvf-feed-preview'; ?><?php echo $border_disabled ? ' psvf-border-disabled' : ''; ?>"
		<?php if ( '' !== $style_attribute ) : ?>
			style="<?php echo esc_attr( $style_attribute ); ?>"
		<?php endif; ?>
		<?php if ( $interactive ) : ?>
			id="<?php echo esc_attr( $context['id'] ); ?>"
			data-psvf-navigation="<?php echo esc_attr( $context['navigation'] ); ?>"
			data-psvf-per-page="<?php echo esc_attr( $context['per_page'] ); ?>"
			data-psvf-total="<?php echo esc_attr( $context['total'] ); ?>"
			data-psvf-page-numbers="<?php echo $context['page_numbers'] ? 'true' : 'false'; ?>"
		<?php endif; ?>
	>
		<?php
		// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Card HTML is generated and escaped by psvf_render_video_feed().
		echo $feed_html;
		?>
		<?php if ( 'pagination' === $context['navigation'] ) : ?>
			<nav
				class="psvf-feed-navigation psvf-pagination" data-psvf-controls
				aria-label="<?php echo esc_attr( $pagination_label ); ?>"
				<?php if ( $interactive ) : ?>
					id="<?php echo esc_attr( $context['controls_id'] ); ?>" hidden
				<?php endif; ?>
			>
				<button
					type="button" data-psvf-action="previous" disabled
					aria-label="<?php echo esc_attr( $previous_label ); ?>"
					<?php if ( $interactive ) : ?>
						aria-controls="<?php echo esc_attr( $context['items_id'] ); ?>"
					<?php endif; ?>
				><span class="psvf-nav-chevron" aria-hidden="true"></span><span class="psvf-nav-label"><?php esc_html_e( 'Previous', 'public-signal-video-feed' ); ?></span></button>
				<?php if ( $context['page_numbers'] ) : ?>
					<span data-psvf-pages>
						<?php foreach ( psvf_get_navigation_page_items( $context['pages'] ) as $page ) : ?>
							<?php if ( 0 === $page ) : ?>
								<span class="psvf-page-gap" aria-hidden="true">&hellip;</span>
							<?php else : ?>
								<?php
								/* translators: 1: Page number, 2: Total number of pages. */
								$page_label = sprintf( __( 'Page %1$s of %2$s', 'public-signal-video-feed' ), number_format_i18n( $page ), number_format_i18n( $context['pages'] ) );
								?>
								<?php if ( 1 === $page ) : ?>
									<span class="psvf-page-current" aria-current="page"><?php echo esc_html( number_format_i18n( $page ) ); ?></span>
								<?php else : ?>
									<button
										type="button" data-psvf-page="<?php echo esc_attr( $page ); ?>"
										aria-label="<?php echo esc_attr( $page_label ); ?>"
										<?php if ( $interactive ) : ?>
											aria-controls="<?php echo esc_attr( $context['items_id'] ); ?>"
										<?php endif; ?>
										<?php disabled( ! $interactive ); ?>
									><?php echo esc_html( number_format_i18n( $page ) ); ?></button>
								<?php endif; ?>
							<?php endif; ?>
						<?php endforeach; ?>
					</span>
				<?php endif; ?>
				<span class="psvf-nav-summary<?php echo $context['page_numbers'] ? ' psvf-compact-summary' : ''; ?>" data-psvf-summary>
					<?php
					/* translators: 1: Current page number, 2: Total number of pages. */
					printf( esc_html__( '%1$s of %2$s', 'public-signal-video-feed' ), esc_html( number_format_i18n( 1 ) ), esc_html( number_format_i18n( $context['pages'] ) ) );
					?>
				</span>
				<button
					type="button" data-psvf-action="next"
					aria-label="<?php echo esc_attr( $next_label ); ?>"
					<?php if ( $interactive ) : ?>
						aria-controls="<?php echo esc_attr( $context['items_id'] ); ?>"
					<?php endif; ?>
					<?php disabled( ! $interactive ); ?>
				><span class="psvf-nav-label"><?php esc_html_e( 'Next', 'public-signal-video-feed' ); ?></span><span class="psvf-nav-chevron" aria-hidden="true"></span></button>
			</nav>
		<?php else : ?>
			<div
				class="psvf-feed-navigation psvf-load-more" data-psvf-controls
				<?php if ( $interactive ) : ?>
					id="<?php echo esc_attr( $context['controls_id'] ); ?>" hidden
				<?php endif; ?>
			>
				<span class="psvf-nav-summary" data-psvf-summary>
					<?php
					/* translators: 1: Initially displayed videos, 2: Total feed videos. */
					printf( esc_html__( 'Showing %1$s of %2$s videos', 'public-signal-video-feed' ), esc_html( number_format_i18n( $context['per_page'] ) ), esc_html( number_format_i18n( $context['total'] ) ) );
					?>
				</span>
				<button
					type="button" data-psvf-action="load_more"
					aria-label="<?php echo esc_attr( $more_label ); ?>"
					<?php if ( $interactive ) : ?>
						aria-controls="<?php echo esc_attr( $context['items_id'] ); ?>"
					<?php endif; ?>
					<?php disabled( ! $interactive ); ?>
				><?php esc_html_e( 'Load more', 'public-signal-video-feed' ); ?></button>
			</div>
		<?php endif; ?>
		<?php if ( $interactive ) : ?>
			<p id="<?php echo esc_attr( $context['status_id'] ); ?>" class="psvf-navigation-status" role="status" aria-atomic="true" data-psvf-status></p>
		<?php endif; ?>
	</div>
	<?php
	return ob_get_clean();
}
