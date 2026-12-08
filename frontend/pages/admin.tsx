import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Monitor, Image as ImageIcon, AlignLeft, Calendar,
  Send, Loader2, Layout, Settings, Eye, Upload, X,
  ChevronRight, Palette, ArrowUp, ArrowDown, Save,
  CheckCircle2, XCircle, Clock, AlertCircle, RefreshCw,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import PermissionGate from '../components/PermissionGate';
import { useAuth } from '../components/AuthProvider';
import MediaUpload from '../components/MediaUpload';
import ScheduleEditor from '../components/ScheduleEditor';
import LayoutEditor from '../components/LayoutEditor';
import {
  fetchSignageCmsConfig, updateSignageContent, publishSignageContent,
  submitForReview, approveContent, rejectContent,
  fetchImages, uploadFile, fetchSettings, resolveMediaUrl,
} from '../lib/api';
import {
  Media, ScheduleRow, SignageContent,
  LayoutConfig, DEFAULT_LAYOUT,
} from '../lib/types';
import { useI18n } from '../lib/i18n';

const TABS = [
  { id: 'content',  labelKey: 'admin.tab_content',  icon: Monitor   },
  { id: 'layout',   labelKey: 'admin.tab_layout',   icon: Layout    },
  { id: 'schedule', labelKey: 'admin.tab_schedule', icon: Calendar  },
  { id: 'media',    labelKey: 'admin.tab_media',    icon: ImageIcon },
  { id: 'settings', labelKey: 'admin.tab_settings', icon: Settings  },
] as const;

type TabId = typeof TABS[number]['id'];

export default function AdminPage() {
  const { t } = useI18n();
  return (
    <AppLayout>
      <PermissionGate
        perm="content.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <AdminContent />
      </PermissionGate>
    </AppLayout>
  );
}

