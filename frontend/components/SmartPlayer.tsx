import { useEffect, useState, useRef, useCallback } from 'react';
import Head from 'next/head';
import { io, Socket } from 'socket.io-client';
import WidgetRenderer from './WidgetRenderer';
import '../widgets/plugins/QueueWidgets';
import { getServerUrl } from '../lib/network';
import { resolveMediaUrl } from '../lib/api';
import {
  saveBootstrapCache, loadBootstrapCache,
  enqueueProofOfPlay, readQueuedProofOfPlay, removeQueuedProofOfPlay,
} from '../lib/player-cache';
import { resolveClientZone } from '../lib/player-resolver';

const DEVICE_TOKEN_KEY = 'signage_device_token';
const BACKOFF_KEY = 'signage_player_backoff_ms';

function ZonePlayer({
  zone,
  items,
  tenantId,
  timezone,
  onPlayedItem,
}: {
  zone: any;
  items: any[];
  tenantId: string;
  timezone: string;
  onPlayedItem: (zoneId: string, item: any) => void;
}) {
  const [idx, setIdx] = useState(0);
  const current = items[idx % Math.max(1, items.length)] || null;

  useEffect(() => {
    setIdx(0);
  }, [items.length, zone.id]);

  useEffect(() => {
    if (!current) return;
    onPlayedItem(zone.id, current);

    // Preload next item if image
    if (items.length > 1) {
      const next = items[(idx + 1) % items.length];
      if (next?.widgetKey === 'image' && next?.config?.url) {
        const img = new Image();
        img.src = resolveMediaUrl(next.config.url);
      }
    }

    if (items.length <= 1) return;
    const durMs = Math.max(2, Number(current.durationSec) || 10) * 1000;
    const t = setTimeout(() => {
      setIdx(i => (i + 1) % items.length);
    }, durMs);
    return () => clearTimeout(t);
  }, [idx, current?.id, items.length]);

  const activeWidgetKey = current?.widgetKey || zone.widgetType || 'text';
  const activeConfig = current?.config || zone.config || (zone.widgetType ? {} : { title: zone.name, body: '' });

  return (
    <div
      style={{
        position: 'absolute',
        left: `${zone.x}%`,
        top: `${zone.y}%`,
        width: `${zone.width}%`,
        height: `${zone.height}%`,
        zIndex: zone.zIndex || 1,
        background: zone.background || 'transparent',
        border: zone.border || 'none',
        borderRadius: `${zone.radius || 0}px`,
        opacity: zone.opacity ?? 1,
        overflow: 'hidden',
      }}
    >
      <WidgetRenderer
        widgetKey={activeWidgetKey}
        config={activeConfig}
        tenantId={tenantId}
        timezone={timezone}
        fitMode={zone.fitMode}
      />
    </div>
  );
}

