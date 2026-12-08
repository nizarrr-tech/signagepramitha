import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import toast from 'react-hot-toast';
import {
  Layout, Plus, Copy, Trash2, Edit2, Loader2, AlertCircle, RefreshCw,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import { useAuth } from '../../components/AuthProvider';
import { useI18n } from '../../lib/i18n';
import { fetchLayouts, createLayout, cloneLayout, deleteLayout } from '../../lib/api';

export default function LayoutsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('layout.create');
  const canDelete = hasPermission('layout.delete');

  const [layouts,  setLayouts]  = useState<any[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [filter,   setFilter]   = useState<'all' | 'custom' | 'templates'>('all');
  const [showNew,  setShowNew]  = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: any = { limit: 100 };
      if (filter === 'templates') params.isTemplate = 'true';
      if (filter === 'custom')    params.isTemplate = 'false';
      const r = await fetchLayouts(params);
      setLayouts(r.data.data || []);
    } catch (err: any) {
      const msg = err.response?.data?.message || t('common.error');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [filter, t]);

  useEffect(() => { load(); }, [load]);

  const handleClone = async (l: any) => {
    try {
      const r = await cloneLayout(l.id, `${l.name} (Copy)`);
      toast.success(t('common.success'));
      router.push(`/layouts/${r.data.id}`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  const handleDelete = async (l: any) => {
    if (!confirm(t('common.confirm_delete'))) return;
    try {
      await deleteLayout(l.id);
      toast.success(t('common.success'));
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  return (
    <AppLayout>
      <Head><title>{t('layouts.title')}</title></Head>
      <PermissionGate
        perm="layout.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Layout size={20} className="text-indigo-500" /> {t('layouts.title')}
            </h1>
            {canCreate && (
              <button onClick={() => setShowNew(true)} className="btn-primary flex items-center gap-2 text-sm">
                <Plus size={15} /> {t('layouts.new_layout')}
              </button>
            )}
          </div>

          <div className="flex gap-2 mb-5">
            {(['all', 'custom', 'templates'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  filter === f ? 'bg-indigo-600 text-white' : 'btn-secondary'
                }`}
              >
                {f === 'all' ? 'All' : f === 'templates' ? t('layouts.templates') : t('layouts.custom')}
              </button>
            ))}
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
          ) : layouts.length === 0 ? (
            <div className="card text-center py-20 text-gray-500">{t('common.empty')}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {layouts.map(l => (
                <div key={l.id} className="card rounded-2xl flex flex-col gap-3">
                  {/* Mini percentage preview */}
                  <div className="relative w-full aspect-video bg-gray-950 rounded-xl overflow-hidden border border-gray-800">
                    {(l.zones || []).map((z: any) => (
                      <div
                        key={z.id}
                        style={{
                          position: 'absolute',
                          left: `${z.x}%`,
                          top: `${z.y}%`,
                          width: `${z.width}%`,
                          height: `${z.height}%`,
                          zIndex: z.zIndex || 1,
                          background: z.background || '#1f2937',
                          border: '1px solid rgba(255,255,255,0.2)',
                          opacity: z.opacity ?? 1,
                        }}
                        className="flex items-center justify-center text-[10px] text-white/70 truncate px-1"
                      >
                        {z.name}
                      </div>
                    ))}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-gray-900 dark:text-white truncate">{l.name}</h3>
                      {l.isTemplate && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-400">
                          {t('layouts.templates')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {l.canvasWidth}×{l.canvasHeight} ({l.orientation}) · v{l.currentVersion} · {(l.zones || []).length} zones
                    </p>
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-gray-200 dark:border-gray-800">
                    {l.tenantId !== null && (
                      <Link href={`/layouts/${l.id}`} className="btn-primary text-xs py-1.5 flex-1 flex items-center justify-center gap-1">
                        <Edit2 size={12} /> {t('common.edit')}
                      </Link>
                    )}
                    {canCreate && (
                      <button onClick={() => handleClone(l)} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
                        <Copy size={12} /> {t('layouts.clone')}
                      </button>
                    )}
                    {canDelete && l.tenantId !== null && (
                      <button onClick={() => handleDelete(l)} className="btn-danger text-xs py-1.5 px-2.5">
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {showNew && <NewLayoutModal onClose={() => setShowNew(false)} onCreated={(id: string) => router.push(`/layouts/${id}`)} t={t} />}
      </PermissionGate>
    </AppLayout>
  );
}

function NewLayoutModal({ onClose, onCreated, t }: any) {
  const [name, setName] = useState('');
  const [orientation, setOrient] = useState<'LANDSCAPE' | 'PORTRAIT'>('LANDSCAPE');
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [saving, setSaving] = useState(false);

  const handleOrientChange = (o: 'LANDSCAPE' | 'PORTRAIT') => {
    setOrient(o);
    if (o === 'PORTRAIT') { setWidth(1080); setHeight(1920); }
    else { setWidth(1920); setHeight(1080); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await createLayout({
        name,
        canvasWidth: Number(width),
        canvasHeight: Number(height),
        orientation,
        zones: [
          {
            id: `z-${Date.now()}`,
            name: 'Main Zone',
            x: 0,
            y: 0,
            width: 100,
            height: 100,
            zIndex: 1,
            background: '#000000',
            border: 'none',
            radius: 0,
            opacity: 1,
            fitMode: 'cover',
            widgetType: 'image',
          },
        ],
      });
      toast.success(t('common.success'));
      onCreated(r.data.id);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card rounded-2xl p-6 w-full max-w-sm shadow-2xl">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4">{t('layouts.new_layout')}</h2>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label">Name</label>
            <input className="input text-sm" value={name} onChange={e => setName(e.target.value)} required />
          </div>
          <div>
            <label className="label">{t('screens.orientation')}</label>
            <select className="input text-sm" value={orientation} onChange={e => handleOrientChange(e.target.value as any)}>
              <option value="LANDSCAPE">LANDSCAPE (16:9)</option>
              <option value="PORTRAIT">PORTRAIT (9:16)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Width</label>
              <input type="number" className="input text-sm" value={width} onChange={e => setWidth(Number(e.target.value))} />
            </div>
            <div>
              <label className="label">Height</label>
              <input type="number" className="input text-sm" value={height} onChange={e => setHeight(Number(e.target.value))} />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">{t('common.create')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
