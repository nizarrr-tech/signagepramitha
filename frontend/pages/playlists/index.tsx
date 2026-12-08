import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import toast from 'react-hot-toast';
import {
  ListVideo, Plus, Edit2, Trash2, Loader2, AlertCircle, RefreshCw,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import { useAuth } from '../../components/AuthProvider';
import { useI18n } from '../../lib/i18n';
import { fetchPlaylists, createPlaylist, deletePlaylist } from '../../lib/api';

export default function PlaylistsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('playlist.edit');

  const [playlists, setPlaylists] = useState<any[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [showNew,   setShowNew]   = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await fetchPlaylists({ limit: 100 });
      setPlaylists(r.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (p: any) => {
    if (!confirm(t('common.confirm_delete'))) return;
    try {
      await deletePlaylist(p.id);
      toast.success(t('common.success'));
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  return (
    <AppLayout>
      <Head><title>{t('playlists.title')}</title></Head>
      <PermissionGate
        perm="playlist.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <ListVideo size={20} className="text-pink-500" /> {t('playlists.title')}
            </h1>
            {canEdit && (
              <button onClick={() => setShowNew(true)} className="btn-primary flex items-center gap-2 text-sm">
                <Plus size={15} /> {t('playlists.new_playlist')}
              </button>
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
          ) : playlists.length === 0 ? (
            <div className="card text-center py-20 text-gray-500">{t('common.empty')}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {playlists.map(p => (
                <div key={p.id} className="card rounded-2xl flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-gray-900 dark:text-white truncate">{p.name}</h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        p.status === 'PUBLISHED' ? 'bg-green-500/15 text-green-500' :
                        p.status === 'PENDING_REVIEW' ? 'bg-amber-500/15 text-amber-500' :
                        'bg-gray-500/15 text-gray-500'
                      }`}>
                        {p.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{p.description || '—'}</p>
                    <p className="text-xs text-gray-500 mt-2">
                      Items: <strong className="text-gray-900 dark:text-white">{(p.items || []).length}</strong> · {p.defaultTransition}
                    </p>
                  </div>
                  <div className="flex gap-2 pt-2 border-t border-gray-200 dark:border-gray-800">
                    <Link href={`/playlists/${p.id}`} className="btn-primary text-xs py-1.5 flex-1 flex items-center justify-center gap-1">
                      <Edit2 size={12} /> {t('common.edit')}
                    </Link>
                    {canEdit && (
                      <button onClick={() => handleDelete(p)} className="btn-danger text-xs py-1.5 px-2.5">
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {showNew && (
          <NewPlaylistModal
            onClose={() => setShowNew(false)}
            onCreated={(id: string) => router.push(`/playlists/${id}`)}
            t={t}
          />
        )}
      </PermissionGate>
    </AppLayout>
  );
}

function NewPlaylistModal({ onClose, onCreated, t }: any) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await createPlaylist({ name, description: desc, items: [] });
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
      <div className="card rounded-2xl p-6 w-full max-w-sm">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4">{t('playlists.new_playlist')}</h2>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label">Name</label>
            <input className="input text-sm" value={name} onChange={e => setName(e.target.value)} required />
          </div>
          <div>
            <label className="label">{t('roles.description')}</label>
            <input className="input text-sm" value={desc} onChange={e => setDesc(e.target.value)} />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">{t('common.create')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
