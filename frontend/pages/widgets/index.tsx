import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import { Puzzle, Loader2, AlertCircle, RefreshCw, Play } from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import WidgetConfigForm from '../../components/WidgetConfigForm';
import WidgetRenderer from '../../components/WidgetRenderer';
import { useAuth } from '../../components/AuthProvider';
import { useI18n } from '../../lib/i18n';
import { fetchWidgets, validateWidgetConfig } from '../../lib/api';
import { WidgetMeta } from '../../widgets/types';

export default function WidgetsPage() {
  const { t } = useI18n();
  const { activeTenantId } = useAuth();

  const [widgets,  setWidgets]  = useState<WidgetMeta[]>([]);
  const [selected, setSelected] = useState<WidgetMeta | null>(null);
  const [config,   setConfig]   = useState<Record<string, any>>({});
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await fetchWidgets();
      const list = (r.data || []) as WidgetMeta[];
      setWidgets(list);
      if (list.length > 0 && !selected) {
        setSelected(list[0]);
        setConfig(list[0].defaults || {});
      }
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const handleSelect = (w: WidgetMeta) => {
    setSelected(w);
    setConfig({ ...(w.defaults || {}) });
  };

  const handleValidate = async () => {
    if (!selected) return;
    try {
      const r = await validateWidgetConfig(selected.key, config);
      if (r.data.valid) toast.success(t('common.success'));
      else toast.error((r.data.errors || []).join(', '));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  return (
    <AppLayout>
      <Head><title>{t('widgets.title')}</title></Head>
      <PermissionGate
        perm="content.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-6">
            <Puzzle size={20} className="text-cyan-500" /> {t('widgets.title')}
          </h1>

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
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Widget catalog */}
              <div className="lg:col-span-3 space-y-2">
                {widgets.map(w => (
                  <button
                    key={w.key}
                    onClick={() => handleSelect(w)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      selected?.key === w.key
                        ? 'border-cyan-500 bg-cyan-500/10'
                        : 'card hover:border-gray-400 dark:hover:border-gray-600'
                    }`}
                  >
                    <div className="text-sm font-bold text-gray-900 dark:text-white">{w.label}</div>
                    <div className="text-[11px] text-gray-500 font-mono">{w.key} · {w.category}</div>
                  </button>
                ))}
              </div>

              {/* Auto-generated config form */}
              {selected && (
                <div className="lg:col-span-4 card rounded-2xl space-y-4">
                  <div>
                    <h2 className="font-bold text-gray-900 dark:text-white">{selected.label}</h2>
                    <p className="text-xs text-gray-500 mt-0.5">{selected.description}</p>
                  </div>
                  <WidgetConfigForm widget={selected} value={config} onChange={setConfig} />
                  <button onClick={handleValidate} className="btn-primary w-full text-xs py-2 flex items-center justify-center gap-1.5">
                    <Play size={13} /> {t('widgets.validate')}
                  </button>
                </div>
              )}

              {/* Live preview */}
              {selected && (
                <div className="lg:col-span-5 card rounded-2xl space-y-3">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('admin.preview')}</h3>
                  <div className="w-full aspect-video bg-black rounded-xl overflow-hidden border border-gray-800">
                    <WidgetRenderer widgetKey={selected.key} config={config} tenantId={activeTenantId} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </PermissionGate>
    </AppLayout>
  );
}
