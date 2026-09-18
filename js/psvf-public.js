/**
 * Shared native dialog playback. The browser isolates background focus,
 * including when keyboard navigation crosses the player iframe boundary.
 */
(function () {
    'use strict';

    function initializePlayer() {
        const modal = document.getElementById('psvf-modal-backdrop');
        const iframe = document.getElementById('psvf-modal-iframe');
        const closeButton = document.getElementById('psvf-modal-close');
        let trigger = null;

        if (!modal || !iframe || !closeButton || typeof modal.showModal !== 'function') {
            return;
        }

        document.addEventListener('click', function (event) {
            const link = event.target && typeof event.target.closest === 'function'
                ? event.target.closest('.psvf-open-modal') : null;
            if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
                return;
            }

            const videoId = link.getAttribute('data-videoid') || '';
            if (!/^[A-Za-z0-9_-]{6,}$/.test(videoId)) {
                return;
            }

            event.preventDefault();
            trigger = link;
            modal.showModal();
            iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;
            document.body.classList.add('psvf-modal-open');
            closeButton.focus();
        });

        closeButton.addEventListener('click', function () {
            modal.close();
        });

        // An explicit boundary after the frame avoids browser-dependent wrapping
        // back into the frame when its final player control loses focus.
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

        // Native Escape/cancel, the close button, and backdrop all share cleanup.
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
