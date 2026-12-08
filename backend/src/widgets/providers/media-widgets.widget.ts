import { WidgetDefinition } from '../widget.interface';

export const imageWidget: WidgetDefinition = {
  key: 'image',
  label: 'Image',
  category: 'media',
  description: 'Display a single image or static graphic from the media library',
  schema: {
    type: 'object',
    fields: [
      { key: 'url', label: 'Image', type: 'media', mediaFilter: 'IMAGE', required: true },
      {
        key: 'fitMode',
        label: 'Fit Mode',
        type: 'select',
        default: 'cover',
        options: [
          { label: 'Cover', value: 'cover' },
          { label: 'Contain', value: 'contain' },
          { label: 'Fill', value: 'fill' },
        ],
      },
      { key: 'alt', label: 'Alt Text', type: 'string', default: '' },
    ],
  },
  defaults: { url: '', fitMode: 'cover', alt: '' },
};

export const videoWidget: WidgetDefinition = {
  key: 'video',
  label: 'Video',
  category: 'media',
  description: 'Auto-looping HTML5 video player',
  schema: {
    type: 'object',
    fields: [
      { key: 'url', label: 'Video', type: 'media', mediaFilter: 'VIDEO', required: true },
      { key: 'muted', label: 'Muted', type: 'boolean', default: true },
      { key: 'loop', label: 'Loop', type: 'boolean', default: true },
      {
        key: 'fitMode',
        label: 'Fit Mode',
        type: 'select',
        default: 'cover',
        options: [
          { label: 'Cover', value: 'cover' },
          { label: 'Contain', value: 'contain' },
        ],
      },
    ],
  },
  defaults: { url: '', muted: true, loop: true, fitMode: 'cover' },
};

export const pdfWidget: WidgetDefinition = {
  key: 'pdf',
  label: 'PDF Pages',
  category: 'media',
  description: 'Display PDF document page-by-page at configurable interval',
  schema: {
    type: 'object',
    fields: [
      { key: 'url', label: 'PDF File', type: 'media', mediaFilter: 'PDF', required: true },
      { key: 'pageDurationSec', label: 'Seconds per Page', type: 'number', default: 10, min: 3, max: 300 },
      { key: 'totalPages', label: 'Total Pages (hint)', type: 'number', default: 1, min: 1, max: 200 },
    ],
  },
  defaults: { url: '', pageDurationSec: 10, totalPages: 1 },
};
