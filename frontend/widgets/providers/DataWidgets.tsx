import { useEffect, useState } from 'react';
import { WidgetRendererProps, FrontendWidgetPlugin } from '../types';
import { getServerUrl } from '../../lib/network';

export function RssWidgetRenderer({ config, tenantId }: WidgetRendererProps) {
  const [items, setItems] = useState<{ title: string; link: string; pubDate: string }[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!config.url) return;
    let active = true;
    const base = getServerUrl();
    const qs = new URLSearchParams({
      url: String(config.url),
      maxItems: String(config.maxItems || 5),
      ...(tenantId ? { tenantId } : {}),
    });
    fetch(`${base}/api/widgets/rss/feed?${qs.toString()}`)
      .then(async r => {
        if (!r.ok) throw new Error('RSS fetch failed');
        return r.json();
      })
      .then(d => { if (active) { setItems(d.items || []); setErr(''); } })
      .catch(e => { if (active) setErr(e.message || 'RSS unavailable'); });
    return () => { active = false; };
  }, [config.url, config.maxItems, tenantId]);

  if (!config.url) return <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">No RSS URL</div>;
  if (err) return <div className="w-full h-full flex items-center justify-center text-xs text-red-400 p-2">{err}</div>;

  return (
    <div className="w-full h-full bg-gray-900 text-white p-3 overflow-y-auto space-y-2">
      {items.map((it, i) => (
        <div key={i} className="border-b border-gray-800 pb-1.5 last:border-0">
          <div className="text-xs font-semibold leading-snug">{it.title}</div>
          {it.pubDate && <div className="text-[10px] text-gray-400 mt-0.5">{it.pubDate}</div>}
        </div>
      ))}
    </div>
  );
}

export function WeatherWidgetRenderer({ config, tenantId }: WidgetRendererProps) {
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let active = true;
    const base = getServerUrl();
    const qs = new URLSearchParams({
      city: String(config.city || 'Jakarta'),
      units: String(config.units || 'metric'),
      ...(config.latitude !== undefined ? { latitude: String(config.latitude) } : {}),
      ...(config.longitude !== undefined ? { longitude: String(config.longitude) } : {}),
      ...(tenantId ? { tenantId } : {}),
    });
    fetch(`${base}/api/widgets/weather/current?${qs.toString()}`)
      .then(async r => {
        if (!r.ok) throw new Error('Weather unavailable');
        return r.json();
      })
      .then(d => { if (active) { setData(d); setErr(''); } })
      .catch(e => { if (active) setErr(e.message); });
    return () => { active = false; };
  }, [config.city, config.units, config.latitude, config.longitude, tenantId]);

  if (err) return <div className="w-full h-full flex items-center justify-center text-xs text-red-400 p-2">{err}</div>;
  if (!data) return <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">Loading weather...</div>;

  return (
    <div className="w-full h-full bg-gradient-to-br from-sky-900 to-slate-900 text-white p-4 flex flex-col items-center justify-center text-center">
      <div className="text-xs uppercase tracking-wider opacity-80">{data.city}</div>
      <div className="text-3xl font-black mt-1">
        {data.temp !== undefined ? `${data.temp}°${data.units === 'imperial' ? 'F' : 'C'}` : '—'}
      </div>
      {data.condition && <div className="text-xs opacity-80 capitalize mt-1">{data.condition}</div>}
    </div>
  );
}

export const dataWidgetPlugins: FrontendWidgetPlugin[] = [
  { key: 'rss',     Renderer: RssWidgetRenderer },
  { key: 'weather', Renderer: WeatherWidgetRenderer },
];
