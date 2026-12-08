import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import toast from 'react-hot-toast';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowLeft, Save, Plus, Trash2, GripVertical, Clock, Play, Loader2, AlertCircle, RefreshCw,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import WidgetConfigForm from '../../components/WidgetConfigForm';
import ScheduleRuleEditor, { ScheduleRule } from '../../components/ScheduleRuleEditor';
import { useAuth } from '../../components/AuthProvider';
import { useI18n } from '../../lib/i18n';
import {
  fetchPlaylist, updatePlaylist, submitPlaylist, approvePlaylist, rejectPlaylist,
  resolvePlaylist, fetchWidgets, fetchScreens,
} from '../../lib/api';
import { WidgetMeta } from '../../widgets/types';

function SortableItem({ item, selected, onSelect, onDelete }: any) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item._localId });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer ${
        selected ? 'border-blue-500 bg-blue-500/10' : 'card hover:border-gray-400 dark:hover:border-gray-600'
      }`}
    >
      <button type="button" {...attributes} {...listeners} className="text-gray-400 cursor-grab">
        <GripVertical size={15} />
      </button>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-bold text-gray-900 dark:text-white truncate">{item.widgetKey}</div>
        <div className="text-[11px] text-gray-500">{item.durationSec}s · {item.transition}</div>
      </div>
      <button
        type="button"
        onClick={e => { e.stopPropagation(); onDelete(); }}
        className="text-red-500 p-1 hover:bg-red-500/10 rounded"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}

export default function PlaylistDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const { t } = useI18n();
  const { hasPermission } = useAuth();
  const canPublish = hasPermission('playlist.publish');

  const [playlist,  setPlaylist]  = useState<any>(null);
  const [name,      setName]      = useState('');
  const [loop,      setLoop]      = useState(true);
  const [transition, setTransition] = useState('fade');
  const [schedule,  setSchedule]  = useState<ScheduleRule | null>(null);
  const [items,     setItems]     = useState<any[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  const [widgets,   setWidgets]   = useState<WidgetMeta[]>([]);
  const [screens,   setScreens]   = useState<any[]>([]);
  const [simScreen, setSimScreen] = useState('');
  const [simAt,     setSimAt]     = useState(() => new Date().toISOString().slice(0, 16));
  const [simResult, setSimResult] = useState<any>(null);

  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [saving,    setSaving]    = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const load = useCallback(async () => {
    if (!id || typeof id !== 'string') return;
    setLoading(true);
    setError('');
    try {
      const [pr, wr, sr] = await Promise.all([
        fetchPlaylist(id),
        fetchWidgets(),
        fetchScreens({ limit: 100 }).catch(() => ({ data: { data: [] } })),
      ]);
      const p = pr.data;
      setPlaylist(p);
      setName(p.name);
      setLoop(p.loop);
      setTransition(p.defaultTransition || 'fade');
      setSchedule(p.schedule || null);
      setItems((p.items || []).map((it: any, i: number) => ({ ...it, _localId: it.id || `item-${i}-${Date.now()}` })));
      setWidgets(wr.data || []);
      setScreens(sr.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    if (!playlist) return;
    setSaving(true);
    try {
      await updatePlaylist(playlist.id, {
        name,
        loop,
        defaultTransition: transition,
        schedule,
        items: items.map(it => ({
          widgetKey: it.widgetKey,
          config: it.config || {},
          durationSec: Number(it.durationSec) || 10,
          transition: it.transition || transition,
          schedule: it.schedule || null,
          isEnabled: it.isEnabled !== false,
        })),
      });
      toast.success(t('common.success'));
      await load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleSimulate = async () => {
    if (!playlist) return;
    try {
      const r = await resolvePlaylist(playlist.id, {
        screenId: simScreen || undefined,
        at: simAt ? new Date(simAt).toISOString() : undefined,
      });
      setSimResult(r.data);
    } catch {
      toast.error(t('common.error'));
    }
  };

  const addItem = (widgetKey: string) => {
    const meta = widgets.find(w => w.key === widgetKey);
    const next = [
      ...items,
      {
        _localId: `new-${Date.now()}`,
        widgetKey,
        config: { ...(meta?.defaults || {}) },
        durationSec: 10,
        transition,
        schedule: null,
        isEnabled: true,
      },
    ];
    setItems(next);
    setSelectedIdx(next.length - 1);
  };

  const selItem = items[selectedIdx] || null;
  const selMeta = selItem ? widgets.find(w => w.key === selItem.widgetKey) : null;

  return (
    <AppLayout>
      <Head><title>{playlist?.name || t('playlists.title')}</title></Head>
      <PermissionGate
        perm="playlist.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6 space-y-5">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={32} className="animate-spin text-red-500" />
            </div>
          ) : error || !playlist ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-500">
              <AlertCircle size={28} className="text-red-400" />
              <p className="text-sm">{error}</p>
              <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
                <RefreshCw size={14} /> {t('common.retry')}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Link href="/playlists" className="btn-secondary p-2"><ArrowLeft size={16} /></Link>
                  <input className="input font-bold w-64" value={name} onChange={e => setName(e.target.value)} />
                  <span className="text-xs px-2.5 py-1 rounded-full bg-gray-200 dark:bg-gray-800">{playlist.status}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-1.5 text-sm">
                    <Save size={14} /> {t('common.save')}
                  </button>
                  {playlist.status === 'DRAFT' && (
                    <button onClick={async () => { await submitPlaylist(playlist.id); toast.success(t('common.success')); load(); }} className="btn-secondary text-sm">
                      {t('admin.submit_review')}
                    </button>
                  )}
                  {canPublish && playlist.status !== 'PUBLISHED' && (
                    <button onClick={async () => { await approvePlaylist(playlist.id); toast.success(t('common.success')); load(); }} className="btn-success text-sm">
                      {t('admin.approve_publish')}
                    </button>
                  )}
                  {canPublish && playlist.status === 'PENDING_REVIEW' && (
                    <button onClick={async () => { await rejectPlaylist(playlist.id); toast.success(t('common.success')); load(); }} className="btn-danger text-sm">
                      {t('admin.reject')}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left: Items & Drag-Drop */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="card rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{t('playlists.add_item')}</span>
                      <select
                        className="input text-xs w-44"
                        value=""
                        onChange={e => { if (e.target.value) addItem(e.target.value); }}
                      >
                        <option value="">+ {t('playlists.add_item')}</option>
                        {widgets.map(w => <option key={w.key} value={w.key}>{w.label}</option>)}
                      </select>
                    </div>

                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={ev => {
                        const { active, over } = ev;
                        if (over && active.id !== over.id) {
                          const oldIdx = items.findIndex(i => i._localId === active.id);
                          const newIdx = items.findIndex(i => i._localId === over.id);
                          setItems(arrayMove(items, oldIdx, newIdx));
                          setSelectedIdx(newIdx);
                        }
                      }}
                    >
                      <SortableContext items={items.map(i => i._localId)} strategy={verticalListSortingStrategy}>
                        <div className="space-y-2">
                          {items.map((it, idx) => (
                            <SortableItem
                              key={it._localId}
                              item={it}
                              selected={idx === selectedIdx}
                              onSelect={() => setSelectedIdx(idx)}
                              onDelete={() => setItems(items.filter((_, i) => i !== idx))}
                            />
                          ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                  </div>

                  {/* Playlist-level Schedule */}
                  <div className="card rounded-2xl space-y-3">
                    <h3 className="text-sm font-bold flex items-center gap-1.5">
                      <Clock size={14} /> {t('playlists.schedule')} (Playlist)
                    </h3>
                    <ScheduleRuleEditor value={schedule} onChange={setSchedule} />
                  </div>
                </div>

                {/* Middle: Selected Item Config & Item Schedule */}
                <div className="lg:col-span-4 card rounded-2xl space-y-4">
                  {!selItem ? (
                    <p className="text-xs text-gray-500">{t('common.empty')}</p>
                  ) : (
                    <>
                      <h3 className="text-sm font-bold">{selMeta?.label || selItem.widgetKey}</h3>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="label text-xs">{t('playlists.duration')}</label>
                          <input
                            type="number"
                            min={1}
                            className="input text-xs"
                            value={selItem.durationSec}
                            onChange={e => setItems(items.map((x, i) => i === selectedIdx ? { ...x, durationSec: Number(e.target.value) } : x))}
                          />
                        </div>
                        <div>
                          <label className="label text-xs">{t('playlists.transition')}</label>
                          <select
                            className="input text-xs"
                            value={selItem.transition}
                            onChange={e => setItems(items.map((x, i) => i === selectedIdx ? { ...x, transition: e.target.value } : x))}
                          >
                            <option value="fade">fade</option>
                            <option value="slide">slide</option>
                            <option value="cut">cut</option>
                          </select>
                        </div>
                      </div>
                      {selMeta && (
                        <WidgetConfigForm
                          widget={selMeta}
                          value={selItem.config}
                          onChange={cfg => setItems(items.map((x, i) => i === selectedIdx ? { ...x, config: cfg } : x))}
                        />
                      )}
                      <div>
                        <label className="label text-xs">{t('playlists.schedule')} (Item)</label>
                        <ScheduleRuleEditor
                          value={selItem.schedule}
                          onChange={rule => setItems(items.map((x, i) => i === selectedIdx ? { ...x, schedule: rule } : x))}
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Right: Timeline Preview */}
                <div className="lg:col-span-4 card rounded-2xl space-y-3">
                  <h3 className="text-sm font-bold flex items-center gap-1.5">
                    <Play size={14} className="text-green-500" /> {t('playlists.timeline_preview')}
                  </h3>
                  <select className="input text-xs" value={simScreen} onChange={e => setSimScreen(e.target.value)}>
                    <option value="">Default (Asia/Jakarta)</option>
                    {screens.map(s => <option key={s.id} value={s.id}>{s.name} ({s.timezone})</option>)}
                  </select>
                  <input
                    type="datetime-local"
                    className="input text-xs"
                    value={simAt}
                    onChange={e => setSimAt(e.target.value)}
                  />
                  <button onClick={handleSimulate} className="btn-secondary w-full text-xs py-2">
                    {t('playlists.simulate')}
                  </button>
                  {simResult && (
                    <div className="space-y-2 text-xs border-t border-gray-200 dark:border-gray-800 pt-3">
                      <div>Mode: <strong>{simResult.mode}</strong> · {simResult.zoned?.dateStr} (day {simResult.zoned?.dayOfWeek})</div>
                      <div className="space-y-1">
                        {(simResult.items || []).map((it: any, i: number) => (
                          <div key={i} className="p-2 rounded bg-gray-100 dark:bg-gray-800 font-mono text-[11px]">
                            #{i + 1} {it.widgetKey} ({it.durationSec}s)
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </PermissionGate>
    </AppLayout>
  );
}
