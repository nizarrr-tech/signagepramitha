import { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import {
  FolderOpen, Upload, Trash2, Film, Image as ImageIcon, FileText,
  Loader2, AlertCircle, RefreshCw, Info, Tag, ChevronLeft, ChevronRight,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import { useAuth } from '../../components/AuthProvider';
import { useI18n } from '../../lib/i18n';
import api, {
  fetchMediaList, fetchMediaFolders, fetchMediaUsage,
  updateMedia, deleteMedia, resolveMediaUrl,
} from '../../lib/api';

export default function MediaLibraryPage() {
  const { t } = useI18n();
  const { hasPermission } = useAuth();
  const canUpload = hasPermission('media.upload');
  const canDelete = hasPermission('media.delete');

  const [items,     setItems]     = useState<any[]>([]);
  const [folders,   setFolders]   = useState<string[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [page,      setPage]      = useState(1);
  const [total,     setTotal]     = useState(0);
  const [typeFilter, setTypeFilter] = useState('');
  const [folderFilter, setFolderFilter] = useState('');
  const [search,    setSearch]    = useState('');
  const [uploadFolder, setUploadFolder] = useState('root');
  const [uploadTags,   setUploadTags]   = useState('');
  const [progress,  setProgress]  = useState<number | null>(null);
  const [dragOver,  setDragOver]  = useState(false);
  const [usageModal, setUsageModal] = useState<any | null>(null);
  const [editItem,   setEditItem]   = useState<any | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const LIMIT = 18;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mr, fr] = await Promise.all([
        fetchMediaList({
          page,
          limit: LIMIT,
          type: typeFilter || undefined,
          folder: folderFilter || undefined,
          search: search || undefined,
        }),
        fetchMediaFolders(),
      ]);
      setItems(mr.data.data || []);
      setTotal(mr.data.total || 0);
      setFolders(fr.data || []);
    } catch (err: any) {
      const msg = err.response?.data?.message || t('common.error');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, folderFilter, search, t]);

  useEffect(() => { load(); }, [load]);

  const uploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;
    setProgress(0);
    try {
      for (let i = 0; i < files.length; i++) {
        const fd = new FormData();
        fd.append('file', files[i]);
        fd.append('folder', uploadFolder.trim() || 'root');
        if (uploadTags.trim()) fd.append('tags', uploadTags);
        await api.post('/api/media/upload', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: ev => {
            const pct = ev.total ? Math.round((ev.loaded * 100) / ev.total) : 50;
            setProgress(Math.round(((i + pct / 100) / files.length) * 100));
          },
        });
      }
      toast.success(t('common.success'));
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUsage = async (item: any) => {
    try {
      const r = await fetchMediaUsage(item.id);
      setUsageModal({ item, usage: r.data });
    } catch {
      toast.error(t('common.error'));
    }
  };

  const handleDelete = async (item: any) => {
    if (!confirm(`${t('common.confirm_delete')} (${item.originalName || item.filename})`)) return;
    try {
      await deleteMedia(item.id);
      toast.success(t('common.success'));
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <AppLayout>
      <Head><title>{t('media.title')}</title></Head>
      <PermissionGate
        perm="content.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <FolderOpen size={20} className="text-amber-500" /> {t('media.title')}
            </h1>
            <div className="flex flex-wrap gap-2">
              <input
                className="input text-sm w-44"
                placeholder={t('common.search')}
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
              <select
                className="input text-sm w-36"
                value={folderFilter}
                onChange={e => { setFolderFilter(e.target.value); setPage(1); }}
              >
                <option value="">{t('media.folder')}: All</option>
                {folders.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
              <select
                className="input text-sm w-32"
                value={typeFilter}
                onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
              >
                <option value="">Type: All</option>
                <option value="IMAGE">IMAGE</option>
                <option value="VIDEO">VIDEO</option>
                <option value="PDF">PDF</option>
              </select>
            </div>
          </div>

          {/* Drag & Drop Uploader */}
          {canUpload && (
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files);
              }}
              className={`card rounded-2xl border-2 border-dashed transition-colors ${
                dragOver ? 'border-blue-500 bg-blue-500/10' : 'border-gray-300 dark:border-gray-700'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Upload size={22} className="text-blue-500" />
                  <div>
                    <div className="text-sm font-semibold text-gray-900 dark:text-white">{t('media.drop_hint')}</div>
                    <div className="text-xs text-gray-500">PNG, JPG, WebP, GIF, MP4, WebM, PDF</div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className="input text-xs w-32"
                    placeholder={t('media.folder')}
                    value={uploadFolder}
                    onChange={e => setUploadFolder(e.target.value)}
                  />
                  <input
                    className="input text-xs w-40"
                    placeholder={t('screens.tags')}
                    value={uploadTags}
                    onChange={e => setUploadTags(e.target.value)}
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={progress !== null}
                    className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
                  >
                    {progress !== null ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    {t('media.upload')}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    hidden
                    accept="image/*,video/mp4,video/webm,video/quicktime,application/pdf"
                    onChange={e => e.target.files && uploadFiles(e.target.files)}
                  />
                </div>
              </div>
              {progress !== null && (
                <div className="mt-3 w-full bg-gray-200 dark:bg-gray-800 rounded-full h-2 overflow-hidden">
                  <div className="bg-blue-500 h-2 transition-all" style={{ width: `${progress}%` }} />
                </div>
              )}
            </div>
          )}

          {/* Grid */}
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
          ) : items.length === 0 ? (
            <div className="card text-center py-20 text-gray-500">{t('common.empty')}</div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {items.map(item => (
                  <div key={item.id} className="card p-3 rounded-2xl flex flex-col justify-between gap-2">
                    <div className="aspect-video bg-gray-950 rounded-xl overflow-hidden flex items-center justify-center">
                      {item.type === 'IMAGE' ? (
                        <img src={resolveMediaUrl(item.url)} alt={item.originalName || item.filename} className="w-full h-full object-cover" />
                      ) : item.type === 'VIDEO' ? (
                        <Film size={28} className="text-purple-400" />
                      ) : (
                        <FileText size={28} className="text-red-400" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-gray-900 dark:text-white truncate" title={item.originalName || item.filename}>
                        {item.originalName || item.filename}
                      </div>
                      <div className="text-[10px] text-gray-500 flex items-center justify-between mt-0.5">
                        <span>{item.type} · {(item.sizeBytes / 1024).toFixed(0)} KB</span>
                        <span>{item.folder}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-gray-200 dark:border-gray-800">
                      <button onClick={() => handleUsage(item)} className="p-1 text-gray-500 hover:text-blue-500" title={t('media.usage')}>
                        <Info size={13} />
                      </button>
                      {canUpload && (
                        <button onClick={() => setEditItem(item)} className="p-1 text-gray-500 hover:text-amber-500" title={t('common.edit')}>
                          <Tag size={13} />
                        </button>
                      )}
                      {canDelete && (
                        <button onClick={() => handleDelete(item)} className="p-1 text-gray-500 hover:text-red-500" title={t('common.delete')}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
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
          )}
        </div>

        {usageModal && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div className="card rounded-2xl p-6 w-full max-w-md space-y-3">
              <h3 className="font-bold text-gray-900 dark:text-white">{t('media.usage')}</h3>
              <p className="text-xs text-gray-500 truncate">{usageModal.item.originalName || usageModal.item.filename}</p>
              <p className="text-sm">Total references: <strong>{usageModal.usage.totalReferences}</strong></p>
              <div className="text-xs text-gray-500 space-y-1 max-h-40 overflow-y-auto">
                {(usageModal.usage.layouts || []).map((l: any) => (
                  <div key={l.id}>Layout: {l.name}</div>
                ))}
                {(usageModal.usage.signageContents || []).map((c: any) => (
                  <div key={c.id}>SignageContent: {c.clinicName}</div>
                ))}
              </div>
              <button onClick={() => setUsageModal(null)} className="btn-secondary w-full">{t('common.back')}</button>
            </div>
          </div>
        )}

        {editItem && (
          <EditMediaModal item={editItem} onClose={() => setEditItem(null)} onSaved={load} t={t} />
        )}
      </PermissionGate>
    </AppLayout>
  );
}

function EditMediaModal({ item, onClose, onSaved, t }: any) {
  const [folder, setFolder] = useState(item.folder || 'root');
  const [tags, setTags] = useState((item.tags || []).join(', '));
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateMedia(item.id, {
        folder,
        tags: tags.split(',').map((s: string) => s.trim()).filter(Boolean),
      });
      toast.success(t('common.success'));
      onSaved();
      onClose();
    } catch {
      toast.error(t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card rounded-2xl p-6 w-full max-w-sm">
        <h3 className="font-bold text-gray-900 dark:text-white mb-4">{t('common.edit')}</h3>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label text-xs">{t('media.folder')}</label>
            <input className="input text-sm" value={folder} onChange={e => setFolder(e.target.value)} />
          </div>
          <div>
            <label className="label text-xs">{t('screens.tags')}</label>
            <input className="input text-sm" value={tags} onChange={e => setTags(e.target.value)} />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">{t('common.save')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
