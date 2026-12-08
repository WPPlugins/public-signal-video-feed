/**
 * Dynamic Video Feed block controls and noninteractive server-rendered previews.
 *
 * Block metadata is supplied by PHP from block.json before this script runs.
 * WordPress provides the editor dependencies through the registered handles.
 *
 * @since 1.0.0
 * @since 1.1.0 Adds optional navigation and validated batch-size controls.
 */
(function (blocks, blockEditor, components, element, i18n, serverSideRender, blockMetadata) {
    'use strict';

    if (!blocks || !blockEditor || !components || !element || !i18n || !serverSideRender || !blockMetadata) {
        return;
    }

    const el = element.createElement;
    const InspectorControls = blockEditor.InspectorControls;
    const PanelColorSettings = blockEditor.PanelColorSettings;
    const useBlockProps = blockEditor.useBlockProps;
    const PanelBody = components.PanelBody;
    const Placeholder = components.Placeholder;
    const SelectControl = components.SelectControl;
    const Spinner = components.Spinner;
    const TextControl = components.TextControl;
    const ToggleControl = components.ToggleControl;
    const ServerSideRender = serverSideRender;
    const __ = i18n.__;

    /**
     * Validates batch sizes without rounding fractions or coercing empty input.
     *
     * Matches the shared PHP normalizer's accepted count range. Invalid drafts
     * remain local to the input and never reach block attributes or previews.
     *
     * @since 1.1.0
     *
     * @param {number|string} value Saved value or input draft.
     * @return {number|null} Whole count from 1 to 100, or null for invalid input.
     */
    function getPerPageCount(value) {
        if (typeof value === 'string' && /^[0-9]+$/.test(value.trim())) {
            value = Number(value.trim());
        }
        return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 100 ? value : null;
    }

    /**
     * Keeps editable number drafts separate from the last valid block value.
     *
     * External attribute updates, including undo/redo, resynchronize the field.
     * Leaving an invalid draft restores the saved count without changing it.
     *
     * @since 1.1.0
     *
     * @param {Object}   props               Control properties.
     * @param {number}   props.value         Saved batch size.
     * @param {string}   props.navigation    Active navigation mode.
     * @param {Function} props.setAttributes WordPress attribute update callback.
     * @return {Object} WordPress number input with associated validation help.
     */
    function PerPageControl(props) {
        const count = getPerPageCount(props.value) || blockMetadata.attributes.perPage.default;
        const [draft, setDraft] = element.useState(String(count));
        const invalid = getPerPageCount(draft) === null;

        element.useEffect(function () {
            setDraft(String(count));
        }, [count]);

        return el(TextControl, {
            label: __('Videos per page', 'public-signal-video-feed'),
            help: invalid
                ? __('Enter a whole number from 1 to 100.', 'public-signal-video-feed')
                : props.navigation === 'load_more'
                    ? __('Videos shown initially and added with each load.', 'public-signal-video-feed')
                    : __('Videos shown on each page.', 'public-signal-video-feed'),
            type: 'number',
            min: 1,
            max: 100,
            step: 1,
            value: draft,
            'aria-invalid': invalid,
            onChange: function (value) {
                setDraft(value);
                const next = getPerPageCount(value);
                if (next !== null) {
                    props.setAttributes({ perPage: next });
                }
            },
            onBlur: function () {
                setDraft(String(count));
            }
        });
    }

    /**
     * Prevents preview links and player targets from navigating or playing.
     *
     * Capture handlers protect the editor if interactive markup reaches the
     * preview. PHP normally renders inert cards and omits fallback iframes.
     *
     * @since 1.0.0
     *
     * @param {Object} event React click or keyboard event from the preview.
     * @return {void}
     */
    function stopPreviewInteraction(event) {
        // Iframed editors use a separate DOM realm, so avoid realm-sensitive instanceof checks.
        if (!event.target || typeof event.target.closest !== 'function' || !event.target.closest('a, .psvf-open-modal, iframe')) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
    }

    /**
     * Builds a setup placeholder or a guarded server-rendered feed preview.
     *
     * ServerSideRender sends the attributes to the registered PHP renderer,
     * keeping preview layout and feed data consistent with published output.
     *
     * @since 1.0.0
     *
     * @param {Object} attributes Current block attributes defined in block.json.
     * @return {Object} WordPress element containing the placeholder or preview.
     */
    function getPreview(attributes) {
        if (!attributes.url) {
            return el(
                Placeholder,
                {
                    icon: 'playlist-video',
                    label: __('Video Feed', 'public-signal-video-feed')
                },
                el('p', {}, __('Add a YouTube playlist URL in the block settings.', 'public-signal-video-feed'))
            );
        }

        return el(
            'div',
            {
                className: 'psvf-editor-preview',
                onClickCapture: stopPreviewInteraction,
                onKeyDownCapture: function (event) {
                    if (event.key === 'Enter' || event.key === ' ') {
                        stopPreviewInteraction(event);
                    }
                }
            },
            el(ServerSideRender, {
                block: blockMetadata.name,
                attributes: attributes,
                LoadingResponsePlaceholder: function () {
                    return el(Spinner);
                }
            })
        );
    }

    /**
     * Builds the feed's content and layout controls in the Settings inspector.
     *
     * @since 1.0.0
     * @since 1.1.0 Exposes navigation without discarding inactive preferences.
     *
     * @param {Object}   attributes    Current block attributes.
     * @param {Function} setAttributes WordPress callback for attribute updates.
     * @return {Object} WordPress element containing the feed controls.
     */
    function getInspectorControls(attributes, setAttributes) {
        const navigation = ['pagination', 'load_more'].includes(attributes.navigation) ? attributes.navigation : 'none';

        return el(
            InspectorControls,
            {},
            el(
                PanelBody,
                {
                    title: __('Feed Settings', 'public-signal-video-feed'),
                    initialOpen: true
                },
                el(TextControl, {
                    label: __('YouTube Playlist URL', 'public-signal-video-feed'),
                    value: attributes.url,
                    onChange: function (value) {
                        setAttributes({ url: value });
                    }
                }),
                el(SelectControl, {
                    label: __('Layout', 'public-signal-video-feed'),
                    value: attributes.layout,
                    options: [
                        {
                            label: __('Grid', 'public-signal-video-feed'),
                            value: 'grid'
                        },
                        {
                            label: __('List', 'public-signal-video-feed'),
                            value: 'list'
                        }
                    ],
                    onChange: function (value) {
                        setAttributes({ layout: value });
                    }
                }),
                el(TextControl, {
                    label: __('Video Limit', 'public-signal-video-feed'),
                    help: __('Maximum videos across all pages or loads. Use 0 for all retrieved videos (up to 500 playlist items).', 'public-signal-video-feed'),
                    type: 'number',
                    min: 0,
                    value: attributes.limit,
                    onChange: function (value) {
                        setAttributes({ limit: parseInt(value, 10) || 0 });
                    }
                }),
                el(SelectControl, {
                    label: __('Navigation', 'public-signal-video-feed'),
                    value: navigation,
                    options: [
                        { label: __('None', 'public-signal-video-feed'), value: 'none' },
                        { label: __('Pagination', 'public-signal-video-feed'), value: 'pagination' },
                        { label: __('Load more', 'public-signal-video-feed'), value: 'load_more' }
                    ],
                    onChange: function (value) {
                        setAttributes({ navigation: value });
                    }
                }),
                navigation !== 'none' && el(PerPageControl, {
                    value: attributes.perPage,
                    navigation: navigation,
                    setAttributes: setAttributes
                }),
                navigation === 'pagination' && el(ToggleControl, {
                    label: __('Show page numbers', 'public-signal-video-feed'),
                    checked: attributes.pageNumbers === true,
                    onChange: function (value) {
                        setAttributes({ pageNumbers: value });
                    }
                }),
                el(ToggleControl, {
                    label: __('Show Channel', 'public-signal-video-feed'),
                    checked: attributes.showChannel,
                    onChange: function (value) {
                        setAttributes({ showChannel: value });
                    }
                })
            )
        );
    }

    /**
     * Builds optional per-block appearance controls in the Styles inspector.
     *
     * Clearing a color removes its override; PHP then applies the global plugin
     * value or site inheritance. Raw palette values are normalized in PHP.
     *
     * @since 1.0.0
     * @since 1.1.0 Adds independent card shadow and hover lift toggles.
     *
     * @param {Object}   attributes    Current block attributes.
     * @param {Function} setAttributes WordPress callback for attribute updates.
     * @return {Object} WordPress element containing the style controls.
     */
    function getStyleControls(attributes, setAttributes) {
        return el(
            InspectorControls,
            { group: 'styles' },
            PanelColorSettings && el(PanelColorSettings, {
                title: __('Colors', 'public-signal-video-feed'),
                initialOpen: true,
                enableAlpha: true,
                colorSettings: [
                    {
                        value: attributes.cardBackgroundColor,
                        label: __('Card background', 'public-signal-video-feed'),
                        onChange: function (value) {
                            setAttributes({ cardBackgroundColor: value });
                        }
                    },
                    {
                        value: attributes.titleColor,
                        label: __('Title text', 'public-signal-video-feed'),
                        onChange: function (value) {
                            setAttributes({ titleColor: value });
                        }
                    },
                    {
                        value: attributes.metaColor,
                        label: __('Secondary text', 'public-signal-video-feed'),
                        onChange: function (value) {
                            setAttributes({ metaColor: value });
                        }
                    },
                    {
                        value: attributes.borderColor,
                        label: __('Border', 'public-signal-video-feed'),
                        onChange: function (value) {
                            setAttributes({ borderColor: value });
                        }
                    }
                ]
            }),
            el(PanelBody, { title: __('Card Effects', 'public-signal-video-feed'), initialOpen: true },
                el(ToggleControl, {
                    label: __('Card shadow', 'public-signal-video-feed'),
                    checked: attributes.cardShadow === true,
                    onChange: function (value) {
                        setAttributes({ cardShadow: value });
                    }
                }),
                el(ToggleControl, {
                    label: __('Hover lift', 'public-signal-video-feed'),
                    checked: attributes.hoverLift === true,
                    onChange: function (value) {
                        setAttributes({ hoverLift: value });
                    }
                })
            )
        );
    }

    blocks.registerBlockType(blockMetadata, {
        edit: function (props) {
            const attributes = props.attributes;
            const setAttributes = props.setAttributes;
            const blockProps = useBlockProps();

            return el(
                'div',
                blockProps,
                getInspectorControls(attributes, setAttributes),
                getStyleControls(attributes, setAttributes),
                getPreview(attributes)
            );
        },
        save: function () {
            // Dynamic blocks store attributes; PHP generates their frontend markup.
            return null;
        }
    });
}(
    window.wp.blocks,
    window.wp.blockEditor,
    window.wp.components,
    window.wp.element,
    window.wp.i18n,
    window.wp.serverSideRender,
    window.psvfBlockMetadata
));
