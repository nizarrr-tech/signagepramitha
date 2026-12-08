import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import { AlertTriangle, Loader2, AlertCircle, RefreshCw, PowerOff } from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import WidgetConfigForm from '../../components/WidgetConfigForm';
import { useI18n } from '../../lib/i18n';
import {
  fetchEmergencyOverrides, createEmergencyOverride, deactivateEmergencyOverride,
  fetchScreens, fetchScreenGroups, fetchWidgets,
} from '../../lib/api';
import { WidgetMeta } from '../../widgets/types';

export default function EmergencyPage() {
  const { t } = useI18n();
  const [list,    setList]    = useState<any[]>([]);
  const [screens, setScreens] = useState<any[]>([]);
  const [groups,  setGroups]  = useState<any[]>([]);
  const [widgets, setWidgets] = useState<WidgetMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  const [title,      setTitle]      = useState('');
  const [targetType, setTargetType] = useState<'ALL' | 'GROUP' | 'SCREEN'>('ALL');
  const [targetId,   setTargetId]   = useState('');
  const [widgetKey,  setWidgetKey]  = useState('text');
  const [config,     setConfig]     = useState<Record<string, any>>({ title: 'PERHATIAN', body: '' });
  const [expiresAt,  setExpiresAt]  = useState(() => new Date(Date.now() + 30 * 60000).toISOString().slice(0, 16));
  const [saving,     setSaving]     = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [er, sr, gr, wr] = await Promise.all([
        fetchEmergencyOverrides({ limit: 50 }),
        fetchScreens({ limit: 100 }),
        fetchScreenGroups({ limit: 100 }),
        fetchWidgets(),
      ]);
      setList(er.data.data || []);
      setScreens(sr.data.data || []);
      setGroups(gr.data.data || []);
      setWidgets(wr.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createEmergencyOverride({
        title,
        targetType,
        targetId: targetType === 'ALL' ? null : targetId,
        widgetKey,
        config,
        expiresAt: new Date(expiresAt).toISOString(),
      });
      toast.success(t('common.success'));
      setTitle('');
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    try {
      await deactivateEmergencyOverride(id);
      toast.success(t('common.success'));
      load();
    } catch {
      toast.error(t('common.error'));
    }
  };

  const selWidget = widgets.find(w => w.key === widgetKey);

  return (
    <AppLayout>
      <Head><title>{t('emergency.title')}</title></Head>
      <PermissionGate
        perm="emergency.manage"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6 space-y-6">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <AlertTriangle size={20} className="text-red-500" /> {t('emergency.title')}
          </h1>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleCreate} className="card rounded-2xl space-y-4">
              <h2 className="font-bold text-sm">{t('emergency.trigger')}</h2>
              <div>
                <label className="label text-xs">Title</label>
                <input className="input text-sm" value={title} onChange={e => setTitle(e.target.value)} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label text-xs">{t('emergency.target')}</label>
                  <select className="input text-sm" value={targetType} onChange={e => { setTargetType(e.target.value as any); setTargetId(''); }}>
                    <option value="ALL">ALL SCREENS</option>
                    <option value="GROUP">GROUP</option>
                    <option value="SCREEN">SCREEN</option>
                  </select>
                </div>
                <div>
                  <label className="label text-xs">{t('emergency.expires_at')}</label>
                  <input type="datetime-local" className="input text-sm" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} required />
                </div>
              </div>
              {targetType === 'GROUP' && (
                <select className="input text-sm" value={targetId} onChange={e => setTargetId(e.target.value)} required>
                  <option value="">— Select Group —</option>
                  {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              )}
              {targetType === 'SCREEN' && (
                <select className="input text-sm" value={targetId} onChange={e => setTargetId(e.target.value)} required>
                  <option value="">— Select Screen —</option>
                  {screens.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              )}
              <div>
                <label className="label text-xs">Widget</label>
                <select className="input text-sm" value={widgetKey} onChange={e => {
                  const k = e.target.value;
                  setWidgetKey(k);
                  const m = widgets.find(w => w.key === k);
                  if (m) setConfig({ ...(m.defaults || {}) });
                }}>
                  {widgets.map(w => <option key={w.key} value={w.key}>{w.label}</option>)}
                </select>
              </div>
              {selWidget && <WidgetConfigForm widget={selWidget} value={config} onChange={setConfig} />}
              <button type="submit" disabled={saving} className="btn-danger w-full">
                {saving ? t('common.saving') : t('emergency.trigger')}
              </button>
            </form>

            <div className="card rounded-2xl space-y-3">
              <h2 className="font-bold text-sm">History & Active Overrides</h2>
              {loading ? (
                <div className="flex justify-center py-10"><Loader2 size={24} className="animate-spin text-red-500" /></div>
              ) : error ? (
                <button onClick={load} className="btn-secondary text-xs flex items-center gap-1"><RefreshCw size={12} /> {t('common.retry')}</button>
              ) : list.length === 0 ? (
                <p className="text-xs text-gray-500">{t('common.empty')}</p>
              ) : (
                <div className="space-y-2 max-h-[500px] overflow-y-auto">
                  {list.map(o => {
                    const active = o.isActive && new Date(o.expiresAt) > new Date();
                    return (
                      <div key={o.id} className="p-3 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold">{o.title}</div>
                          <div className="text-gray-500">{o.targetType} · {o.widgetKey} · exp {new Date(o.expiresAt).toLocaleString('id-ID')}</div>
                        </div>
                        {active ? (
                          <button onClick={() => handleDeactivate(o.id)} className="btn-danger text-xs py-1 px-2.5 flex items-center gap-1">
                            <PowerOff size={12} /> {t('emergency.deactivate')}
                          </button>
                        ) : (
                          <span className="text-gray-400">Inactive</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </PermissionGate>
    </AppLayout>
  );
}
