import { Module, OnModuleInit } from '@nestjs/common';
import { WidgetRegistryService } from '../widgets/widget-registry.service';
import { WidgetDefinition } from '../widgets/widget.interface';

export const QUEUE_WIDGET_DEFINITIONS: WidgetDefinition[] = [
  {
    key: 'queue-current',
    label: 'Queue: Current Number',
    category: 'queue',
    description: 'Displays the currently called queue number for a slot or latest active slot',
    schema: {
      type: 'object',
      fields: [
        { key: 'slotNumber', label: 'Slot Number (0 = latest)', type: 'number', default: 0, min: 0, max: 20 },
        { key: 'title', label: 'Header Title', type: 'string', default: 'NOMOR ANTRIAN' },
        { key: 'accentColor', label: 'Accent Color', type: 'color', default: '#dc2626' },
        { key: 'backgroundColor', label: 'Background Color', type: 'color', default: '#111827' },
        { key: 'enableTts', label: 'Audio / TTS Announcement', type: 'boolean', default: false },
      ],
    },
    defaults: { slotNumber: 0, title: 'NOMOR ANTRIAN', accentColor: '#dc2626', backgroundColor: '#111827', enableTts: false },
  },
  {
    key: 'queue-counters',
    label: 'Queue: Counter / Loket Grid',
    category: 'queue',
    description: 'Live multi-counter status cards synced via existing Queue Socket.IO',
    schema: {
      type: 'object',
      fields: [
        { key: 'columns', label: 'Grid Columns', type: 'number', default: 1, min: 1, max: 5 },
        { key: 'accentColor', label: 'Accent Color', type: 'color', default: '#dc2626' },
        { key: 'backgroundColor', label: 'Card Background', type: 'color', default: '#111827' },
      ],
    },
    defaults: { columns: 1, accentColor: '#dc2626', backgroundColor: '#111827' },
  },
  {
    key: 'queue-waiting',
    label: 'Queue: Waiting List',
    category: 'queue',
    description: 'Upcoming queue numbers derived from active counter numbers',
    schema: {
      type: 'object',
      fields: [
        { key: 'maxItems', label: 'Max Upcoming Rows', type: 'number', default: 5, min: 1, max: 20 },
        { key: 'title', label: 'Title', type: 'string', default: 'ANTRIAN BERIKUTNYA' },
        { key: 'backgroundColor', label: 'Background Color', type: 'color', default: '#0f172a' },
      ],
    },
    defaults: { maxItems: 5, title: 'ANTRIAN BERIKUTNYA', backgroundColor: '#0f172a' },
  },
  {
    key: 'queue-announcement',
    label: 'Queue: Live Announcement + TTS',
    category: 'queue',
    description: 'Flashes called number and speaks announcement via Web Speech TTS + chime',
    schema: {
      type: 'object',
      fields: [
        { key: 'ttsLang', label: 'TTS Language', type: 'select', default: 'id-ID', options: [{ label: 'Indonesia (id-ID)', value: 'id-ID' }, { label: 'English (en-US)', value: 'en-US' }] },
        { key: 'enableAudio', label: 'Enable Chime & Speech', type: 'boolean', default: true },
        { key: 'accentColor', label: 'Highlight Color', type: 'color', default: '#dc2626' },
      ],
    },
    defaults: { ttsLang: 'id-ID', enableAudio: true, accentColor: '#dc2626' },
  },
];

@Module({})
export class QueueWidgetsModule implements OnModuleInit {
  constructor(private readonly registry: WidgetRegistryService) {}

  onModuleInit() {
    for (const def of QUEUE_WIDGET_DEFINITIONS) {
      this.registry.register(def);
    }
  }
}
