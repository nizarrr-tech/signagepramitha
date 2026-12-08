import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { registerWidgetRenderer } from '../registry';
import { WidgetRendererProps } from '../types';
import { getServerUrl } from '../../lib/network';

interface QueueSlot {
  slotNumber: number;
  loketName: string;
  currentNumber: string;
  updatedAt?: string;
}

function playChimeAndSpeak(numberText: string, loketName: string, lang: string) {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(660, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.42);
    }
  } catch {}
  try {
    if ('speechSynthesis' in window) {
      const msg = lang.startsWith('en')
        ? `Queue number ${numberText}, please proceed to ${loketName}`
        : `Nomor antrian ${numberText}, silakan menuju ${loketName}`;
      const u = new SpeechSynthesisUtterance(msg);
      u.lang = lang;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  } catch {}
}

function useLiveQueue(tenantId?: string | null, onUpdate?: (ev: any) => void) {
  const [slots, setSlots] = useState<QueueSlot[]>([]);
  const [lastEvent, setLastEvent] = useState<QueueSlot | null>(null);
  const tid = tenantId || process.env.NEXT_PUBLIC_DEFAULT_CLIENT || '';

  useEffect(() => {
    if (!tid) return;
    const apiUrl = getServerUrl();
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || process.env.NEXT_PUBLIC_API_URL || apiUrl;

    fetch(`${apiUrl}/api/signage/${encodeURIComponent(tid)}/queue`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => { if (Array.isArray(data)) setSlots(data); })
      .catch(() => {});

    const sock = io(wsUrl, {
      transports: ['websocket', 'polling'],
      query: { clientId: tid },
    });

    sock.on(`queue:${tid}`, (ev: QueueSlot) => {
      setLastEvent(ev);
      setSlots(prev => prev.map(s => (s.slotNumber === ev.slotNumber ? { ...s, ...ev } : s)));
      onUpdate?.(ev);
    });

    return () => { sock.disconnect(); };
  }, [tid]);

  return { slots, lastEvent };
}

export function QueueCurrentWidget({ config, tenantId }: WidgetRendererProps) {
  const { slots, lastEvent } = useLiveQueue(tenantId, ev => {
    if (config.enableTts) playChimeAndSpeak(ev.currentNumber, ev.loketName, 'id-ID');
  });

  const slotNum = Number(config.slotNumber) || 0;
  const target = slotNum > 0
    ? slots.find(s => s.slotNumber === slotNum)
    : lastEvent || [...slots].sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())[0];

  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center p-4 text-white text-center"
      style={{ background: config.backgroundColor || '#111827' }}
    >
      <div className="text-xs uppercase tracking-widest opacity-75">{config.title || 'NOMOR ANTRIAN'}</div>
      <div className="text-5xl font-black font-mono my-2" style={{ color: config.accentColor || '#dc2626' }}>
        {target?.currentNumber || '---'}
      </div>
      <div className="text-sm font-semibold opacity-90">{target?.loketName || '—'}</div>
    </div>
  );
}

export function QueueCountersWidget({ config, tenantId }: WidgetRendererProps) {
  const { slots } = useLiveQueue(tenantId);
  const cols = Math.max(1, Math.min(5, Number(config.columns) || 1));

  return (
    <div
      className="w-full h-full p-2 grid gap-2 overflow-hidden"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {slots.map(s => (
        <div
          key={s.slotNumber}
          className="rounded-xl p-3 flex flex-col justify-between text-white border border-white/10"
          style={{ background: config.backgroundColor || '#111827' }}
        >
          <div className="text-xs font-semibold opacity-80 truncate">{s.loketName}</div>
          <div className="text-2xl font-black font-mono" style={{ color: config.accentColor || '#dc2626' }}>
            {s.currentNumber || '000'}
          </div>
        </div>
      ))}
    </div>
  );
}

export function QueueWaitingWidget({ config, tenantId }: WidgetRendererProps) {
  const { slots } = useLiveQueue(tenantId);
  const maxItems = Math.max(1, Number(config.maxItems) || 5);

  // Derive next upcoming numbers from active slots
  const upcoming: { loket: string; nextNumber: string }[] = [];
  for (const s of slots) {
    const m = (s.currentNumber || '000').match(/^([A-Za-z]*)(\d+)$/);
    if (m) {
      const nextNum = String(parseInt(m[2], 10) + 1).padStart(m[2].length, '0');
      upcoming.push({ loket: s.loketName, nextNumber: `${m[1]}${nextNum}` });
    }
  }

  return (
    <div
      className="w-full h-full p-3 text-white flex flex-col overflow-hidden"
      style={{ background: config.backgroundColor || '#0f172a' }}
    >
      <div className="text-xs font-bold uppercase tracking-wider opacity-80 mb-2">
        {config.title || 'ANTRIAN BERIKUTNYA'}
      </div>
      <div className="space-y-1.5 flex-1 overflow-y-auto">
        {upcoming.slice(0, maxItems).map((u, i) => (
          <div key={i} className="flex items-center justify-between bg-white/5 rounded-lg px-3 py-1.5 text-xs">
            <span className="opacity-80">{u.loket}</span>
            <span className="font-mono font-bold text-amber-300">{u.nextNumber}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QueueAnnouncementWidget({ config, tenantId }: WidgetRendererProps) {
  const [flash, setFlash] = useState(false);
  const { lastEvent } = useLiveQueue(tenantId, ev => {
    setFlash(true);
    setTimeout(() => setFlash(false), 3000);
    if (config.enableAudio !== false) {
      playChimeAndSpeak(ev.currentNumber, ev.loketName, config.ttsLang || 'id-ID');
    }
  });

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 text-white text-center transition-colors ${
        flash ? 'animate-pulse' : ''
      }`}
      style={{ background: flash ? (config.accentColor || '#dc2626') : '#111827' }}
    >
      <div className="text-xs uppercase tracking-widest opacity-80">Panggilan Antrian</div>
      <div className="text-4xl font-black font-mono my-1">{lastEvent?.currentNumber || '—'}</div>
      <div className="text-sm font-semibold">{lastEvent?.loketName || 'Menunggu panggilan...'}</div>
    </div>
  );
}

registerWidgetRenderer({ key: 'queue-current',      Renderer: QueueCurrentWidget });
registerWidgetRenderer({ key: 'queue-counters',     Renderer: QueueCountersWidget });
registerWidgetRenderer({ key: 'queue-waiting',      Renderer: QueueWaitingWidget });
registerWidgetRenderer({ key: 'queue-announcement', Renderer: QueueAnnouncementWidget });
