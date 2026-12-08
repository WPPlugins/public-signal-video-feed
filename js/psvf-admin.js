/**
 * Color previews and accessible validation feedback for plugin settings.
 *
 * @since 1.0.0
 */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        // Manual fields accept hex colors and CSS variables with hex fallbacks.
        // This preview check is advisory; PHP validates and saves the settings.
        const colorPattern = /^(#([a-f0-9]{3}|[a-f0-9]{4}|[a-f0-9]{6}|[a-f0-9]{8})|var\(--[a-z0-9_-]+(,\s*#([a-f0-9]{3}|[a-f0-9]{4}|[a-f0-9]{6}|[a-f0-9]{8}))?\))$/i;
        const colorInputs = document.querySelectorAll('[data-psvf-color-input]');

        /**
         * Updates a field's swatch, invalid state, and descriptive error message.
         *
         * The field's data attribute identifies its matching preview. The error
         * element uses the field ID plus '-error' and is linked in PHP markup.
         * Empty input restores inheritance and displays a neutral swatch.
         *
         * @since 1.0.0
         * @since 1.0.3 Added accessible invalid-state and error-message updates.
         *
         * @param {HTMLInputElement} input Color setting field to preview.
         * @return {void}
         */
        function updateColorPreview(input) {
            const preview = document.querySelector('[data-psvf-color-preview="' + input.getAttribute('data-psvf-color-input') + '"]');
            const value = input.value.trim();

            if (!preview) {
                return;
            }

            const error = document.getElementById(input.id + '-error');
            const invalid = value !== '' && !colorPattern.test(value);
            input.setAttribute('aria-invalid', invalid ? 'true' : 'false');
            if (error) {
                error.hidden = !invalid;
            }

            if (!value) {
                preview.style.setProperty('--psvf-preview-color', 'transparent');
                preview.classList.remove('psvf-color-preview-invalid');
                return;
            }

            if (invalid) {
                preview.style.setProperty('--psvf-preview-color', 'transparent');
                preview.classList.add('psvf-color-preview-invalid');
                return;
            }

            preview.style.setProperty('--psvf-preview-color', value);
            preview.classList.remove('psvf-color-preview-invalid');
        }

        colorInputs.forEach(function (input) {
            updateColorPreview(input);

            input.addEventListener('input', function () {
                updateColorPreview(input);
            });
        });
    });
}());
