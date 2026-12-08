/**
 * Shared video playback using a native modal dialog.
 *
 * The browser makes background content inert. Parent-page handlers manage
 * opening, closing, source cleanup, and return focus, but cannot handle keys
 * dispatched inside YouTube's separate-origin player document.
 *
 * @since 1.0.0
 * @since 1.0.3 Replaced class-based playback with native dialog behavior.
 */
(function () {
    'use strict';

    /**
     * Connects feed links to the shared footer dialog after its markup exists.
     *
     * Ordinary YouTube links remain usable if markup or native dialog support
     * is missing. One delegated listener serves every interactive feed.
     *
     * @since 1.0.3
     *
     * @return {void}
     */
    function initializePlayer() {
        const modal = document.getElementById('psvf-modal-backdrop');
        const iframe = document.getElementById('psvf-modal-iframe');
        const closeButton = document.getElementById('psvf-modal-close');
        let trigger = null;

        if (!modal || !iframe || !closeButton || typeof modal.showModal !== 'function') {
            return;
        }

        function getPlaybackLink(event) {
            // Preserve browser actions such as opening a card in another tab.
            if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
                return null;
            }
            const link = event.target && typeof event.target.closest === 'function'
                ? event.target.closest('.psvf-open-modal') : null;
            return link && /^[A-Za-z0-9_-]{6,}$/.test(link.dataset.videoid || '') ? link : null;
        }

        document.addEventListener('mousedown', function (event) {
            // Avoid briefly focusing the card before click can open the dialog.
            // Canceling the press leaves the click and keyboard activation intact.
            if (getPlaybackLink(event)) {
                event.preventDefault();
            }
        });

        document.addEventListener('click', function (event) {
            const link = getPlaybackLink(event);
            if (!link) {
                return;
            }

            event.preventDefault();
            trigger = link;
            modal.showModal();
            iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(link.dataset.videoid)}?autoplay=1&rel=0`;
            document.body.classList.add('psvf-modal-open');
            closeButton.focus();
        });

        closeButton.addEventListener('click', function () {
            modal.close();
        });

        // Some browsers wrap back into the frame after its final control.
        // The trailing focus guard provides a forward Tab path back to Close.
        const focusEnd = document.getElementById('psvf-modal-focus-end');
        if (focusEnd) {
            focusEnd.addEventListener('focus', function () {
                closeButton.focus();
            });
        }

        modal.addEventListener('click', function (event) {
            if (event.target === modal) {
                modal.close();
            }
        });

        // Every dialog close shares cleanup. Native Escape applies when focus is
        // in this document; player-frame keys cannot be intercepted here.
        modal.addEventListener('close', function () {
            // A queued close event must not clear a player that has already reopened.
            if (modal.open) {
                return;
            }
            iframe.removeAttribute('src');
            document.body.classList.remove('psvf-modal-open');
            if (trigger && trigger.isConnected) {
                trigger.focus();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializePlayer, { once: true });
    } else {
        initializePlayer();
    }
}());
