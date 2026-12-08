import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';
import {
  Activity, RefreshCw, RotateCw, Bell, Check, Loader2, AlertCircle, Bug, PlaySquare,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import { useAuth } from '../../components/AuthProvider';
import { useI18n } from '../../lib/i18n';
import { getServerUrl } from '../../lib/network';
import {
  fetchMonitoringScreens, fetchMonitoringAlerts, ackMonitoringAlert,
  fetchMonitoringPop, fetchMonitoringErrors, sendScreenCommand, fetchScreenGroups,
} from '../../lib/api';

export default function MonitoringPage() {
  const { t } = useI18n();
  const { activeTenantId, hasPermission } = useAuth();
  const canCommand = hasPermission('screen.manage');

  const [tab,      setTab]      = useState<'screens' | 'alerts' | 'pop' | 'errors'>('screens');
  const [summary,  setSummary]  = useState<any>({ total: 0, online: 0, offline: 0, idle: 0, unpaired: 0 });
  const [screens,  setScreens]  = useState<any[]>([]);
  const [groups,   setGroups]   = useState<any[]>([]);
  const [alerts,   setAlerts]   = useState<any[]>([]);
  const [pops,     setPops]     = useState<any[]>([]);
  const [errors,   setErrors]   = useState<any[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [search,   setSearch]   = useState('');
  const [status,   setStatus]   = useState('');
  const [groupId,  setGroupId]  = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sr, gr, ar, pr, er] = await Promise.all([
        fetchMonitoringScreens({ limit: 100, search: search || undefined, status: status || undefined, groupId: groupId || undefined }),
        fetchScreenGroups({ limit: 100 }).catch(() => ({ data: { data: [] } })),
        fetchMonitoringAlerts({ limit: 50 }),
        fetchMonitoringPop({ limit: 50 }),
        fetchMonitoringErrors({ limit: 50 }),
      ]);
      setScreens(sr.data.data || []);
      setSummary(sr.data.summary || { total: 0, online: 0, offline: 0, idle: 0, unpaired: 0 });
      setGroups(gr.data.data || []);
      setAlerts(ar.data.data || []);
      setPops(pr.data.data || []);
      setErrors(er.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [search, status, groupId, t]);

  useEffect(() => { load(); }, [load]);

  // Live Socket.IO dashboard updates
  useEffect(() => {
    if (!activeTenantId) return;
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || process.env.NEXT_PUBLIC_API_URL || getServerUrl();
    const sock = io(wsUrl, {
      transports: ['websocket', 'polling'],
      query: { channel: 'dashboard', tenantId: activeTenantId },
    });
    sock.on(`dashboard:${activeTenantId}:screen-status`, (ev: any) => {
      setScreens(prev => prev.map(s => (s.id === ev.screenId ? { ...s, ...ev } : s)));
    });
    return () => { sock.disconnect(); };
  }, [activeTenantId]);

  const handleCmd = async (screenId: string, cmd: 'reload' | 'restart' | 'refresh') => {
    try {
      await sendScreenCommand(screenId, cmd);
      toast.success(t('common.success'));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  const handleAck = async (id: string) => {
    try {
      await ackMonitoringAlert(id);
      toast.success(t('common.success'));
      load();
    } catch { toast.error(t('common.error')); }
  };

  return (
    <AppLayout>
      <Head><title>{t('monitoring.title')}</title></Head>
      <PermissionGate
        perm="screen.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Activity size={20} className="text-teal-500" /> {t('monitoring.title')}
            </h1>
            <button onClick={load} className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
              <RefreshCw size={13} /> {t('common.refresh')}
            </button>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Total',    val: summary.total,    cls: 'text-gray-900 dark:text-white' },
              { label: 'ONLINE',   val: summary.online,   cls: 'text-green-500' },
              { label: 'OFFLINE',  val: summary.offline,  cls: 'text-red-500' },
              { label: 'IDLE',     val: summary.idle,     cls: 'text-blue-500' },
              { label: 'UNPAIRED', val: summary.unpaired, cls: 'text-gray-400' },
            ].map(c => (
              <div key={c.label} className="card rounded-2xl p-4">
                <div className="text-xs text-gray-500">{c.label}</div>
                <div className={`text-2xl font-black mt-1 ${c.cls}`}>{c.val}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setTab('screens')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${tab === 'screens' ? 'bg-teal-600 text-white' : 'btn-secondary'}`}>
                {t('monitoring.tab_screens')}
              </button>
              <button onClick={() => setTab('alerts')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${tab === 'alerts' ? 'bg-teal-600 text-white' : 'btn-secondary'}`}>
                <Bell size={12} /> {t('monitoring.tab_alerts')} ({alerts.filter(a => !a.acknowledgedAt).length})
              </button>
              <button onClick={() => setTab('pop')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${tab === 'pop' ? 'bg-teal-600 text-white' : 'btn-secondary'}`}>
                <PlaySquare size={12} /> {t('monitoring.tab_pop')}
              </button>
              <button onClick={() => setTab('errors')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${tab === 'errors' ? 'bg-teal-600 text-white' : 'btn-secondary'}`}>
                <Bug size={12} /> {t('monitoring.tab_errors')}
              </button>
            </div>

            {tab === 'screens' && (
              <div className="flex flex-wrap gap-2">
                <input className="input text-xs w-40" placeholder={t('common.search')} value={search} onChange={e => setSearch(e.target.value)} />
                <select className="input text-xs w-36" value={groupId} onChange={e => setGroupId(e.target.value)}>
                  <option value="">Group: All</option>
                  {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <select className="input text-xs w-32" value={status} onChange={e => setStatus(e.target.value)}>
                  <option value="">Status: All</option>
                  {['ONLINE', 'OFFLINE', 'IDLE', 'UNPAIRED'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex justify-center py-20"><Loader2 size={32} className="animate-spin text-red-500" /></div>
          ) : error ? (
            <div className="flex flex-col items-center py-20 gap-3 text-gray-500">
              <AlertCircle size={28} className="text-red-400" />
              <p className="text-sm">{error}</p>
              <button onClick={load} className="btn-secondary text-xs">{t('common.retry')}</button>
            </div>
          ) : tab === 'screens' ? (
            <div className="card p-0 rounded-2xl overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-100 dark:bg-gray-800/50 text-gray-500 uppercase">
                    <th className="text-left px-4 py-3">Screen</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-left px-4 py-3">Layout</th>
                    <th className="text-left px-4 py-3">Playing</th>
                    <th className="text-left px-4 py-3">Last Seen</th>
                    <th className="text-left px-4 py-3">IP / Res</th>
                    {canCommand && <th className="px-4 py-3">{t('common.actions')}</th>}
                  </tr>
                </thead>
                <tbody>
                  {screens.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-12 text-gray-500">{t('common.empty')}</td></tr>
                  ) : screens.map(s => (
                    <tr key={s.id} className="border-t border-gray-200 dark:border-gray-800">
                      <td className="px-4 py-3">
                        <div className="font-bold">{s.name}</div>
                        <div className="text-gray-500">{s.location || '—'} · {s.group?.name || 'No Group'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full font-semibold ${
                          s.status === 'ONLINE' ? 'bg-green-500/15 text-green-500' :
                          s.status === 'OFFLINE'? 'bg-red-500/15 text-red-500' :
                          'bg-gray-500/15 text-gray-500'
                        }`}>{s.status}</span>
                      </td>
                      <td className="px-4 py-3">{s.assignedLayout?.name || '—'}</td>
                      <td className="px-4 py-3 font-mono text-[11px] max-w-[200px] truncate">
                        {s.currentPlaying ? JSON.stringify(s.currentPlaying) : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-500">{s.lastSeenAt ? new Date(s.lastSeenAt).toLocaleString('id-ID') : '—'}</td>
                      <td className="px-4 py-3 font-mono text-gray-500">{s.ipAddress || '—'} · {s.width}×{s.height}</td>
                      {canCommand && (
                        <td className="px-4 py-3">
                          <div className="flex justify-center gap-1">
                            <button onClick={() => handleCmd(s.id, 'refresh')} className="btn-secondary py-1 px-2 text-[11px]">{t('monitoring.refresh_content')}</button>
                            <button onClick={() => handleCmd(s.id, 'reload')} className="btn-secondary py-1 px-2 text-[11px]" title={t('monitoring.reload')}><RotateCw size={12} /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : tab === 'alerts' ? (
            <div className="space-y-2">
              {alerts.length === 0 ? <div className="card text-center py-12 text-gray-500">{t('common.empty')}</div> : alerts.map(a => (
                <div key={a.id} className="card rounded-xl flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-red-500">{a.type} · {a.severity}</div>
                    <div>{a.message}</div>
                    <div className="text-gray-500 mt-0.5">{new Date(a.createdAt).toLocaleString('id-ID')}</div>
                  </div>
                  {!a.acknowledgedAt ? (
                    <button onClick={() => handleAck(a.id)} className="btn-secondary py-1.5 px-3 flex items-center gap-1">
                      <Check size={12} /> {t('monitoring.acknowledge')}
                    </button>
                  ) : (
                    <span className="text-green-500">Ack</span>
                  )}
                </div>
              ))}
            </div>
          ) : tab === 'pop' ? (
            <div className="card p-0 rounded-2xl overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-100 dark:bg-gray-800/50 text-gray-500 uppercase">
                    <th className="text-left px-4 py-3">Played At</th>
                    <th className="text-left px-4 py-3">Screen</th>
                    <th className="text-left px-4 py-3">Zone</th>
                    <th className="text-left px-4 py-3">Placement / Item</th>
                    <th className="text-left px-4 py-3">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {pops.length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-12 text-gray-500">{t('common.empty')}</td></tr>
                  ) : pops.map(p => (
                    <tr key={p.id} className="border-t border-gray-200 dark:border-gray-800 font-mono">
                      <td className="px-4 py-2">{new Date(p.playedAt).toLocaleString('id-ID')}</td>
                      <td className="px-4 py-2">{p.screenId}</td>
                      <td className="px-4 py-2">{p.zoneId || '—'}</td>
                      <td className="px-4 py-2">{p.placementId || p.playlistItemId || '—'}</td>
                      <td className="px-4 py-2">{p.durationSec}s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-2">
              {errors.length === 0 ? <div className="card text-center py-12 text-gray-500">{t('common.empty')}</div> : errors.map(er => (
                <div key={er.id} className="card rounded-xl text-xs space-y-1">
                  <div className="flex justify-between text-gray-500">
                    <span className="font-mono">{er.screenId}</span>
                    <span>{new Date(er.createdAt).toLocaleString('id-ID')}</span>
                  </div>
                  <div className="text-red-500 font-semibold">{er.message}</div>
                  {er.stack && <pre className="text-[10px] text-gray-400 overflow-auto max-h-24">{er.stack}</pre>}
                </div>
              ))}
            </div>
          )}
        </div>
      </PermissionGate>
    </AppLayout>
  );
}
