import { WidgetDefinition } from '../widget.interface';
import { assertSafePublicUrl } from '../../common/security/ssrf-guard';
import { sanitizeCustomHtml } from '../../common/security/html-sanitizer';

export const webWidget: WidgetDefinition = {
  key: 'web',
  label: 'Web / Iframe',
  category: 'web',
  description: 'Embed an external HTTPS webpage with fallback when X-Frame-Options blocks framing',
  schema: {
    type: 'object',
    fields: [
      { key: 'url', label: 'Page URL', type: 'url', required: true, placeholder: 'https://example.com' },
      { key: 'refreshSec', label: 'Auto Refresh (sec, 0=off)', type: 'number', default: 0, min: 0, max: 86400 },
      { key: 'fallbackText', label: 'Fallback Message', type: 'string', default: 'Website cannot be embedded directly.' },
    ],
  },
  defaults: { url: '', refreshSec: 0, fallbackText: 'Website cannot be embedded directly.' },
  async validate(config) {
    if (!config.url) return ['url is required'];
    try {
      await assertSafePublicUrl(config.url);
      return [];
    } catch (err: any) {
      return [err.message || 'Unsafe URL'];
    }
  },
};

export const youtubeWidget: WidgetDefinition = {
  key: 'youtube',
  label: 'YouTube / Stream',
  category: 'web',
  description: 'Embed YouTube video/playlist or HLS/MP4 live stream URL',
  schema: {
    type: 'object',
    fields: [
      { key: 'url', label: 'YouTube or Stream URL', type: 'url', required: true, placeholder: 'https://www.youtube.com/watch?v=...' },
      { key: 'autoplay', label: 'Autoplay', type: 'boolean', default: true },
      { key: 'muted', label: 'Muted', type: 'boolean', default: true },
      { key: 'loop', label: 'Loop', type: 'boolean', default: true },
    ],
  },
  defaults: { url: '', autoplay: true, muted: true, loop: true },
  async validate(config) {
    if (!config.url) return ['url is required'];
    try {
      await assertSafePublicUrl(config.url);
      return [];
    } catch (err: any) {
      return [err.message || 'Unsafe URL'];
    }
  },
};

export const tickerWidget: WidgetDefinition = {
  key: 'ticker',
  label: 'Running Text / Ticker',
  category: 'text',
  description: 'Scrolling marquee announcement banner',
  schema: {
    type: 'object',
    fields: [
      { key: 'text', label: 'Text', type: 'textarea', required: true, default: 'Selamat datang...' },
      { key: 'speedSec', label: 'Scroll Duration (sec)', type: 'number', default: 18, min: 5, max: 120 },
      { key: 'textColor', label: 'Text Color', type: 'color', default: '#fde047' },
      { key: 'backgroundColor', label: 'Background Color', type: 'color', default: '#991b1b' },
      { key: 'badgeLabel', label: 'Badge Label', type: 'string', default: 'INFO' },
    ],
  },
  defaults: {
    text: 'Selamat datang',
    speedSec: 18,
    textColor: '#fde047',
    backgroundColor: '#991b1b',
    badgeLabel: 'INFO',
  },
};

export const clockWidget: WidgetDefinition = {
  key: 'clock',
  label: 'Clock & Date',
  category: 'text',
  description: 'Timezone-aware digital clock and formatted date',
  schema: {
    type: 'object',
    fields: [
      { key: 'timezone', label: 'Timezone (IANA)', type: 'string', default: 'Asia/Jakarta' },
      { key: 'locale', label: 'Locale', type: 'select', default: 'id-ID', options: [{ label: 'Indonesia', value: 'id-ID' }, { label: 'English', value: 'en-US' }] },
      { key: 'showSeconds', label: 'Show Seconds', type: 'boolean', default: true },
      { key: 'textColor', label: 'Text Color', type: 'color', default: '#ffffff' },
    ],
  },
  defaults: { timezone: 'Asia/Jakarta', locale: 'id-ID', showSeconds: true, textColor: '#ffffff' },
};

export const textWidget: WidgetDefinition = {
  key: 'text',
  label: 'Text / Announcement',
  category: 'text',
  description: 'Formatted announcement card with title and body',
  schema: {
    type: 'object',
    fields: [
      { key: 'title', label: 'Title', type: 'string', required: true, default: 'Announcement' },
      { key: 'body', label: 'Body', type: 'textarea', default: '' },
      {
        key: 'align',
        label: 'Alignment',
        type: 'select',
        default: 'center',
        options: [
          { label: 'Left', value: 'left' },
          { label: 'Center', value: 'center' },
          { label: 'Right', value: 'right' },
        ],
      },
      { key: 'textColor', label: 'Text Color', type: 'color', default: '#ffffff' },
      { key: 'backgroundColor', label: 'Background Color', type: 'color', default: '#111827' },
    ],
  },
  defaults: { title: 'Announcement', body: '', align: 'center', textColor: '#ffffff', backgroundColor: '#111827' },
};

export const htmlWidget: WidgetDefinition = {
  key: 'html',
  label: 'Custom HTML (Sanitized)',
  category: 'custom',
  description: 'Custom HTML snippet sanitized server-side and client-side',
  schema: {
    type: 'object',
    fields: [
      { key: 'html', label: 'HTML Content', type: 'textarea', required: true, default: '<div>Custom HTML</div>' },
    ],
  },
  defaults: { html: '<div>Custom HTML</div>' },
  async resolveData(config) {
    return { sanitizedHtml: sanitizeCustomHtml(config.html || '') };
  },
};
