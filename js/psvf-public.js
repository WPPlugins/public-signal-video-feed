/**
 * Video Feed public modal behavior.
 */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const modal = document.getElementById('psvf-modal-backdrop');
        const iframe = document.getElementById('psvf-modal-iframe');
        const closeBtn = document.getElementById('psvf-modal-close');
        const videoIdPattern = /^[A-Za-z0-9_-]{6,}$/;
        const focusableSelector = 'button, [href], iframe, input, select, textarea, [tabindex]:not([tabindex="-1"])';

        let lastFocusedElement = null;

        if (!modal || !iframe || !closeBtn) {
            return;
        }

        function isModalOpen() {
            return modal.classList.contains('psvf-modal-active');
        }

        /**
         * Keep keyboard users inside the active dialog until it closes.
         */
        function trapFocus(event) {
            const focusable = modal.querySelectorAll(focusableSelector);

            if (!focusable.length) {
                return;
            }

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }

        /**
         * Open the shared modal and load the selected YouTube video.
         */
        function openModal(videoId, triggerElement) {
            if (!videoIdPattern.test(videoId)) {
                return;
            }

            lastFocusedElement = triggerElement;
            iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;

            modal.classList.remove('psvf-modal-hidden');
            modal.classList.add('psvf-modal-active');
            modal.setAttribute('aria-hidden', 'false');
            document.body.classList.add('psvf-modal-open');

            // Move focus after the class change so assistive tech sees the dialog as visible.
            window.setTimeout(function () {
                closeBtn.focus();
            }, 50);
        }

        /**
         * Close the modal, stop playback, and restore focus to the opening link.
         */
        function closeModal() {
            modal.classList.remove('psvf-modal-active');
            modal.classList.add('psvf-modal-hidden');
            modal.setAttribute('aria-hidden', 'true');
            iframe.src = '';
            document.body.classList.remove('psvf-modal-open');

            if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
                lastFocusedElement.focus();
            }
        }

        /**
         * Use one delegated listener so every shortcode instance can share the same modal.
         */
        document.addEventListener('click', function (event) {
            if (!(event.target instanceof Element)) {
                return;
            }

            const trigger = event.target.closest('.psvf-open-modal');

            if (!trigger) {
                return;
            }

            event.preventDefault();
            openModal(trigger.getAttribute('data-videoid') || '', trigger);
        });

        closeBtn.addEventListener('click', closeModal);

        modal.addEventListener('click', function (event) {
            if (event.target === modal) {
                closeModal();
            }
        });

        document.addEventListener('keydown', function (event) {
            if (!isModalOpen()) {
                return;
            }

            if (event.key === 'Escape') {
                closeModal();
            } else if (event.key === 'Tab') {
                trapFocus(event);
            }
        });
    });
}());
