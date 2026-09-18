/**
 * Video Feed admin settings behavior.
 */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const colorPattern = /^(#([a-f0-9]{3}|[a-f0-9]{4}|[a-f0-9]{6}|[a-f0-9]{8})|var\(--[a-z0-9_-]+(,\s*#([a-f0-9]{3}|[a-f0-9]{4}|[a-f0-9]{6}|[a-f0-9]{8}))?\))$/i;
        const colorInputs = document.querySelectorAll('[data-psvf-color-input]');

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
