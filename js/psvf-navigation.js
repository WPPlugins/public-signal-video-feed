/**
 * Progressive enhancement for independent, server-rendered video feeds.
 *
 * @since 1.1.0
 */
(function () {
    'use strict';

    /**
     * Enhances valid instances without depending on native-dialog support.
     *
     * @since 1.1.0
     *
     * @return {void}
     */
    function initialize() {
        if (!window.wp || !window.wp.i18n) {
            return;
        }
        const { __, _n, sprintf } = window.wp.i18n;
        if (typeof __ !== 'function' || typeof _n !== 'function' || typeof sprintf !== 'function') {
            return;
        }

        let formatNumber = String;
        try {
            const formatter = new Intl.NumberFormat(document.documentElement.lang || undefined);
            formatNumber = number => formatter.format(number);
        } catch (error) {
            // Invalid site language tags must not prevent access to the videos.
        }

        document.querySelectorAll('[data-psvf-navigation]').forEach(root => {
            if (root.hasAttribute('data-psvf-ready')) {
                return;
            }
            const grid = root.querySelector('.psvf-container');
            const controls = root.querySelector('[data-psvf-controls]');
            const status = root.querySelector('[data-psvf-status]');
            if (!grid || !controls || !status) {
                return;
            }
            const cards = Array.from(grid.children).filter(card => card.classList.contains('psvf-item'));
            const mode = root.dataset.psvfNavigation;
            const batch = Number(root.dataset.psvfPerPage);
            const total = Number(root.dataset.psvfTotal);
            const previous = controls.querySelector('[data-psvf-action="previous"]');
            const next = controls.querySelector('[data-psvf-action="next"]');
            const more = controls.querySelector('[data-psvf-action="load_more"]');
            const numbers = controls.querySelector('[data-psvf-pages]');
            const summary = controls.querySelector('[data-psvf-summary]');
            const numbered = root.dataset.psvfPageNumbers === 'true';

            // Treat incomplete or altered markup as an unenhanced feed, not a partial UI.
            if (!['pagination', 'load_more'].includes(mode) || !Number.isInteger(batch) || batch < 1 || batch > 100 ||
                !Number.isInteger(total) || total !== cards.length || total <= batch || cards.some(card => !card.querySelector('.psvf-open-modal')) ||
                !grid.id || (mode === 'pagination' && (!previous || !next || (numbered ? !numbers : !summary))) ||
                (mode === 'load_more' && (!more || !summary))) {
                return;
            }

            const pages = Math.ceil(total / batch);
            let page = 1;
            let shown = batch;

            /**
             * Gives numbered buttons a descriptive accessible label.
             *
             * @param {number} number One-based page number.
             * @return {string} Translated page label.
             */
            function pageLabel(number) {
                /* translators: 1: Page number, 2: Total number of pages. */
                return sprintf(__('Page %1$s of %2$s', 'public-signal-video-feed'), formatNumber(number), formatNumber(pages));
            }

            function renderNumbers() {
                // Match the PHP window: first/last and neighbors, at most seven items.
                const selected = Array.from(new Set([1, pages, page - 1, page, page + 1]))
                    .filter(number => number >= 1 && number <= pages).sort((a, b) => a - b);
                const items = [];
                selected.forEach(number => {
                    const last = items[items.length - 1];
                    if (last && number - last > 1) {
                        items.push(number - last === 2 ? last + 1 : 0);
                    }
                    items.push(number);
                });
                const fragment = document.createDocumentFragment();
                items.forEach(number => {
                    const item = document.createElement(number && number !== page ? 'button' : 'span');
                    if (!number) {
                        item.className = 'psvf-page-gap';
                        item.textContent = '\u2026';
                        item.setAttribute('aria-hidden', 'true');
                    } else {
                        item.textContent = formatNumber(number);
                        if (number === page) {
                            item.className = 'psvf-page-current';
                            item.setAttribute('aria-current', 'page');
                        } else {
                            item.type = 'button';
                            item.dataset.psvfPage = String(number);
                            item.setAttribute('aria-label', pageLabel(number));
                            item.setAttribute('aria-controls', grid.id);
                        }
                    }
                    fragment.appendChild(item);
                });
                numbers.replaceChildren(fragment);
            }

            /**
             * Starts the next Tab at the first new card without focusing a link.
             * The marker must sit outside the card so theme :focus-within rules
             * do not paint a card outline during a programmatic handoff.
             *
             * @since 1.1.0
             * @param {HTMLElement} card First newly visible card.
             * @return {void}
             */
            function focusResults(card) {
                const arrival = document.createElement('span');
                arrival.className = 'psvf-navigation-arrival';
                arrival.tabIndex = -1;
                arrival.setAttribute('role', 'group');
                arrival.setAttribute('aria-label', __('Video feed results', 'public-signal-video-feed'));
                arrival.addEventListener('blur', () => arrival.remove(), { once: true });
                grid.insertBefore(arrival, card);
                arrival.focus({ preventScroll: true });
            }

            function render(focusIndex) {
                const start = mode === 'pagination' ? (page - 1) * batch : 0;
                const end = mode === 'pagination' ? Math.min(page * batch, total) : shown;
                cards.forEach((card, index) => { card.hidden = index < start || index >= end; });
                if (mode === 'pagination') {
                    previous.disabled = page === 1;
                    next.disabled = page === pages;
                    if (numbered) {
                        renderNumbers();
                    }
                    if (summary) {
                        /* translators: 1: Current page number, 2: Total number of pages. */
                        summary.textContent = sprintf(__('%1$s of %2$s', 'public-signal-video-feed'), formatNumber(page), formatNumber(pages));
                    }
                } else {
                    /* translators: 1: Displayed videos, 2: Total feed videos. */
                    summary.textContent = sprintf(__('Showing %1$s of %2$s videos', 'public-signal-video-feed'), formatNumber(shown), formatNumber(total));
                }

                const firstCard = cards[focusIndex];
                // Move focus before hiding an exhausted Load more button.
                if (firstCard) {
                    focusResults(firstCard);
                }
                if (more) {
                    more.hidden = shown === total;
                }
                if (firstCard && typeof firstCard.scrollIntoView === 'function') {
                    // Align the first card explicitly after the layout shrinks on a short last page.
                    firstCard.scrollIntoView({ block: mode === 'pagination' ? 'start' : 'nearest', inline: 'nearest', behavior: 'instant' });
                }
            }

            function recover(userAction) {
                cards.forEach(card => { card.hidden = false; });
                if (userAction && controls.contains(document.activeElement)) {
                    focusResults(cards[0]);
                }
                controls.hidden = true;
                status.textContent = '';
                controls.removeEventListener('click', onClick);
                root.removeAttribute('data-psvf-ready');
            }

            function onClick(event) {
                const button = event.target.closest('button');
                if (!button || !controls.contains(button) || button.disabled) {
                    return;
                }
                try {
                    if (mode === 'pagination') {
                        let target = page;
                        if (button.dataset.psvfAction === 'previous') {
                            target--;
                        } else if (button.dataset.psvfAction === 'next') {
                            target++;
                        } else if (button.hasAttribute('data-psvf-page')) {
                            target = Number(button.dataset.psvfPage);
                        }
                        if (!Number.isInteger(target) || target < 1 || target > pages || target === page) {
                            return;
                        }
                        page = target;
                        const start = (page - 1) * batch;
                        render(start);
                        /* translators: 1: Current page, 2: Total pages, 3: First displayed video, 4: Last displayed video, 5: Total feed videos. */
                        status.textContent = sprintf(__('Page %1$s of %2$s. Showing videos %3$s to %4$s of %5$s.', 'public-signal-video-feed'),
                            formatNumber(page), formatNumber(pages), formatNumber(start + 1), formatNumber(Math.min(page * batch, total)), formatNumber(total));
                    } else if (button === more && shown < total) {
                        const start = shown;
                        shown = Math.min(shown + batch, total);
                        render(start);
                        const added = shown - start;
                        if (shown === total) {
                            /* translators: 1: Newly revealed videos, 2: Total feed videos. */
                            status.textContent = sprintf(_n('%1$s more video shown. All %2$s videos are now shown.', '%1$s more videos shown. All %2$s videos are now shown.', added, 'public-signal-video-feed'), formatNumber(added), formatNumber(total));
                        } else {
                            /* translators: 1: Newly revealed videos, 2: Displayed videos, 3: Total feed videos. */
                            status.textContent = sprintf(_n('%1$s more video shown. Showing %2$s of %3$s videos.', '%1$s more videos shown. Showing %2$s of %3$s videos.', added, 'public-signal-video-feed'), formatNumber(added), formatNumber(shown), formatNumber(total));
                        }
                    }
                } catch (error) {
                    recover(true);
                }
            }

            try {
                render();
                controls.addEventListener('click', onClick);
                root.setAttribute('data-psvf-ready', 'true');
                controls.hidden = false;
            } catch (error) {
                // One failed instance must not hide videos or prevent other feeds initializing.
                recover(false);
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize, { once: true });
    } else {
        initialize();
    }
})();
