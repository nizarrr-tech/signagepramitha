import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import {
  MonitorSmartphone, Plus, Link2, Unlink, Trash2, Edit2, Layers,
  Loader2, AlertCircle, RefreshCw, ChevronLeft, ChevronRight, Grid,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import { useAuth } from '../../components/AuthProvider';
import { useI18n } from '../../lib/i18n';
import {
  fetchScreens, createScreen, updateScreen, deleteScreen,
  revokeScreenToken, pairDevice,
  fetchScreenGroups, createScreenGroup, deleteScreenGroup, assignGroupLayout,
  fetchLayouts,
} from '../../lib/api';

export default function ScreensPage() {
  const { t } = useI18n();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('screen.manage');
  const canPair   = hasPermission('screen.pair');

  const [tab,      setTab]      = useState<'screens' | 'groups'>('screens');
  const [screens,  setScreens]  = useState<any[]>([]);
  const [groups,   setGroups]   = useState<any[]>([]);
  const [layouts,  setLayouts]  = useState<any[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [page,     setPage]     = useState(1);
  const [total,    setTotal]    = useState(0);
  const [search,   setSearch]   = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [editingScreen, setEditingScreen] = useState<any | null>(null);
  const [showNewScreen, setShowNewScreen] = useState(false);
  const [pairTarget,    setPairTarget]    = useState<any | null>(null);
  const [showNewGroup,  setShowNewGroup]  = useState(false);
  const [bulkGroup,     setBulkGroup]     = useState<any | null>(null);

  const LIMIT = 15;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sr, gr, lr] = await Promise.all([
        fetchScreens({
          page,
          limit: LIMIT,
          search: search || undefined,
          groupId: groupFilter || undefined,
          status: statusFilter || undefined,
        }),
        fetchScreenGroups({ limit: 100 }),
        fetchLayouts({ limit: 100, isTemplate: 'false' }),
      ]);
      setScreens(sr.data.data || []);
      setTotal(sr.data.total || 0);
      setGroups(gr.data.data || []);
      setLayouts(lr.data.data || []);
    } catch (err: any) {
      const msg = err.response?.data?.message || t('common.error');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, search, groupFilter, statusFilter, t]);

  useEffect(() => { load(); }, [load]);

  const handleDeleteScreen = async (s: any) => {
    if (!confirm(t('common.confirm_delete'))) return;
    try {
      await deleteScreen(s.id);
      toast.success(t('common.success'));
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  const handleRevoke = async (s: any) => {
    if (!confirm(`${t('screens.revoke_token')}: ${s.name}?`)) return;
    try {
      await revokeScreenToken(s.id);
      toast.success(t('common.success'));
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  const handleDeleteGroup = async (g: any) => {
    if (!confirm(t('common.confirm_delete'))) return;
    try {
      await deleteScreenGroup(g.id);
      toast.success(t('common.success'));
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <AppLayout>
      <Head><title>{t('screens.title')}</title></Head>
      <PermissionGate
        perm="screen.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <MonitorSmartphone size={20} className="text-red-500" /> {t('screens.title')}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              {canManage && tab === 'screens' && (
                <button onClick={() => { setEditingScreen(null); setShowNewScreen(true); }} className="btn-primary flex items-center gap-2 text-sm">
                  <Plus size={15} /> {t('screens.new_screen')}
                </button>
              )}
              {canManage && tab === 'groups' && (
                <button onClick={() => setShowNewGroup(true)} className="btn-primary flex items-center gap-2 text-sm">
                  <Plus size={15} /> {t('screens.new_group')}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex gap-2">
              <button
                onClick={() => setTab('screens')}
                className={`px-4 py-2 rounded-xl text-sm font-semibold ${
                  tab === 'screens' ? 'bg-red-600 text-white' : 'btn-secondary'
                }`}
              >
                {t('screens.tab_screens')} ({total})
              </button>
              <button
                onClick={() => setTab('groups')}
                className={`px-4 py-2 rounded-xl text-sm font-semibold ${
                  tab === 'groups' ? 'bg-red-600 text-white' : 'btn-secondary'
                }`}
              >
                {t('screens.tab_groups')} ({groups.length})
              </button>
            </div>

            {tab === 'screens' && (
              <div className="flex flex-wrap gap-2">
                <input
                  className="input text-sm w-44"
                  placeholder={t('common.search')}
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPage(1); }}
                />
                <select
                  className="input text-sm w-40"
                  value={groupFilter}
                  onChange={e => { setGroupFilter(e.target.value); setPage(1); }}
                >
                  <option value="">{t('screens.group')}: All</option>
                  {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <select
                  className="input text-sm w-36"
                  value={statusFilter}
                  onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                >
                  <option value="">{t('common.status')}: All</option>
                  {['ONLINE', 'IDLE', 'OFFLINE', 'UNPAIRED'].map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={32} className="animate-spin text-red-500" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-500">
              <AlertCircle size={28} className="text-red-400" />
              <p className="text-sm">{error}</p>
              <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
                <RefreshCw size={14} /> {t('common.retry')}
              </button>
            </div>
          ) : tab === 'screens' ? (
            screens.length === 0 ? (
              <div className="card text-center py-20 text-gray-500">{t('common.empty')}</div>
            ) : (
              <>
                <div className="card p-0 rounded-2xl overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-100 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">
                        <th className="text-left px-4 py-3">Name</th>
                        <th className="text-left px-4 py-3">{t('screens.location')}</th>
                        <th className="text-left px-4 py-3">{t('screens.group')}</th>
                        <th className="text-left px-4 py-3">{t('screens.resolution')}</th>
                        <th className="text-left px-4 py-3">{t('screens.timezone')}</th>
                        <th className="text-left px-4 py-3">Layout</th>
                        <th className="text-left px-4 py-3">{t('common.status')}</th>
                        <th className="px-4 py-3">{t('common.actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {screens.map(s => (
                        <tr key={s.id} className="border-t border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/30">
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                            <div>{s.name}</div>
                            {s.tags?.length > 0 && (
                              <div className="flex gap-1 mt-0.5 flex-wrap">
                                {s.tags.map((tag: string) => (
                                  <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-800 text-gray-500">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs">{s.location || '—'}</td>
                          <td className="px-4 py-3 text-gray-500 text-xs">{s.group?.name || '—'}</td>
                          <td className="px-4 py-3 text-xs font-mono text-gray-500">
                            {s.width}×{s.height} ({s.orientation})
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-500">{s.timezone}</td>
                          <td className="px-4 py-3 text-xs text-blue-500">{s.assignedLayout?.name || '—'}</td>
                          <td className="px-4 py-3">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                              s.status === 'ONLINE' ? 'bg-green-500/15 text-green-500' :
                              s.status === 'IDLE'   ? 'bg-blue-500/15 text-blue-500' :
                              s.status === 'OFFLINE'? 'bg-red-500/15 text-red-500' :
                              'bg-gray-500/15 text-gray-500'
                            }`}>
                              {s.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1.5">
                              {canPair && (
                                <button
                                  onClick={() => setPairTarget(s)}
                                  className="p-1.5 rounded-lg hover:bg-blue-500/10 text-blue-500"
                                  title={t('screens.pair_device')}
                                >
                                  <Link2 size={14} />
                                </button>
                              )}
                              {canPair && s.isPaired && (
                                <button
                                  onClick={() => handleRevoke(s)}
                                  className="p-1.5 rounded-lg hover:bg-amber-500/10 text-amber-500"
                                  title={t('screens.revoke_token')}
                                >
                                  <Unlink size={14} />
                                </button>
                              )}
                              {canManage && (
                                <>
                                  <button
                                    onClick={() => { setEditingScreen(s); setShowNewScreen(true); }}
                                    className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500"
                                    title={t('common.edit')}
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteScreen(s)}
                                    className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-500"
                                    title={t('common.delete')}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <span className="text-xs text-gray-500">{t('common.total')}: {total}</span>
                    <div className="flex gap-2">
                      <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary p-2">
                        <ChevronLeft size={15} />
                      </button>
                      <span className="text-sm text-gray-500 self-center">{page} / {totalPages}</span>
                      <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="btn-secondary p-2">
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )
          ) : groups.length === 0 ? (
            <div className="card text-center py-20 text-gray-500">{t('common.empty')}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groups.map(g => (
                <div key={g.id} className="card rounded-2xl flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <Layers size={16} className="text-purple-500" /> {g.name}
                      </h3>
                      {g.isVideoWall && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-400 flex items-center gap-1">
                          <Grid size={10} /> {g.wallRows}×{g.wallCols}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{g.description || '—'}</p>
                    <p className="text-xs text-gray-500 mt-2">
                      Screens: <strong className="text-gray-900 dark:text-white">{g._count?.screens ?? 0}</strong> · Layout:{' '}
                      <span className="text-blue-500">{g.assignedLayout?.name || '—'}</span>
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex gap-2 pt-2 border-t border-gray-200 dark:border-gray-800">
                      <button onClick={() => setBulkGroup(g)} className="btn-secondary text-xs flex-1 py-1.5">
                        {t('screens.assign_layout')}
                      </button>
                      <button onClick={() => handleDeleteGroup(g)} className="btn-danger text-xs py-1.5 px-3">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {showNewScreen && (
          <ScreenModal
            initial={editingScreen}
            groups={groups}
            layouts={layouts}
            onClose={() => setShowNewScreen(false)}
            onSaved={load}
            t={t}
          />
        )}
        {pairTarget && (
          <PairModal screen={pairTarget} onClose={() => setPairTarget(null)} onPaired={load} t={t} />
        )}
        {showNewGroup && (
          <GroupModal layouts={layouts} onClose={() => setShowNewGroup(false)} onCreated={load} t={t} />
        )}
        {bulkGroup && (
          <BulkAssignModal group={bulkGroup} layouts={layouts} onClose={() => setBulkGroup(null)} onDone={load} t={t} />
        )}
      </PermissionGate>
    </AppLayout>
  );
}

function ScreenModal({ initial, groups, layouts, onClose, onSaved, t }: any) {
  const [name, setName]             = useState(initial?.name || '');
  const [location, setLocation]     = useState(initial?.location || '');
  const [tags, setTags]             = useState((initial?.tags || []).join(', '));
  const [groupId, setGroupId]       = useState(initial?.groupId || '');
  const [layoutId, setLayoutId]     = useState(initial?.assignedLayoutId || '');
  const [width, setWidth]           = useState(initial?.width || 1920);
  const [height, setHeight]         = useState(initial?.height || 1080);
  const [orientation, setOrient]    = useState(initial?.orientation || 'LANDSCAPE');
  const [timezone, setTimezone]     = useState(initial?.timezone || 'Asia/Jakarta');
  const [saving, setSaving]         = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        location,
        tags: tags.split(',').map((s: string) => s.trim()).filter(Boolean),
        groupId: groupId || null,
        assignedLayoutId: layoutId || null,
        width: Number(width),
        height: Number(height),
        orientation,
        timezone,
      };
      if (initial) await updateScreen(initial.id, payload);
      else await createScreen(payload);
      toast.success(t('common.success'));
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4">
          {initial ? t('common.edit') : t('screens.new_screen')}
        </h2>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label">Name</label>
            <input className="input text-sm" value={name} onChange={e => setName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t('screens.location')}</label>
              <input className="input text-sm" value={location} onChange={e => setLocation(e.target.value)} />
            </div>
            <div>
              <label className="label">{t('screens.tags')}</label>
              <input className="input text-sm" value={tags} onChange={e => setTags(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Width</label>
              <input type="number" className="input text-sm" value={width} onChange={e => setWidth(Number(e.target.value))} />
            </div>
            <div>
              <label className="label">Height</label>
              <input type="number" className="input text-sm" value={height} onChange={e => setHeight(Number(e.target.value))} />
            </div>
            <div>
              <label className="label">{t('screens.orientation')}</label>
              <select className="input text-sm" value={orientation} onChange={e => setOrient(e.target.value)}>
                <option value="LANDSCAPE">LANDSCAPE</option>
                <option value="PORTRAIT">PORTRAIT</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t('screens.timezone')}</label>
              <input className="input text-sm" value={timezone} onChange={e => setTimezone(e.target.value)} placeholder="Asia/Jakarta" />
            </div>
            <div>
              <label className="label">{t('screens.group')}</label>
              <select className="input text-sm" value={groupId} onChange={e => setGroupId(e.target.value)}>
                <option value="">—</option>
                {groups.map((g: any) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">{t('screens.assign_layout')}</label>
            <select className="input text-sm" value={layoutId} onChange={e => setLayoutId(e.target.value)}>
              <option value="">—</option>
              {layouts.map((l: any) => <option key={l.id} value={l.id}>{l.name} ({l.orientation})</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {saving && <Loader2 size={14} className="animate-spin" />}
              {t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PairModal({ screen, onClose, onPaired, t }: any) {
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await pairDevice({ code: code.trim().toUpperCase(), screenId: screen.id });
      toast.success(t('common.success'));
      onPaired();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card rounded-2xl p-6 w-full max-w-sm shadow-2xl">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-2">{t('screens.pair_device')}</h2>
        <p className="text-xs text-gray-500 mb-4">{screen.name}</p>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">{t('screens.pairing_code')}</label>
            <input
              className="input text-center font-mono text-lg tracking-widest uppercase"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              placeholder="AB12CD"
              required
              autoFocus
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {saving && <Loader2 size={14} className="animate-spin" />}
              {t('screens.pair_device')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function GroupModal({ layouts, onClose, onCreated, t }: any) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [layoutId, setLayoutId] = useState('');
  const [isVideoWall, setIsVideoWall] = useState(false);
  const [wallRows, setWallRows] = useState(1);
  const [wallCols, setWallCols] = useState(1);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createScreenGroup({
        name,
        description: desc,
        assignedLayoutId: layoutId || undefined,
        isVideoWall,
        wallRows: Number(wallRows),
        wallCols: Number(wallCols),
      });
      toast.success(t('common.success'));
      onCreated();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4">{t('screens.new_group')}</h2>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label">Name</label>
            <input className="input text-sm" value={name} onChange={e => setName(e.target.value)} required />
          </div>
          <div>
            <label className="label">{t('roles.description')}</label>
            <input className="input text-sm" value={desc} onChange={e => setDesc(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('screens.assign_layout')}</label>
            <select className="input text-sm" value={layoutId} onChange={e => setLayoutId(e.target.value)}>
              <option value="">—</option>
              {layouts.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={isVideoWall} onChange={e => setIsVideoWall(e.target.checked)} />
            {t('screens.video_wall')}
          </label>
          {isVideoWall && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Rows</label>
                <input type="number" min={1} className="input text-sm" value={wallRows} onChange={e => setWallRows(Number(e.target.value))} />
              </div>
              <div>
                <label className="label">Cols</label>
                <input type="number" min={1} className="input text-sm" value={wallCols} onChange={e => setWallCols(Number(e.target.value))} />
              </div>
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">{t('common.create')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function BulkAssignModal({ group, layouts, onClose, onDone, t }: any) {
  const [layoutId, setLayoutId] = useState(group.assignedLayoutId || '');
  const [applyToScreens, setApply] = useState(true);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!layoutId) return;
    setSaving(true);
    try {
      await assignGroupLayout(group.id, layoutId, applyToScreens);
      toast.success(t('common.success'));
      onDone();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card rounded-2xl p-6 w-full max-w-sm shadow-2xl">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-2">{t('screens.assign_layout')}</h2>
        <p className="text-xs text-gray-500 mb-4">{group.name}</p>
        <form onSubmit={submit} className="space-y-4">
          <select className="input text-sm" value={layoutId} onChange={e => setLayoutId(e.target.value)} required>
            <option value="">—</option>
            {layouts.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <label className="flex items-center gap-2 text-xs text-gray-500">
            <input type="checkbox" checked={applyToScreens} onChange={e => setApply(e.target.checked)} />
            {t('screens.bulk_assign')}
          </label>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving || !layoutId} className="btn-primary flex-1">{t('common.save')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
