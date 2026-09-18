/**
 * Video Feed block editor behavior.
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

    function stopPreviewInteraction(event) {
        // Iframed editors use a separate DOM realm, so avoid realm-sensitive instanceof checks.
        if (!event.target || typeof event.target.closest !== 'function' || !event.target.closest('a, .psvf-open-modal, iframe')) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
    }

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

    function getInspectorControls(attributes, setAttributes) {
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
                    label: __('Limit', 'public-signal-video-feed'),
                    help: __('Use 0 to show all retrieved videos (up to 500 playlist items).', 'public-signal-video-feed'),
                    type: 'number',
                    min: 0,
                    value: attributes.limit,
                    onChange: function (value) {
                        setAttributes({ limit: parseInt(value, 10) || 0 });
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
     * Add feed-specific colors to the standard block Styles tab.
     */
    function getStyleControls(attributes, setAttributes) {
        if (!PanelColorSettings) {
            return null;
        }

        return el(
            InspectorControls,
            { group: 'styles' },
            el(PanelColorSettings, {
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
            })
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
