import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import { Settings, Loader2, AlertCircle, Save, RefreshCw, Palette, Globe, Activity, Mail, Cpu } from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import { useBranding } from '../../components/BrandingProvider';
import { fetchSettings, setSetting } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

interface Setting {
  id: string;
  key: string;
  value: string;
  type: string;
  description?: string;
  isPublic: boolean;
}

const CATEGORIES = [
  { id: 'branding',     label: 'White-Label & Branding', prefix: ['branding.'], icon: Palette },
  { id: 'localization', label: 'Language, Timezone & Date', prefix: ['localization.'], icon: Globe },
  { id: 'monitoring',   label: 'Thresholds & Player', prefix: ['monitoring.', 'player.', 'device.', 'signage.'], icon: Activity },
  { id: 'smtp',         label: 'SMTP & Email', prefix: ['smtp.'], icon: Mail },
  { id: 'system',       label: 'Workflow, Media & Widgets', prefix: ['content.', 'media.', 'widget.'], icon: Cpu },
];

export default function SettingsPage() {
  const { t } = useI18n();
  const { reloadBranding } = useBranding();
  const [settings, setSettings] = useState<Setting[]>([]);
  const [values,   setValues]   = useState<Record<string, string>>({});
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [saving,   setSaving]   = useState<string | null>(null);
  const [cat,      setCat]      = useState('branding');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await fetchSettings();
      const list = r.data || [];
      setSettings(list);
      const init: Record<string, string> = {};
      list.forEach((s: Setting) => { init[s.key] = s.value; });
      setValues(init);
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const save = async (s: Setting) => {
    setSaving(s.key);
    try {
      await setSetting(s.key, { value: values[s.key] ?? '', type: s.type, isPublic: s.isPublic });
      toast.success(t('common.success'));
      if (s.key.startsWith('branding.') || s.key.startsWith('localization.')) {
        await reloadBranding();
      }
    } catch {
      toast.error(t('common.error'));
    } finally {
      setSaving(null);
    }
  };

  const activeCat = CATEGORIES.find(c => c.id === cat) || CATEGORIES[0];
  const filtered = settings.filter(s => activeCat.prefix.some(p => s.key.startsWith(p)));

  return (
    <AppLayout>
      <Head><title>{t('settings.title')}</title></Head>
      <PermissionGate
        perm="setting.manage"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6 max-w-4xl space-y-6">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Settings size={20} className="text-cyan-500" /> {t('settings.title')}
          </h1>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(c => {
              const Icon = c.icon;
              return (
                <button
                  key={c.id}
                  onClick={() => setCat(c.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                    cat === c.id ? 'bg-cyan-600 text-white' : 'btn-secondary'
                  }`}
                >
                  <Icon size={13} /> {c.label}
                </button>
              );
            })}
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
          ) : filtered.length === 0 ? (
            <div className="card text-center py-20 text-gray-500">{t('common.empty')}</div>
          ) : (
            <div className="space-y-3">
              {filtered.map(s => {
                const isColor = s.key.toLowerCase().includes('color');
                const isSecret = s.key === 'smtp.pass' || s.key.includes('apiKey');
                return (
                  <div key={s.key} className="card rounded-2xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex-1 min-w-[200px]">
                        <div className="text-sm font-semibold text-gray-900 dark:text-white font-mono">{s.key}</div>
                        {s.description && <div className="text-xs text-gray-500 mt-0.5">{s.description}</div>}
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-500 px-2 py-0.5 rounded font-mono">{s.type}</span>
                          {s.isPublic && (
                            <span className="text-xs bg-blue-500/15 text-blue-500 px-2 py-0.5 rounded">{t('settings.public')}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {s.type === 'BOOLEAN' ? (
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              className="w-4 h-4 accent-red-500"
                              checked={values[s.key] === 'true'}
                              onChange={e => setValues(prev => ({ ...prev, [s.key]: e.target.checked ? 'true' : 'false' }))}
                            />
                            <span className="text-sm">{values[s.key] === 'true' ? t('common.active') : t('common.inactive')}</span>
                          </label>
                        ) : isColor ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={values[s.key] || '#dc2626'}
                              onChange={e => setValues(prev => ({ ...prev, [s.key]: e.target.value }))}
                              className="w-9 h-9 rounded border border-gray-300 dark:border-gray-700 cursor-pointer"
                            />
                            <input
                              className="input text-xs w-28 font-mono"
                              value={values[s.key] ?? ''}
                              onChange={e => setValues(prev => ({ ...prev, [s.key]: e.target.value }))}
                            />
                          </div>
                        ) : (
                          <input
                            type={s.type === 'NUMBER' ? 'number' : isSecret ? 'password' : 'text'}
                            className="input text-xs w-60 font-mono"
                            value={values[s.key] ?? ''}
                            onChange={e => setValues(prev => ({ ...prev, [s.key]: e.target.value }))}
                          />
                        )}
                        <button
                          onClick={() => save(s)}
                          disabled={saving === s.key}
                          className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
                        >
                          {saving === s.key ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                          {t('common.save')}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </PermissionGate>
    </AppLayout>
  );
}
