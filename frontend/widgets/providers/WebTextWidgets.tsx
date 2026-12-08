import { useEffect, useState } from 'react';
import { WidgetRendererProps, FrontendWidgetPlugin } from '../types';

function sanitizeClientHtml(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<\s*(script|iframe|object|embed|applet|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|applet|base|meta|link|form)[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|action|poster|background)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html):[^"']*\2/gi, '$1="#"');
}

function extractYoutubeId(url: string): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  return m ? m[1] : null;
}

export function WebWidgetRenderer({ config }: WidgetRendererProps) {
  const [blocked, setBlocked] = useState(false);
  const [tick, setTick] = useState(0);
  const url = String(config.url || '');
  const refreshSec = Number(config.refreshSec) || 0;

  useEffect(() => {
    setBlocked(false);
    if (refreshSec <= 0) return;
    const id = setInterval(() => setTick(t => t + 1), refreshSec * 1000);
    return () => clearInterval(id);
  }, [url, refreshSec]);

  if (!url) return <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">No URL configured</div>;
  if (blocked) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gray-900 text-gray-300 text-xs">
        <p>{config.fallbackText || 'Website blocked embedding (X-Frame-Options).'}</p>
        <span className="text-[10px] text-gray-500 mt-1 break-all">{url}</span>
      </div>
    );
  }
  return (
    <iframe
      key={`${url}-${tick}`}
      src={url}
      title="Web Widget"
      sandbox="allow-scripts allow-same-origin"
      onError={() => setBlocked(true)}
      className="w-full h-full border-0 bg-white"
    />
  );
}

export function YoutubeWidgetRenderer({ config }: WidgetRendererProps) {
  const url = String(config.url || '');
  const ytId = extractYoutubeId(url);
  if (!url) return <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">No stream URL</div>;
  if (ytId) {
    const auto = config.autoplay !== false ? 1 : 0;
    const mute = config.muted !== false ? 1 : 0;
    const loop = config.loop !== false ? 1 : 0;
    const embedUrl = `https://www.youtube.com/embed/${ytId}?autoplay=${auto}&mute=${mute}&loop=${loop}&playlist=${ytId}&controls=0`;
    return (
      <iframe
        src={embedUrl}
        title="YouTube Stream"
        allow="autoplay; encrypted-media"
        className="w-full h-full border-0"
      />
    );
  }
  return (
    <video
      src={url}
      autoPlay={config.autoplay !== false}
      muted={config.muted !== false}
      loop={config.loop !== false}
      playsInline
      className="w-full h-full object-cover"
    />
  );
}

export function TickerWidgetRenderer({ config }: WidgetRendererProps) {
  const speed = Math.max(5, Number(config.speedSec) || 18);
  return (
    <div
      className="w-full h-full flex items-center overflow-hidden relative"
      style={{ background: config.backgroundColor || '#991b1b' }}
    >
      {config.badgeLabel && (
        <div className="px-3 h-full flex items-center bg-black/30 text-white text-xs font-bold tracking-wider z-10 flex-shrink-0">
          {config.badgeLabel}
        </div>
      )}
      <div className="flex-1 overflow-hidden whitespace-nowrap">
        <div
          className="inline-block font-semibold text-sm px-4"
          style={{
            color: config.textColor || '#fde047',
            animation: `marquee ${speed}s linear infinite`,
          }}
        >
          {config.text || ''}
        </div>
      </div>
    </div>
  );
}

export function ClockWidgetRenderer({ config, timezone }: WidgetRendererProps) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) return null;
  const tz = config.timezone || timezone || 'Asia/Jakarta';
  const loc = config.locale || 'id-ID';
  let timeStr = '';
  let dateStr = '';
  try {
    timeStr = new Intl.DateTimeFormat(loc, {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      ...(config.showSeconds !== false ? { second: '2-digit' } : {}),
    }).format(now);
    dateStr = new Intl.DateTimeFormat(loc, {
      timeZone: tz,
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(now);
  } catch {
    timeStr = now.toLocaleTimeString();
    dateStr = now.toLocaleDateString();
  }

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center" style={{ color: config.textColor || '#ffffff' }}>
      <div className="text-2xl font-black font-mono leading-none">{timeStr}</div>
      <div className="text-xs opacity-80 mt-1">{dateStr}</div>
    </div>
  );
}

export function TextWidgetRenderer({ config }: WidgetRendererProps) {
  const align = config.align || 'center';
  return (
    <div
      className="w-full h-full flex flex-col justify-center p-4"
      style={{
        background: config.backgroundColor || '#111827',
        color: config.textColor || '#ffffff',
        textAlign: align as any,
      }}
    >
      {config.title && <div className="text-lg font-bold mb-1">{config.title}</div>}
      {config.body && <div className="text-sm opacity-90 whitespace-pre-wrap">{config.body}</div>}
    </div>
  );
}

export function HtmlWidgetRenderer({ config }: WidgetRendererProps) {
  const clean = sanitizeClientHtml(String(config.html || ''));
  return (
    <div
      className="w-full h-full overflow-hidden"
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
}

export const webTextWidgetPlugins: FrontendWidgetPlugin[] = [
  { key: 'web',     Renderer: WebWidgetRenderer },
  { key: 'youtube', Renderer: YoutubeWidgetRenderer },
  { key: 'ticker',  Renderer: TickerWidgetRenderer },
  { key: 'clock',   Renderer: ClockWidgetRenderer },
  { key: 'text',    Renderer: TextWidgetRenderer },
  { key: 'html',    Renderer: HtmlWidgetRenderer },
];
