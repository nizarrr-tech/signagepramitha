import { useEffect, useState } from 'react';
import { WidgetMeta, WidgetFieldSchema } from '../widgets/types';
import { fetchMediaList } from '../lib/api';

interface Props {
  widget: WidgetMeta;
  value: Record<string, any>;
  onChange: (next: Record<string, any>) => void;
}

export default function WidgetConfigForm({ widget, value, onChange }: Props) {
  const [mediaOptions, setMediaOptions] = useState<any[]>([]);

  const needsMedia = widget.schema.fields.some(f => f.type === 'media');
  useEffect(() => {
    if (!needsMedia) return;
    fetchMediaList({ limit: 100 })
      .then(r => setMediaOptions(r.data.data || []))
      .catch(() => {});
  }, [needsMedia]);

  const merged = { ...widget.defaults, ...(value || {}) };
  const updateField = (key: string, val: any) => {
    onChange({ ...merged, [key]: val });
  };

  const renderField = (field: WidgetFieldSchema) => {
    const val = merged[field.key] ?? '';

    switch (field.type) {
      case 'boolean':
        return (
          <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={Boolean(val)}
              onChange={e => updateField(field.key, e.target.checked)}
              className="w-4 h-4 accent-red-500"
            />
            <span>{field.label}</span>
          </label>
        );
      case 'number':
        return (
          <input
            type="number"
            className="input text-sm font-mono"
            min={field.min}
            max={field.max}
            value={val}
            onChange={e => updateField(field.key, e.target.value === '' ? '' : Number(e.target.value))}
          />
        );
      case 'color':
        return (
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={String(val || '#000000')}
              onChange={e => updateField(field.key, e.target.value)}
              className="w-10 h-9 rounded border border-gray-300 dark:border-gray-700 bg-transparent cursor-pointer"
            />
            <input
              className="input text-sm font-mono flex-1"
              value={val}
              onChange={e => updateField(field.key, e.target.value)}
            />
          </div>
        );
      case 'select':
        return (
          <select
            className="input text-sm"
            value={val}
            onChange={e => updateField(field.key, e.target.value)}
          >
            {(field.options || []).map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        );
      case 'textarea':
        return (
          <textarea
            className="input text-sm min-h-[90px]"
            value={val}
            placeholder={field.placeholder}
            onChange={e => updateField(field.key, e.target.value)}
          />
        );
      case 'media': {
        const filtered = field.mediaFilter
          ? mediaOptions.filter(m => m.type === field.mediaFilter)
          : mediaOptions;
        return (
          <div className="space-y-2">
            <select
              className="input text-sm"
              value={val}
              onChange={e => updateField(field.key, e.target.value)}
            >
              <option value="">— Select from library —</option>
              {filtered.map(m => (
                <option key={m.id} value={m.url}>
                  {m.originalName || m.filename} ({m.type})
                </option>
              ))}
            </select>
            <input
              className="input text-xs font-mono"
              value={val}
              placeholder="/resources/... or https://..."
              onChange={e => updateField(field.key, e.target.value)}
            />
          </div>
        );
      }
      default:
        return (
          <input
            type={field.type === 'url' ? 'url' : 'text'}
            className="input text-sm"
            value={val}
            placeholder={field.placeholder}
            onChange={e => updateField(field.key, e.target.value)}
          />
        );
    }
  };

  return (
    <div className="space-y-3">
      {widget.schema.fields.map(field => (
        <div key={field.key}>
          {field.type !== 'boolean' && (
            <label className="label text-xs">
              {field.label} {field.required && <span className="text-red-500">*</span>}
            </label>
          )}
          {renderField(field)}
        </div>
      ))}
    </div>
  );
}