export default function SmartPlayer() {
  const apiUrl = getServerUrl();
  const wsUrl =
    process.env.NEXT_PUBLIC_WS_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    apiUrl;

  const [deviceToken,  setDeviceToken]  = useState<string | null>(null);
  const [pairingCode,  setPairingCode]  = useState<string | null>(null);
  const [bootstrap,    setBootstrap]    = useState<any | null>(null);
  const [resolvedMap,  setResolvedMap]  = useState<Record<string, any[]>>({});
  const [showTapStart, setShowTapStart] = useState(false);
  const [offline,      setOffline]      = useState(false);

  const currentPlayingRef = useRef<Record<string, any>>({});
  const socketRef = useRef<Socket | null>(null);

  // Register Service Worker
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // Wake Lock
  useEffect(() => {
    let lock: any = null;
    const acquire = async () => {
      try {
        if ('wakeLock' in navigator) {
          lock = await (navigator as any).wakeLock.request('screen');
        }
      } catch {}
    };
    acquire();
    const onVis = () => { if (document.visibilityState === 'visible') acquire(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release?.().catch?.(() => {});
    };
  }, []);

  // Attempt fullscreen on mount; fallback gracefully to tap-to-start
  useEffect(() => {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => setShowTapStart(true));
    }
  }, []);

  const enterFullscreen = () => {
    setShowTapStart(false);
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  // Global error reporting & watchdog backoff
  useEffect(() => {
    const report = (msg: string, stack?: string) => {
      const tok = localStorage.getItem(DEVICE_TOKEN_KEY);
      if (!tok) return;
      fetch(`${apiUrl}/api/device/error`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-token': tok },
        body: JSON.stringify({ message: msg, stack }),
      }).catch(() => {});
    };
    const onErr = (e: ErrorEvent) => report(e.message, e.error?.stack);
    const onRej = (e: PromiseRejectionEvent) => report(String(e.reason));
    window.addEventListener('error', onErr);
    window.addEventListener('unhandledrejection', onRej);
    return () => {
      window.removeEventListener('error', onErr);
      window.removeEventListener('unhandledrejection', onRej);
    };
  }, [apiUrl]);

  // Boot: restore device token or start pairing flow
  useEffect(() => {
    const saved = localStorage.getItem(DEVICE_TOKEN_KEY);
    if (saved) {
      setDeviceToken(saved);
      return;
    }

    let timer: any = null;
    const startPairing = async () => {
      try {
        const res = await fetch(`${apiUrl}/api/device/pairing-code`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ meta: { width: window.innerWidth, height: window.innerHeight } }),
        });
        const data = await res.json();
        setPairingCode(data.code);

        timer = setInterval(async () => {
          try {
            const pr = await fetch(`${apiUrl}/api/device/pairing-code/${data.code}`);
            const pd = await pr.json();
            if (pd.status === 'CLAIMED' && pd.deviceToken) {
              clearInterval(timer);
              localStorage.setItem(DEVICE_TOKEN_KEY, pd.deviceToken);
              setPairingCode(null);
              setDeviceToken(pd.deviceToken);
            } else if (pd.status === 'EXPIRED') {
              clearInterval(timer);
              startPairing();
            }
          } catch {}
        }, 3000);
      } catch {}
    };

    startPairing();
    return () => { if (timer) clearInterval(timer); };
  }, [apiUrl]);

  // Recompute resolved items per zone using pure client resolver
  const recomputeZones = useCallback((boot: any) => {
    if (!boot?.layout?.zones) return;
    const next: Record<string, any[]> = {};
    const now = new Date();
    for (const z of boot.layout.zones) {
      const pl = z.playlistId ? boot.playlists?.[z.playlistId] || null : null;
      const res = resolveClientZone({
        screen: boot.screen,
        zoneId: z.id,
        layoutId: boot.layout.id,
        playlist: pl,
        overrides: boot.overrides || [],
        ads: boot.ads || [],
        currentTime: now,
      });
      next[z.id] = res.items;
    }
    setResolvedMap(next);
  }, []);

  // Fetch bootstrap config (with IndexedDB offline fallback)
  const fetchBootstrap = useCallback(async (tok: string) => {
    try {
      const res = await fetch(`${apiUrl}/api/device/me`, {
        headers: { 'x-device-token': tok },
      });
      if (res.status === 401) {
        localStorage.removeItem(DEVICE_TOKEN_KEY);
        setDeviceToken(null);
        setBootstrap(null);
        return;
      }
      if (!res.ok) throw new Error('Bootstrap failed');
      const data = await res.json();
      sessionStorage.removeItem(BACKOFF_KEY);
      setOffline(false);
      setBootstrap(data);
      recomputeZones(data);
      await saveBootstrapCache(data);
    } catch {
      setOffline(true);
      const cached = await loadBootstrapCache();
      if (cached) {
        setBootstrap(cached);
        recomputeZones(cached);
      } else {
        const prevBackoff = Number(sessionStorage.getItem(BACKOFF_KEY) || 5000);
        const nextBackoff = Math.min(60000, prevBackoff * 2);
        sessionStorage.setItem(BACKOFF_KEY, String(nextBackoff));
        setTimeout(() => window.location.reload(), prevBackoff);
      }
    }
  }, [apiUrl, recomputeZones]);

  useEffect(() => {
    if (!deviceToken) return;
    fetchBootstrap(deviceToken);
    const pollId = setInterval(() => fetchBootstrap(deviceToken), 60000);
    return () => clearInterval(pollId);
  }, [deviceToken, fetchBootstrap]);

  // Slot-boundary re-resolution every 15s without page reload
  useEffect(() => {
    if (!bootstrap) return;
    const id = setInterval(() => recomputeZones(bootstrap), 15000);
    return () => clearInterval(id);
  }, [bootstrap, recomputeZones]);

  // Socket.IO connection direct to Railway
  useEffect(() => {
    if (!deviceToken || !bootstrap?.screen?.id) return;
    const screenId = bootstrap.screen.id;
    const tenantId = bootstrap.screen.tenantId;

    const sock = io(wsUrl, {
      transports: ['websocket', 'polling'],
      query: { screenId, tenantId },
      reconnection: true,
    });
    socketRef.current = sock;

    sock.on(`screen:${screenId}:refresh`, () => fetchBootstrap(deviceToken));
    sock.on(`refresh:${tenantId}`, () => fetchBootstrap(deviceToken));
    sock.on(`screen:${screenId}:command`, (cmd: any) => {
      if (cmd?.command === 'reload' || cmd?.command === 'restart') {
        window.location.reload();
      } else if (cmd?.command === 'refresh') {
        fetchBootstrap(deviceToken);
      }
    });

    return () => { sock.disconnect(); };
  }, [deviceToken, bootstrap?.screen?.id, bootstrap?.screen?.tenantId, wsUrl, fetchBootstrap]);

  // Heartbeat driven by settings['player.heartbeatSec']
  useEffect(() => {
    if (!deviceToken || !bootstrap) return;
    const sec = Math.max(10, Number(bootstrap.settings?.['player.heartbeatSec']) || 30);
    const sendHeartbeat = () => {
      fetch(`${apiUrl}/api/device/heartbeat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-token': deviceToken },
        body: JSON.stringify({
          appVersion: '2.0.0',
          width: window.innerWidth,
          height: window.innerHeight,
          currentPlaying: currentPlayingRef.current,
        }),
      }).catch(() => {});
    };
    sendHeartbeat();
    const id = setInterval(sendHeartbeat, sec * 1000);
    return () => clearInterval(id);
  }, [deviceToken, bootstrap, apiUrl]);

  // Flush batched Proof-of-Play events periodically & on reconnect
  const flushPop = useCallback(async () => {
    if (!deviceToken) return;
    const queued = await readQueuedProofOfPlay(50);
    if (!queued.length) return;
    try {
      const res = await fetch(`${apiUrl}/api/ads/proof-of-play/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-token': deviceToken },
        body: JSON.stringify({ events: queued }),
      });
      if (res.ok) {
        await removeQueuedProofOfPlay(queued.map(e => e.eventId));
      }
    } catch {}
  }, [deviceToken, apiUrl]);

  useEffect(() => {
    if (!deviceToken) return;
    const id = setInterval(flushPop, 30000);
    window.addEventListener('online', flushPop);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', flushPop);
    };
  }, [deviceToken, flushPop]);

  const handlePlayedItem = useCallback((zoneId: string, item: any) => {
    currentPlayingRef.current[zoneId] = { widgetKey: item.widgetKey, id: item.id, ts: new Date().toISOString() };
    const eventId = `${bootstrap?.screen?.id || 'dev'}-${zoneId}-${item.id}-${Date.now()}`;
    enqueueProofOfPlay({
      eventId,
      placementId: item.placementId,
      creativeId: item.creativeId,
      playlistItemId: item.isAd || item.isOverride || item.isFallback ? undefined : item.id,
      zoneId,
      playedAt: new Date().toISOString(),
      durationSec: item.durationSec || 10,
    });
  }, [bootstrap?.screen?.id]);

  // Pairing Screen
  if (!deviceToken) {
    return (
      <>
        <Head><title>Pair Display</title></Head>
        <div className="fixed inset-0 bg-gray-950 text-white flex flex-col items-center justify-center p-6 cursor-none select-none">
          <div className="text-sm uppercase tracking-widest text-gray-400 mb-3">Device Pairing Code</div>
          <div className="text-6xl font-black font-mono tracking-[0.25em] bg-gray-900 border border-gray-800 px-10 py-6 rounded-3xl text-red-500">
            {pairingCode || '...'}
          </div>
          <p className="text-xs text-gray-500 mt-5">
            Enter this code in CMS → Screens → Pair Device
          </p>
        </div>
      </>
    );
  }

  const zones = bootstrap?.layout?.zones || [];

  return (
    <>
      <Head><title>{bootstrap?.screen?.name || 'Signage Player'}</title></Head>
      <div
        onClick={enterFullscreen}
        className="fixed inset-0 bg-black overflow-hidden cursor-none select-none"
      >
        {zones.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
            {bootstrap ? 'No layout assigned to this screen.' : 'Loading display...'}
          </div>
        ) : (
          zones.map((z: any) => (
            <ZonePlayer
              key={z.id}
              zone={z}
              items={resolvedMap[z.id] || []}
              tenantId={bootstrap?.screen?.tenantId || ''}
              timezone={bootstrap?.screen?.timezone || 'Asia/Jakarta'}
              onPlayedItem={handlePlayedItem}
            />
          ))
        )}

        {showTapStart && (
          <button
            onClick={enterFullscreen}
            className="fixed bottom-4 right-4 z-50 bg-black/75 border border-white/20 text-white text-xs px-4 py-2 rounded-full cursor-pointer"
          >
            Tap anywhere to start fullscreen
          </button>
        )}

        {offline && (
          <div className="fixed top-3 left-3 z-50 bg-amber-600/80 text-white text-[10px] px-2.5 py-1 rounded-full">
            Offline Cache Mode
          </div>
        )}
      </div>

      <style jsx global>{`
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
      `}</style>
    </>
  );
}
