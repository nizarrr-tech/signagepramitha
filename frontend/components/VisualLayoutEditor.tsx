import { useState, useRef } from 'react';
import {
  Plus, Copy, Trash2, ArrowUp, ArrowDown, Grid, Layers,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';

export interface PercentageZone {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  background?: string;
  border?: string;
  radius?: number;
  opacity?: number;
  fitMode?: 'cover' | 'contain' | 'fill';
  widgetType?: string;
  playlistId?: string | null;
}

interface Props {
  zones: PercentageZone[];
  canvasWidth: number;
  canvasHeight: number;
  playlists?: { id: string; name: string }[];
  onChange: (zones: PercentageZone[]) => void;
}

const ASPECT_PRESETS = [
  { id: 'native', label: 'Native' },
  { id: '16:9',   label: '16:9', w: 16, h: 9 },
  { id: '9:16',   label: '9:16', w: 9,  h: 16 },
  { id: '4:3',    label: '4:3',  w: 4,  h: 3 },
  { id: '21:9',   label: '21:9', w: 21, h: 9 },
];

export default function VisualLayoutEditor({ zones, canvasWidth, canvasHeight, playlists = [], onChange }: Props) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLDivElement>(null);

  const [selectedId, setSelectedId] = useState<string | null>(zones[0]?.id || null);
  const [snapStep,   setSnapStep]   = useState<number>(5);
  const [aspectId,   setAspectId]   = useState<string>('native');

  const selected = zones.find(z => z.id === selectedId) || null;

  const snap = (val: number) => {
    if (!snapStep) return Math.round(val * 100) / 100;
    return Math.round(val / snapStep) * snapStep;
  };

  const clampZone = (z: PercentageZone): PercentageZone => {
    const x = Math.max(0, Math.min(99, snap(z.x)));
    const y = Math.max(0, Math.min(99, snap(z.y)));
    const width = Math.max(2, Math.min(100 - x, snap(z.width)));
    const height = Math.max(2, Math.min(100 - y, snap(z.height)));
    return { ...z, x, y, width, height };
  };

  const updateZone = (id: string, patch: Partial<PercentageZone>) => {
    onChange(zones.map(z => (z.id === id ? { ...z, ...patch } : z)));
  };

  const addZone = () => {
    const newZ: PercentageZone = {
      id: `z-${Date.now()}`,
      name: `Zone ${zones.length + 1}`,
      x: 10,
      y: 10,
      width: 35,
      height: 35,
      zIndex: zones.length + 1,
      background: '#1f2937',
      border: '1px solid #4b5563',
      radius: 8,
      opacity: 1,
      fitMode: 'cover',
      widgetType: 'image',
    };
    onChange([...zones, newZ]);
    setSelectedId(newZ.id);
  };

  const duplicateZone = () => {
    if (!selected) return;
    const copy: PercentageZone = {
      ...selected,
      id: `z-${Date.now()}`,
      name: `${selected.name} Copy`,
      x: Math.min(90, selected.x + 5),
      y: Math.min(90, selected.y + 5),
      zIndex: Math.max(...zones.map(z => z.zIndex || 1), 0) + 1,
    };
    onChange([...zones, copy]);
    setSelectedId(copy.id);
  };

  const deleteZone = () => {
    if (!selected) return;
    const next = zones.filter(z => z.id !== selected.id);
    onChange(next);
    setSelectedId(next[0]?.id || null);
  };

  const startInteraction = (e: React.MouseEvent, zone: PercentageZone, mode: 'move' | 'resize') => {
    e.stopPropagation();
    setSelectedId(zone.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...zone };

    const onMove = (ev: MouseEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      const updated = mode === 'move'
        ? clampZone({ ...orig, x: orig.x + dxPct, y: orig.y + dyPct })
        : clampZone({ ...orig, width: orig.width + dxPct, height: orig.height + dyPct });
      updateZone(zone.id, updated);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const preset = ASPECT_PRESETS.find(p => p.id === aspectId);
  const ratioValue = preset && preset.w && preset.h
    ? `${preset.w} / ${preset.h}`
    : `${canvasWidth} / ${canvasHeight}`;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 card p-3 rounded-xl">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={addZone} className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5">
            <Plus size={13} /> {t('layouts.add_zone')}
          </button>
          <button onClick={duplicateZone} disabled={!selected} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 disabled:opacity-40">
            <Copy size={13} /> {t('layouts.duplicate_zone')}
          </button>
          <button onClick={deleteZone} disabled={!selected} className="btn-danger text-xs py-1.5 px-3 flex items-center gap-1.5 disabled:opacity-40">
            <Trash2 size={13} /> {t('common.delete')}
          </button>
          {selected && (
            <>
              <button
                onClick={() => updateZone(selected.id, { zIndex: (selected.zIndex || 1) + 1 })}
                className="btn-secondary text-xs py-1.5 px-2.5 flex items-center gap-1"
                title={t('layouts.bring_forward')}
              >
                <ArrowUp size={13} />
              </button>
              <button
                onClick={() => updateZone(selected.id, { zIndex: Math.max(0, (selected.zIndex || 1) - 1) })}
                className="btn-secondary text-xs py-1.5 px-2.5 flex items-center gap-1"
                title={t('layouts.send_backward')}
              >
                <ArrowDown size={13} />
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-gray-500">
            <Grid size={13} /> {t('layouts.snap_grid')}:
            <select
              className="input py-1 px-2 text-xs w-20"
              value={snapStep}
              onChange={e => setSnapStep(Number(e.target.value))}
            >
              <option value={0}>Off</option>
              <option value={1}>1%</option>
              <option value={5}>5%</option>
              <option value={10}>10%</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-gray-500">
            {t('layouts.aspect_preview')}:
            <select
              className="input py-1 px-2 text-xs w-24"
              value={aspectId}
              onChange={e => setAspectId(e.target.value)}
            >
              {ASPECT_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        {/* Canvas */}
        <div className="xl:col-span-3 flex items-center justify-center bg-gray-950 rounded-2xl border border-gray-800 p-4 min-h-[420px]">
          <div
            ref={canvasRef}
            className="relative w-full max-w-[900px] max-h-[560px] bg-black border border-gray-700 overflow-hidden select-none"
            style={{
              aspectRatio: ratioValue,
              backgroundImage: snapStep > 0
                ? `linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)`
                : undefined,
              backgroundSize: snapStep > 0 ? `${snapStep}% ${snapStep}%` : undefined,
            }}
          >
            {zones.map(z => {
              const isSel = z.id === selectedId;
              return (
                <div
                  key={z.id}
                  onMouseDown={e => startInteraction(e, z, 'move')}
                  style={{
                    position: 'absolute',
                    left: `${z.x}%`,
                    top: `${z.y}%`,
                    width: `${z.width}%`,
                    height: `${z.height}%`,
                    zIndex: z.zIndex || 1,
                    background: z.background || '#1f2937',
                    border: isSel ? '2px solid #3b82f6' : (z.border || '1px solid rgba(255,255,255,0.2)'),
                    borderRadius: `${z.radius || 0}px`,
                    opacity: z.opacity ?? 1,
                  }}
                  className="cursor-move flex flex-col items-center justify-center text-white text-xs overflow-hidden"
                >
                  <div className="font-semibold truncate max-w-[90%] pointer-events-none">{z.name}</div>
                  <div className="text-[10px] text-white/60 font-mono pointer-events-none">
                    {z.x.toFixed(0)}%,{z.y.toFixed(0)}% · {z.width.toFixed(0)}×{z.height.toFixed(0)}%
                  </div>
                  {/* Resize handle */}
                  <div
                    onMouseDown={e => startInteraction(e, z, 'resize')}
                    className="absolute right-0 bottom-0 w-3.5 h-3.5 bg-blue-500 cursor-nwse-resize rounded-tl"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Inspector */}
        <div className="card rounded-2xl space-y-3">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Layers size={15} className="text-indigo-500" /> {t('layouts.zone_props')}
          </h3>
          {!selected ? (
            <p className="text-xs text-gray-500">{t('common.empty')}</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="label text-xs">Name</label>
                <input
                  className="input text-xs py-1.5"
                  value={selected.name}
                  onChange={e => updateZone(selected.id, { name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['x', 'y', 'width', 'height'] as const).map(k => (
                  <div key={k}>
                    <label className="label text-xs uppercase">{k} (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      className="input text-xs py-1.5 font-mono"
                      value={selected[k]}
                      onChange={e => updateZone(selected.id, { [k]: Number(e.target.value) })}
                    />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label text-xs">Z-Index</label>
                  <input
                    type="number"
                    className="input text-xs py-1.5 font-mono"
                    value={selected.zIndex}
                    onChange={e => updateZone(selected.id, { zIndex: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label text-xs">{t('layouts.opacity')}</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={1}
                    className="input text-xs py-1.5 font-mono"
                    value={selected.opacity ?? 1}
                    onChange={e => updateZone(selected.id, { opacity: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label text-xs">{t('layouts.radius')}</label>
                  <input
                    type="number"
                    min={0}
                    className="input text-xs py-1.5 font-mono"
                    value={selected.radius ?? 0}
                    onChange={e => updateZone(selected.id, { radius: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label text-xs">{t('layouts.fit_mode')}</label>
                  <select
                    className="input text-xs py-1.5"
                    value={selected.fitMode || 'cover'}
                    onChange={e => updateZone(selected.id, { fitMode: e.target.value as any })}
                  >
                    <option value="cover">cover</option>
                    <option value="contain">contain</option>
                    <option value="fill">fill</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label text-xs">{t('layouts.background')}</label>
                <input
                  className="input text-xs py-1.5 font-mono"
                  value={selected.background || ''}
                  onChange={e => updateZone(selected.id, { background: e.target.value })}
                />
              </div>
              <div>
                <label className="label text-xs">{t('layouts.border')}</label>
                <input
                  className="input text-xs py-1.5 font-mono"
                  value={selected.border || ''}
                  onChange={e => updateZone(selected.id, { border: e.target.value })}
                />
              </div>
              <div>
                <label className="label text-xs">Widget Type</label>
                <input
                  className="input text-xs py-1.5 font-mono"
                  value={selected.widgetType || ''}
                  onChange={e => updateZone(selected.id, { widgetType: e.target.value })}
                />
              </div>
              <div>
                <label className="label text-xs">{t('playlists.bound_playlist')}</label>
                <select
                  className="input text-xs py-1.5"
                  value={selected.playlistId || ''}
                  onChange={e => updateZone(selected.id, { playlistId: e.target.value || null })}
                >
                  <option value="">—</option>
                  {playlists.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
