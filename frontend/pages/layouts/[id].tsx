import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Save, History, RotateCcw, Loader2, AlertCircle, RefreshCw,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import VisualLayoutEditor, { PercentageZone } from '../../components/VisualLayoutEditor';
import { useI18n } from '../../lib/i18n';
import {
  fetchLayout, updateLayout, fetchLayoutVersions, rollbackLayout,
  submitLayout, publishLayout, approveLayout, rejectLayout, fetchPlaylists,
} from '../../lib/api';
import { useAuth } from '../../components/AuthProvider';

export default function LayoutDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const { t } = useI18n();

  const [layout,   setLayout]   = useState<any | null>(null);
  const [name,     setName]     = useState('');
  const [zones,    setZones]    = useState<PercentageZone[]>([]);
  const [versions, setVersions] = useState<any[]>([]);
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [showVer,  setShowVer]  = useState(false);
  const { hasPermission } = useAuth();
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [saving,   setSaving]   = useState(false);

  const load = useCallback(async () => {
    if (!id || typeof id !== 'string') return;
    setLoading(true);
    setError('');
    try {
      const [lr, vr, pr] = await Promise.all([
        fetchLayout(id),
        fetchLayoutVersions(id),
        fetchPlaylists({ limit: 100 }).catch(() => ({ data: { data: [] } })),
      ]);
      setLayout(lr.data);
      setName(lr.data.name);
      setZones(lr.data.zones || []);
      setVersions(vr.data || []);
      setPlaylists(pr.data.data || []);
    } catch (err: any) {
      const msg = err.response?.data?.message || t('common.error');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    if (!layout) return;
    setSaving(true);
    try {
      await updateLayout(layout.id, { name, zones });
      toast.success(t('common.success'));
      await load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async (version: number) => {
    if (!layout) return;
    setSaving(true);
    try {
      await rollbackLayout(layout.id, version);
      toast.success(t('common.success'));
      setShowVer(false);
      await load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout>
      <Head><title>{layout?.name || t('layouts.title')}</title></Head>
      <PermissionGate
        perm="layout.edit"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={32} className="animate-spin text-red-500" />
            </div>
          ) : error || !layout ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-500">
              <AlertCircle size={28} className="text-red-400" />
              <p className="text-sm">{error || t('common.empty')}</p>
              <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
                <RefreshCw size={14} /> {t('common.retry')}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <Link href="/layouts" className="btn-secondary p-2">
                    <ArrowLeft size={16} />
                  </Link>
                  <input
                    className="input text-base font-bold w-64"
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                  <span className="text-xs text-gray-500 font-mono">
                    v{layout.currentVersion} · {layout.canvasWidth}×{layout.canvasHeight} ({layout.orientation})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button onClick={() => setShowVer(!showVer)} className="btn-secondary flex items-center gap-1.5 text-sm">
                    <History size={14} /> {t('layouts.versions')} ({versions.length})
                  </button>
                  <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-1.5 text-sm">
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    {t('common.save')}
                  </button>
                  {layout.status === 'DRAFT' && (
                    <button
                      onClick={async () => { await submitLayout(layout.id); toast.success(t('common.success')); load(); }}
                      className="btn-secondary text-sm"
                    >
                      {t('admin.submit_review')}
                    </button>
                  )}
                  {hasPermission('layout.publish') && layout.status !== 'PUBLISHED' && (
                    <button
                      onClick={async () => { await approveLayout(layout.id); toast.success(t('common.success')); load(); }}
                      className="btn-success text-sm"
                    >
                      {t('admin.approve_publish')}
                    </button>
                  )}
                  {hasPermission('layout.publish') && layout.status === 'PENDING_REVIEW' && (
                    <button
                      onClick={async () => { await rejectLayout(layout.id); toast.success(t('common.success')); load(); }}
                      className="btn-danger text-sm"
                    >
                      {t('admin.reject')}
                    </button>
                  )}
                </div>
              </div>

              {showVer && (
                <div className="card rounded-2xl mb-5 max-h-60 overflow-y-auto space-y-2">
                  {versions.map(v => (
                    <div key={v.id} className="flex items-center justify-between py-2 border-b border-gray-200 dark:border-gray-800 last:border-0 text-xs">
                      <div>
                        <span className="font-bold text-gray-900 dark:text-white">v{v.version}</span>
                        <span className="text-gray-500 ml-2">{v.note || '—'}</span>
                        <span className="text-gray-400 ml-2">{new Date(v.createdAt).toLocaleString('id-ID')}</span>
                      </div>
                      {v.version !== layout.currentVersion && (
                        <button
                          onClick={() => handleRollback(v.version)}
                          disabled={saving}
                          className="btn-secondary text-xs py-1 px-2.5 flex items-center gap-1"
                        >
                          <RotateCcw size={12} /> {t('layouts.rollback')}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <VisualLayoutEditor
                zones={zones}
                canvasWidth={layout.canvasWidth}
                canvasHeight={layout.canvasHeight}
                playlists={playlists}
                onChange={setZones}
              />
            </>
          )}
        </div>
      </PermissionGate>
    </AppLayout>
  );
}
