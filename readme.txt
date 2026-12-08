=== Public Signal Video Feed ===
Contributors: owenmccostis
Tags: youtube, video, playlist, embed, accessibility
Requires at least: 6.3
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html
Embed YouTube playlist feeds with live block previews, accessible playback, and flexible styling.

== Description ==

Display public YouTube playlists using the Video Feed block or shortcode.

Features include:

* Live block editor preview and responsive grid or list layouts.
* Video limits, channel display, and optional Pagination or Load more.
* Keyboard-friendly playback, focus management, and navigation announcements.
* Cached playlist data and a playlist fallback when API data is unavailable.
* Global colors, per-block overrides, and opt-in card shadows and hover lift.

This plugin requires a YouTube Data API v3 key supplied by the site administrator.

For setup and usage guides, see the [Public Signal Video Feed documentation](https://publicsignal.net/video-feed/docs/).

= External Services =

Public Signal Video Feed relies on services provided by Google and YouTube to retrieve and display playlist content.

When an uncached feed or block editor preview is rendered, the site sends the configured YouTube Data API key, the playlist identifier, and a pagination token when needed to the YouTube Data API endpoint at https://www.googleapis.com/youtube/v3/playlistItems. The API response is normalized and stored temporarily in WordPress transients for the configured freshness period, with up to 24 additional hours of retention for recovery when a refresh fails.

API pagination retrieves the playlist during a server refresh; it is separate from the optional visitor-facing Pagination and Load more controls. Those controls make no additional playlist API requests. Newly revealed cards may load thumbnail images in the visitor's browser.

Playlist thumbnail images load in a visitor's browser from the YouTube or Google-hosted image URLs returned by the API. The normal YouTube iframe player loads after a visitor selects a video. If API playlist data is unavailable, a fallback YouTube playlist iframe may load when the page loads. These browser requests can transmit technical information such as the visitor's IP address, browser user agent, referrer, and cookies to Google or YouTube.

Use of these services is subject to Google's terms and privacy policies:

* YouTube Data API: https://developers.google.com/youtube/v3
* Google APIs Terms of Service: https://developers.google.com/terms
* YouTube API Services Terms of Service: https://developers.google.com/youtube/terms/api-services-terms-of-service
* Google Privacy Policy: https://policies.google.com/privacy

== Installation ==

1. Install and activate Public Signal Video Feed from the Plugins screen, or upload its folder to `/wp-content/plugins/`.
2. Open Settings > Video Feed, enter a YouTube Data API v3 key, and save.
3. Add the Video Feed block to a post or page and enter a public YouTube playlist URL. Alternatively, use the shortcode below.

The block's Settings tab controls layout, limits, channel display, and navigation; Styles controls colors and card effects. The editor preview is noninteractive. Test playback and navigation on the published page.

Basic shortcode:

`[public_signal_video_feed url="https://www.youtube.com/playlist?list=PLAYLIST_ID"]`

Pagination example:

`[public_signal_video_feed url="https://www.youtube.com/playlist?list=PLAYLIST_ID" navigation="pagination" per_page="6" page_numbers="true" limit="20"]`

Load more example:

`[public_signal_video_feed url="https://www.youtube.com/playlist?list=PLAYLIST_ID" navigation="load_more" per_page="6" limit="20"]`

Replace `PLAYLIST_ID` with your playlist ID. Navigation defaults to `none`; `per_page` accepts 1-100 (default 12). Page numbers apply only to Pagination. The total `limit` applies across all pages or loads; controls are omitted when results fit in one batch. Card shadow and hover lift default to off.

See the [documentation](https://publicsignal.net/video-feed/docs/) for setup, all shortcode attributes, colors, and navigation details.

== Frequently Asked Questions ==

= How do I refresh a playlist? =

Use Clear Playlist Caches in Settings > Video Feed. Playlist data uses WordPress transients with a configurable freshness period (default 12 hours). Key or cache-duration changes invalidate cached data. Purge page caches separately if old HTML remains. See the [caching guide](https://publicsignal.net/video-feed/docs/).

= How many playlist items can be retrieved? =

Up to 500 playlist items per refresh. Private, deleted, or unusable entries can reduce the displayed count. Display limits apply after retrieval; split larger playlists if all items must appear.

= Can each block use different colors? =

Yes. Block Styles override global colors from Settings > Video Feed. Clearing an override restores the global value; empty global fields inherit the theme. Shortcodes use global colors.

= Does navigation change caching or existing feeds? =

Existing feeds remain unpaginated unless navigation is enabled. Both modes organize cards already in the initial HTML, without reducing API retrieval or page weight. Use a total limit or smaller playlist for lighter pages. Each feed has independent state that resets on reload and is not stored in URLs or browser storage.

= What happens without JavaScript? =

All permitted cards remain visible and link to YouTube; navigation controls stay hidden. Failed initialization also leaves cards available. Fallback embeds do not use feed navigation.

= Are the navigation controls accessible? =

Native buttons support keyboard use. Updates are announced, and the next Tab reaches the first new video. Focus indicators follow the site or browser. Test playback, captions, and announcements with your theme and assistive technology; see the [documentation](https://publicsignal.net/video-feed/docs/).

= What happens if the YouTube API is unavailable? =

The plugin shows a generic availability message and provides a YouTube playlist fallback when possible.

== Screenshots ==

1. A video feed of YouTube's All-Time Most Viewed Music playlist in a grid layout.
2. Fully responsive layouts seamlessly adapt to mobile, tablet, and desktop screens.
3. A keyboard-friendly modal player allows visitors to watch videos without leaving your site.
4. Configure cache settings and set a global default color palette for video feeds.

== Changelog ==

= 1.1.0 =

* Added optional, responsive, and accessible Pagination and Load More navigation for blocks and shortcodes, with a configurable batch size and optional page numbers for Pagination.
* Made video card shadows and hover lift effects opt-in through block Styles and shortcode attributes.
* Refined video card focus styling to preserve rounded thumbnails and prevent unintended outlines when opening and closing playback, while maintaining keyboard accessibility.
* Tested with WordPress 7.2.

= 1.0.3 =

* Fixed outdated JavaScript files in version 1.0.2 that prevented the video player modal from displaying correctly.

= 1.0.2 =

* Improved accessibility, keyboard navigation, and responsive video display.
* Improved cache reliability and handling of plugin setting changes.
* Improved settings validation and localized video timestamps.
* Improved Multisite uninstall cleanup.

= 1.0.1 =

* Improved compatibility with the fully iframed block editor in WordPress 7.1.
* Tested with WordPress 7.1.

= 1.0.0 =

* Initial release.

== Upgrade Notice ==

= 1.1.0 =

Adds optional Pagination and Load more. Existing feeds keep their layout and navigation settings. Enable card shadows or hover lift in block Styles or shortcode attributes to keep those effects.

= 1.0.3 =

Fixes the video player modal not displaying due to outdated JavaScript files in 1.0.2. Updating is recommended for all 1.0.2 installations.

= 1.0.2 =

Improves cache reliability, keyboard accessibility, responsive layouts, settings validation, and Multisite data cleanup. Playlist data refreshes using the new cache format.

= 1.0.1 =

WordPress 7.1 compatibility update for block editor previews.

= 1.0.0 =

Initial release.