function AdminContent() {
  const { activeTenantId, hasPermission } = useAuth();
  const { t } = useI18n();
  const tenantId = activeTenantId;

  const [loading,         setLoading]         = useState(true);
  const [loadError,       setLoadError]       = useState('');
  const [saving,          setSaving]          = useState(false);
  const [tab,             setTab]             = useState<TabId>('content');
  const [workflowEnabled, setWorkflowEnabled] = useState(false);
  const [contentStatus,   setContentStatus]   = useState<'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED'>('PUBLISHED');

  const [mainImages,    setMainImages]    = useState<string[]>([]);
  const [slideUrls,     setSlideUrls]     = useState<string[]>([]);
  const [backgroundUrl, setBackgroundUrl] = useState('');
  const [runningText,   setRunningText]   = useState('');
  const [scheduleTable, setScheduleTable] = useState<ScheduleRow[]>([]);
  const [layoutConfig,  setLayoutConfig]  = useState<LayoutConfig>(DEFAULT_LAYOUT);
  const [clinicName,    setClinicName]    = useState('');
  const [themeColor,    setThemeColor]    = useState('#dc2626');
  const [images,        setImages]        = useState<Media[]>([]);
  const [bgUploading,   setBgUploading]   = useState(false);

  const canEdit    = hasPermission('content.edit');
  const canPublish = hasPermission('content.publish');

  const refreshImages = useCallback(async () => {
    const imgs = await fetchImages({ limit: 100 });
    const list = Array.isArray(imgs.data) ? imgs.data : (imgs.data?.data || []);
    setImages(list);
  }, []);

  const loadAll = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setLoadError('');
    try {
      const [cfg, imgs, settingsRes] = await Promise.all([
        fetchSignageCmsConfig(tenantId),
        fetchImages({ limit: 100 }),
        fetchSettings().catch(() => ({ data: [] })),
      ]);
      const c: SignageContent & { status?: any } = cfg.data.content;
      setMainImages(c.videoUrls || []);
      setSlideUrls(c.slideUrls || []);
      setBackgroundUrl(c.backgroundUrl || '');
      setRunningText(c.runningText || '');
      setScheduleTable(c.scheduleTable || []);
      setLayoutConfig(c.layoutConfig || DEFAULT_LAYOUT);
      setClinicName(c.clinicName || tenantId);
      setThemeColor(c.themeColor || '#dc2626');
      setContentStatus(c.status || 'PUBLISHED');

      const imgList = Array.isArray(imgs.data) ? imgs.data : (imgs.data?.data || []);
      setImages(imgList);

      const wf = (settingsRes.data || []).find((s: any) => s.key === 'content.workflow.enabled');
      setWorkflowEnabled(wf?.value === 'true');
    } catch (err: any) {
      const msg = err.response?.data?.message || t('admin.load_error');
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [tenantId, t]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const buildPayload = () => ({
    videoUrls: mainImages,
    slideUrls,
    backgroundUrl,
    runningText,
    scheduleTable,
    layoutConfig,
    clinicName,
    themeColor,
  });

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await updateSignageContent(tenantId, buildPayload());
      setContentStatus('DRAFT');
      toast.success(t('common.success'));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReview = async () => {
    setSaving(true);
    try {
      await updateSignageContent(tenantId, buildPayload());
      await submitForReview(tenantId);
      setContentStatus('PENDING_REVIEW');
      toast.success(t('common.success'));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    try {
      if (canEdit) {
        await updateSignageContent(tenantId, buildPayload());
      }
      if (workflowEnabled && contentStatus !== 'PENDING_REVIEW') {
        await submitForReview(tenantId);
        await approveContent(tenantId);
      } else {
        await publishSignageContent(tenantId);
      }
      setContentStatus('PUBLISHED');
      toast.success(t('common.success'), { duration: 4000 });
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    setSaving(true);
    try {
      await approveContent(tenantId);
      setContentStatus('PUBLISHED');
      toast.success(t('common.success'));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleReject = async () => {
    setSaving(true);
    try {
      await rejectContent(tenantId);
      setContentStatus('DRAFT');
      toast.success(t('common.success'));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBgUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await uploadFile(fd);
      setBackgroundUrl(res.data.url);
      await refreshImages();
      toast.success(t('common.success'));
    } catch {
      toast.error(t('common.error'));
    } finally {
      setBgUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 size={40} className="animate-spin text-red-500" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-500 p-6">
        <AlertCircle size={32} className="text-red-400" />
        <p className="text-sm">{loadError}</p>
        <button onClick={loadAll} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw size={14} /> {t('common.retry')}
        </button>
      </div>
    );
  }

  const playerUrl = `/player?client=${encodeURIComponent(tenantId)}`;

  return (
    <div className="min-h-full flex flex-col">
      {/* Page Header */}
      <div className="border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/60 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-screen-2xl mx-auto px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: `${themeColor}33`, border: `1px solid ${themeColor}66` }}
              >
                <Monitor size={18} style={{ color: themeColor }} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-bold text-gray-900 dark:text-white text-base leading-tight">
                    {clinicName || tenantId}
                  </h1>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    contentStatus === 'PUBLISHED'
                      ? 'bg-green-500/15 text-green-600 dark:text-green-400'
                      : contentStatus === 'PENDING_REVIEW'
                        ? 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400'
                        : 'bg-gray-500/15 text-gray-500'
                  }`}>
                    {contentStatus === 'PUBLISHED'
                      ? t('admin.status_published')
                      : contentStatus === 'PENDING_REVIEW'
                        ? t('admin.status_pending')
                        : t('admin.status_draft')}
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  Tenant: <span className="font-mono text-red-500 dark:text-red-400">{tenantId}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={playerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white text-sm transition-colors"
              >
                <Eye size={15} /> {t('admin.preview')}
              </a>

              {canEdit && (
                <button
                  onClick={handleSaveDraft}
                  disabled={saving}
                  className="btn-secondary flex items-center gap-1.5 text-sm py-2"
                >
                  <Save size={14} /> {t('admin.save_draft')}
                </button>
              )}

              {canEdit && workflowEnabled && contentStatus !== 'PENDING_REVIEW' && (
                <button
                  onClick={handleSubmitReview}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-50"
                >
                  <Clock size={14} /> {t('admin.submit_review')}
                </button>
              )}

              {canPublish && workflowEnabled && contentStatus === 'PENDING_REVIEW' && (
                <>
                  <button
                    onClick={handleApprove}
                    disabled={saving}
                    className="btn-success flex items-center gap-1.5 text-sm py-2"
                  >
                    <CheckCircle2 size={14} /> {t('admin.approve_publish')}
                  </button>
                  <button
                    onClick={handleReject}
                    disabled={saving}
                    className="btn-danger flex items-center gap-1.5 text-sm py-2"
                  >
                    <XCircle size={14} /> {t('admin.reject')}
                  </button>
                </>
              )}

              {canPublish && (!workflowEnabled || contentStatus !== 'PENDING_REVIEW') && (
                <button
                  onClick={handlePublish}
                  disabled={saving}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white transition-all disabled:opacity-50"
                  style={{ background: `linear-gradient(135deg, ${themeColor}, ${themeColor}cc)` }}
                >
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  {saving ? t('admin.publishing') : t('admin.publish')}
                </button>
              )}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map(item => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'text-gray-900 dark:text-white border-red-500'
                      : 'text-gray-500 border-transparent hover:text-gray-800 dark:hover:text-gray-300'
                  }`}
                >
                  <Icon size={14} /> {t(item.labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-w-screen-2xl mx-auto w-full px-6 py-6 flex-1">
        {tab === 'content' && (
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
            <div className="xl:col-span-3 space-y-5">
              {/* Background */}
              <div className="card rounded-2xl">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                  <ImageIcon size={16} className="text-yellow-400" /> {t('admin.background')}
                </h2>
                <div className="flex gap-4">
                  <label className="relative flex-shrink-0 w-48 h-28 rounded-xl overflow-hidden border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-gray-500 cursor-pointer transition-colors bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                    {backgroundUrl ? (
                      <>
                        <img src={resolveMediaUrl(backgroundUrl)} className="w-full h-full object-cover" alt="bg" />
                        <button
                          onClick={e => { e.preventDefault(); setBackgroundUrl(''); }}
                          className="absolute top-1.5 right-1.5 w-6 h-6 bg-red-600 rounded-full flex items-center justify-center text-white"
                        >
                          <X size={12} />
                        </button>
                      </>
                    ) : bgUploading ? (
                      <Loader2 size={22} className="animate-spin text-gray-400" />
                    ) : (
                      <div className="text-center">
                        <Upload size={20} className="text-gray-500 mx-auto mb-1" />
                        <span className="text-xs text-gray-500">Upload</span>
                      </div>
                    )}
                    <input type="file" accept="image/*" hidden onChange={handleBgUpload} />
                  </label>
                  <div className="flex-1">
                    <label className="text-xs text-gray-500 mb-1 block">URL</label>
                    <input
                      className="input text-sm"
                      value={backgroundUrl}
                      onChange={e => setBackgroundUrl(e.target.value)}
                      placeholder="/resources/bg.jpg"
                    />
                  </div>
                </div>
              </div>

              {/* Main Image Playlist */}
              <div className="card rounded-2xl">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                  <ImageIcon size={16} className="text-purple-400" /> {t('admin.main_playlist')}
                  <span className="ml-auto text-xs text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                    {mainImages.length}
                  </span>
                </h2>
                <MediaUpload
                  type="IMAGE"
                  items={images}
                  onRefresh={refreshImages}
                  onSelect={url => setMainImages(p => p.includes(url) ? p.filter(u => u !== url) : [...p, url])}
                  selectedUrls={mainImages}
                  label={t('admin.main_playlist')}
                />
                {mainImages.length > 0 && (
                  <div className="mt-4 space-y-1.5">
                    {mainImages.map((url, i) => (
                      <div key={url} className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 rounded-xl px-3 py-2">
                        <span className="text-gray-500 text-xs w-5 text-center">{i + 1}</span>
                        <img src={resolveMediaUrl(url)} className="w-10 h-7 object-cover rounded flex-shrink-0" alt="" />
                        <span className="text-gray-700 dark:text-gray-300 text-xs flex-1 truncate font-mono">{url.split('/').pop()}</span>
                        <div className="flex gap-1">
                          <button
                            onClick={() => {
                              if (i === 0) return;
                              const a = [...mainImages];
                              [a[i - 1], a[i]] = [a[i], a[i - 1]];
                              setMainImages(a);
                            }}
                            disabled={i === 0}
                            className="p-1 text-gray-500 hover:text-gray-900 dark:hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            onClick={() => {
                              if (i === mainImages.length - 1) return;
                              const a = [...mainImages];
                              [a[i], a[i + 1]] = [a[i + 1], a[i]];
                              setMainImages(a);
                            }}
                            disabled={i === mainImages.length - 1}
                            className="p-1 text-gray-500 hover:text-gray-900 dark:hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button onClick={() => setMainImages(p => p.filter(u => u !== url))} className="p-1 text-red-500 hover:text-red-400">
                            <X size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Slides */}
              <div className="card rounded-2xl">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                  <ImageIcon size={16} className="text-green-400" /> {t('admin.bottom_slides')}
                  <span className="ml-auto text-xs text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                    {slideUrls.length}
                  </span>
                </h2>
                <MediaUpload
                  type="IMAGE"
                  items={images}
                  onRefresh={refreshImages}
                  onSelect={url => setSlideUrls(p => p.includes(url) ? p.filter(u => u !== url) : [...p, url])}
                  selectedUrls={slideUrls}
                  label={t('admin.bottom_slides')}
                />
                {slideUrls.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {slideUrls.map(url => (
                      <div key={url} className="relative w-16 h-16 rounded-lg overflow-hidden border border-gray-600 group">
                        <img src={resolveMediaUrl(url)} className="w-full h-full object-cover" alt="" />
                        <button
                          onClick={() => setSlideUrls(p => p.filter(u => u !== url))}
                          className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                        >
                          <X size={14} className="text-red-400" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Running Text */}
              <div className="card rounded-2xl">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                  <AlignLeft size={16} className="text-cyan-400" /> {t('admin.running_text')}
                </h2>
                <textarea
                  className="input min-h-[72px] resize-none text-sm"
                  value={runningText}
                  onChange={e => setRunningText(e.target.value)}
                />
              </div>
            </div>

            {/* Right sidebar */}
            <div className="xl:col-span-2 space-y-5">
              <div className="card rounded-2xl">
                <div className="space-y-2.5">
                  {[
                    { label: t('admin.main_playlist'), val: mainImages.length,    color: 'text-purple-400' },
                    { label: t('admin.bottom_slides'), val: slideUrls.length,     color: 'text-green-400' },
                    { label: t('admin.tab_schedule'),  val: scheduleTable.length, color: 'text-orange-400' },
                    { label: t('admin.background'),    val: backgroundUrl ? '✓' : '—', color: 'text-yellow-400' },
                  ].map(item => (
                    <div key={item.label} className="flex items-center justify-between py-2 border-b border-gray-200 dark:border-gray-800 last:border-0">
                      <span className="text-gray-500 text-sm">{item.label}</span>
                      <span className={`font-bold text-sm ${item.color}`}>{item.val}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card rounded-2xl">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-3">{t('nav.player')}</h2>
                <a
                  href={playerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block p-3 bg-gray-100 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-gray-500 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-blue-500 dark:text-blue-400">{playerUrl}</span>
                    <ChevronRight size={14} className="text-gray-500" />
                  </div>
                </a>
                <p className="text-xs text-gray-500 mt-2">{t('dashboard.player_hint')}</p>
              </div>
            </div>
          </div>
        )}

        {tab === 'layout' && (
          <div className="card rounded-2xl">
            <LayoutEditor layout={layoutConfig} onChange={setLayoutConfig} />
          </div>
        )}

        {tab === 'schedule' && (
          <div className="card rounded-2xl">
            <ScheduleEditor rows={scheduleTable} onChange={setScheduleTable} />
          </div>
        )}

        {tab === 'media' && (
          <div className="max-w-2xl card rounded-2xl">
            <MediaUpload type="IMAGE" items={images} onRefresh={refreshImages} label={t('admin.tab_media')} />
          </div>
        )}

        {tab === 'settings' && (
          <div className="max-w-xl card rounded-2xl space-y-4">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Palette size={16} className="text-pink-400" /> {t('admin.tab_settings')}
            </h2>
            <div>
              <label className="label text-xs uppercase tracking-wide">{t('admin.clinic_name')}</label>
              <input className="input" value={clinicName} onChange={e => setClinicName(e.target.value)} />
            </div>
            <div>
              <label className="label text-xs uppercase tracking-wide">{t('admin.theme_color')}</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={themeColor}
                  onChange={e => setThemeColor(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-gray-300 dark:border-gray-700 cursor-pointer bg-transparent"
                />
                <input className="input flex-1 font-mono text-sm" value={themeColor} onChange={e => setThemeColor(e.target.value)} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
