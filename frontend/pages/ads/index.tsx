import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import {
  Megaphone, Plus, Download, CheckCircle2, XCircle, Pause, Play,
  AlertTriangle, Loader2, AlertCircle, RefreshCw, ChevronLeft, ChevronRight,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import { useAuth } from '../../components/AuthProvider';
import { useI18n } from '../../lib/i18n';
import {
  fetchAdPlacements, createAdPlacement, checkAdConflicts,
  submitAdPlacement, approveAdPlacement, rejectAdPlacement, pauseAdPlacement, resumeAdPlacement,
  fetchAdvertisers, createAdvertiser, fetchAdCampaigns, createAdCampaign,
  fetchAdCreatives, createAdCreative, fetchAdBillingReport,
  exportAdPlacementsCsv, exportAdBillingCsv, fetchMediaList,
} from '../../lib/api';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdsPage() {
  const { t } = useI18n();
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('ads.edit');
  const canPublish = hasPermission('ads.publish');

  const [tab,         setTab]         = useState<'placements' | 'setup' | 'billing'>('placements');
  const [placements,  setPlacements]  = useState<any[]>([]);
  const [advertisers, setAdvertisers] = useState<any[]>([]);
  const [campaigns,   setCampaigns]   = useState<any[]>([]);
  const [creatives,   setCreatives]   = useState<any[]>([]);
  const [billing,     setBilling]     = useState<any[]>([]);
  const [media,       setMedia]       = useState<any[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');
  const [page,        setPage]        = useState(1);
  const [total,       setTotal]       = useState(0);
  const [search,      setSearch]      = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showNewPlace, setShowNewPlace] = useState(false);

  // Setup quick forms
  const [advName, setAdvName] = useState('');
  const [campAdvId, setCampAdvId] = useState('');
  const [campName, setCampName] = useState('');
  const [crCampId, setCrCampId] = useState('');
  const [crName, setCrName] = useState('');
  const [crUrl, setCrUrl] = useState('');

  const LIMIT = 15;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pr, ar, cr, crr, br, mr] = await Promise.all([
        fetchAdPlacements({ page, limit: LIMIT, search: search || undefined, status: statusFilter || undefined }),
        fetchAdvertisers({ limit: 100 }),
        fetchAdCampaigns({ limit: 100 }),
        fetchAdCreatives({ limit: 100 }),
        fetchAdBillingReport(),
        fetchMediaList({ limit: 100 }),
      ]);
      setPlacements(pr.data.data || []);
      setTotal(pr.data.total || 0);
      setAdvertisers(ar.data.data || []);
      setCampaigns(cr.data.data || []);
      setCreatives(crr.data.data || []);
      setBilling(br.data || []);
      setMedia(mr.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, t]);

  useEffect(() => { load(); }, [load]);

  const handleAction = async (fn: (id: string) => Promise<any>, id: string) => {
    try {
      await fn(id);
      toast.success(t('common.success'));
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  const handleExportPlacements = async () => {
    try {
      const r = await exportAdPlacementsCsv({ search: search || undefined, status: statusFilter || undefined });
      downloadBlob(r.data, 'ad-placements.csv');
    } catch { toast.error(t('common.error')); }
  };

  const handleExportBilling = async () => {
    try {
      const r = await exportAdBillingCsv();
      downloadBlob(r.data, 'ads-billing-report.csv');
    } catch { toast.error(t('common.error')); }
  };

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <AppLayout>
      <Head><title>{t('ads.title')}</title></Head>
      <PermissionGate
        perm="ads.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Megaphone size={20} className="text-yellow-500" /> {t('ads.title')}
            </h1>
            <div className="flex gap-2">
              {tab === 'placements' && (
                <button onClick={handleExportPlacements} className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
                  <Download size={14} /> {t('ads.export_csv')}
                </button>
              )}
              {tab === 'billing' && (
                <button onClick={handleExportBilling} className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
                  <Download size={14} /> {t('ads.export_csv')}
                </button>
              )}
              {canEdit && tab === 'placements' && (
                <button onClick={() => setShowNewPlace(true)} className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5">
                  <Plus size={14} /> {t('ads.new_placement')}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(['placements', 'setup', 'billing'] as const).map(k => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                    tab === k ? 'bg-yellow-600 text-white' : 'btn-secondary'
                  }`}
                >
                  {k === 'placements' ? t('ads.tab_placements') : k === 'setup' ? t('ads.tab_setup') : t('ads.tab_billing')}
                </button>
              ))}
            </div>
            {tab === 'placements' && (
              <div className="flex gap-2">
                <input className="input text-xs w-44" placeholder={t('common.search')} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
                <select className="input text-xs w-36" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
                  <option value="">Status: All</option>
                  {['draft', 'scheduled', 'active', 'paused', 'expired'].map(s => <option key={s} value={s}>{s}</option>)}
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
              <button onClick={load} className="btn-secondary text-xs flex items-center gap-1.5"><RefreshCw size={13} /> {t('common.retry')}</button>
            </div>
          ) : tab === 'placements' ? (
            placements.length === 0 ? (
              <div className="card text-center py-20 text-gray-500">{t('common.empty')}</div>
            ) : (
              <>
                <div className="card p-0 rounded-2xl overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-100 dark:bg-gray-800/50 text-gray-500 uppercase">
                        <th className="text-left px-4 py-3">Advertiser / Campaign</th>
                        <th className="text-left px-4 py-3">Creative</th>
                        <th className="text-left px-4 py-3">Target / Zone</th>
                        <th className="text-left px-4 py-3">Window</th>
                        <th className="text-left px-4 py-3">Rule / Pri</th>
                        <th className="text-left px-4 py-3">Status</th>
                        <th className="text-left px-4 py-3">Approval</th>
                        <th className="px-4 py-3">{t('common.actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {placements.map(p => (
                        <tr key={p.id} className="border-t border-gray-200 dark:border-gray-800">
                          <td className="px-4 py-3">
                            <div className="font-bold">{p.campaign?.advertiser?.name}</div>
                            <div className="text-gray-500">{p.campaign?.name}</div>
                          </td>
                          <td className="px-4 py-3">{p.creative?.name} ({p.durationSec}s)</td>
                          <td className="px-4 py-3 font-mono">{p.targetType}:{p.targetId || 'ALL'} / {p.zoneId || '*'}</td>
                          <td className="px-4 py-3 font-mono">{p.startDate}..{p.endDate}</td>
                          <td className="px-4 py-3 font-mono">{p.rotationRule} ({p.frequency}) · P{p.priority}</td>
                          <td className="px-4 py-3"><span className="px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-800">{p.status}</span></td>
                          <td className="px-4 py-3"><span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-500">{p.approvalStatus}</span></td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1">
                              {canEdit && p.approvalStatus === 'DRAFT' && (
                                <button onClick={() => handleAction(submitAdPlacement, p.id)} className="btn-secondary py-1 px-2 text-[11px]">Submit</button>
                              )}
                              {canPublish && p.approvalStatus !== 'PUBLISHED' && (
                                <button onClick={() => handleAction(approveAdPlacement, p.id)} className="p-1 text-green-500" title="Approve"><CheckCircle2 size={14} /></button>
                              )}
                              {canPublish && p.approvalStatus === 'PENDING_REVIEW' && (
                                <button onClick={() => handleAction(rejectAdPlacement, p.id)} className="p-1 text-red-500" title="Reject"><XCircle size={14} /></button>
                              )}
                              {canPublish && p.status === 'active' && (
                                <button onClick={() => handleAction(pauseAdPlacement, p.id)} className="p-1 text-amber-500" title="Pause"><Pause size={14} /></button>
                              )}
                              {canPublish && p.status === 'paused' && (
                                <button onClick={() => handleAction(resumeAdPlacement, p.id)} className="p-1 text-green-500" title="Resume"><Play size={14} /></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">{t('common.total')}: {total}</span>
                    <div className="flex gap-2">
                      <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary p-2"><ChevronLeft size={14} /></button>
                      <span className="text-xs self-center">{page}/{totalPages}</span>
                      <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="btn-secondary p-2"><ChevronRight size={14} /></button>
                    </div>
                  </div>
                )}
              </>
            )
          ) : tab === 'setup' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="card rounded-2xl space-y-3">
                <h3 className="font-bold text-sm">Advertisers ({advertisers.length})</h3>
                {canEdit && (
                  <div className="flex gap-2">
                    <input className="input text-xs" placeholder="Advertiser name" value={advName} onChange={e => setAdvName(e.target.value)} />
                    <button onClick={async () => { if (!advName) return; await createAdvertiser({ name: advName }); setAdvName(''); load(); }} className="btn-primary text-xs">Add</button>
                  </div>
                )}
                <div className="space-y-1 text-xs text-gray-500 max-h-64 overflow-y-auto">
                  {advertisers.map(a => <div key={a.id} className="p-2 rounded bg-gray-100 dark:bg-gray-800">{a.name}</div>)}
                </div>
              </div>

              <div className="card rounded-2xl space-y-3">
                <h3 className="font-bold text-sm">Campaigns ({campaigns.length})</h3>
                {canEdit && (
                  <div className="space-y-2">
                    <select className="input text-xs" value={campAdvId} onChange={e => setCampAdvId(e.target.value)}>
                      <option value="">— Advertiser —</option>
                      {advertisers.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                    <div className="flex gap-2">
                      <input className="input text-xs" placeholder="Campaign name" value={campName} onChange={e => setCampName(e.target.value)} />
                      <button onClick={async () => { if (!campAdvId || !campName) return; await createAdCampaign({ advertiserId: campAdvId, name: campName }); setCampName(''); load(); }} className="btn-primary text-xs">Add</button>
                    </div>
                  </div>
                )}
                <div className="space-y-1 text-xs text-gray-500 max-h-64 overflow-y-auto">
                  {campaigns.map(c => <div key={c.id} className="p-2 rounded bg-gray-100 dark:bg-gray-800">{c.name} · {c.advertiser?.name}</div>)}
                </div>
              </div>

              <div className="card rounded-2xl space-y-3">
                <h3 className="font-bold text-sm">Creatives ({creatives.length})</h3>
                {canEdit && (
                  <div className="space-y-2">
                    <select className="input text-xs" value={crCampId} onChange={e => setCrCampId(e.target.value)}>
                      <option value="">— Campaign —</option>
                      {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <input className="input text-xs" placeholder="Creative name" value={crName} onChange={e => setCrName(e.target.value)} />
                    <select className="input text-xs" value={crUrl} onChange={e => setCrUrl(e.target.value)}>
                      <option value="">— Media —</option>
                      {media.map(m => <option key={m.id} value={m.url}>{m.originalName || m.filename}</option>)}
                    </select>
                    <button onClick={async () => { if (!crCampId || !crName) return; await createAdCreative({ campaignId: crCampId, name: crName, widgetKey: 'image', config: { url: crUrl } }); setCrName(''); load(); }} className="btn-primary text-xs w-full">Add Creative</button>
                  </div>
                )}
                <div className="space-y-1 text-xs text-gray-500 max-h-64 overflow-y-auto">
                  {creatives.map(c => <div key={c.id} className="p-2 rounded bg-gray-100 dark:bg-gray-800">{c.name} ({c.widgetKey})</div>)}
                </div>
              </div>
            </div>
          ) : (
            <div className="card p-0 rounded-2xl overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-100 dark:bg-gray-800/50 text-gray-500 uppercase">
                    <th className="text-left px-4 py-3">Advertiser</th>
                    <th className="text-left px-4 py-3">Placements</th>
                    <th className="text-left px-4 py-3">Total Plays</th>
                    <th className="text-left px-4 py-3">Duration (s)</th>
                    <th className="text-left px-4 py-3">Total Billable (Cents)</th>
                  </tr>
                </thead>
                <tbody>
                  {billing.length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-12 text-gray-500">{t('common.empty')}</td></tr>
                  ) : billing.map(b => (
                    <tr key={b.advertiserId} className="border-t border-gray-200 dark:border-gray-800">
                      <td className="px-4 py-3 font-bold">{b.advertiserName}</td>
                      <td className="px-4 py-3">{b.placementsCount}</td>
                      <td className="px-4 py-3 font-mono">{b.plays}</td>
                      <td className="px-4 py-3 font-mono">{b.totalDurationSec}</td>
                      <td className="px-4 py-3 font-mono font-bold text-green-500">{b.totalBillableCents}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {showNewPlace && (
          <NewPlacementModal
            campaigns={campaigns}
            creatives={creatives}
            onClose={() => setShowNewPlace(false)}
            onCreated={load}
            t={t}
          />
        )}
      </PermissionGate>
    </AppLayout>
  );
}

function NewPlacementModal({ campaigns, creatives, onClose, onCreated, t }: any) {
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id || '');
  const [creativeId, setCreativeId] = useState(creatives[0]?.id || '');
  const [zoneId,     setZoneId]     = useState('');
  const [startDate,  setStartDate]  = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate,    setEndDate]    = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [slotStart,  setSlotStart]  = useState('08:00');
  const [slotEnd,    setSlotEnd]    = useState('10:00');
  const [priority,   setPriority]   = useState(10);
  const [conflicts,  setConflicts]  = useState<any[]>([]);
  const [saving,     setSaving]     = useState(false);

  const payload = {
    campaignId,
    creativeId,
    targetType: 'ALL',
    zoneId: zoneId || null,
    startDate,
    endDate,
    timeSlots: [{ start: slotStart, end: slotEnd }],
    priority: Number(priority),
  };

  const runConflictCheck = async () => {
    try {
      const r = await checkAdConflicts(payload);
      setConflicts(r.data || []);
    } catch {}
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await createAdPlacement(payload);
      if (r.data?.conflicts?.length) {
        toast(t('ads.conflict_warning'), { icon: '⚠️' });
      } else {
        toast.success(t('common.success'));
      }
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
      <div className="card rounded-2xl p-6 w-full max-w-md space-y-3">
        <h3 className="font-bold text-base">{t('ads.new_placement')}</h3>
        <form onSubmit={submit} className="space-y-3 text-xs">
          <select className="input text-xs" value={campaignId} onChange={e => setCampaignId(e.target.value)} required>
            <option value="">— Campaign —</option>
            {campaigns.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="input text-xs" value={creativeId} onChange={e => setCreativeId(e.target.value)} required>
            <option value="">— Creative —</option>
            {creatives.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input className="input text-xs" placeholder="Zone ID (optional)" value={zoneId} onChange={e => setZoneId(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <input type="date" className="input text-xs" value={startDate} onChange={e => setStartDate(e.target.value)} required />
            <input type="date" className="input text-xs" value={endDate} onChange={e => setEndDate(e.target.value)} required />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input type="time" className="input text-xs" value={slotStart} onChange={e => setSlotStart(e.target.value)} />
            <input type="time" className="input text-xs" value={slotEnd} onChange={e => setSlotEnd(e.target.value)} />
            <input type="number" className="input text-xs" value={priority} onChange={e => setPriority(Number(e.target.value))} placeholder="Priority" />
          </div>
          <button type="button" onClick={runConflictCheck} className="btn-secondary w-full py-1.5">Check Conflicts</button>
          {conflicts.length > 0 && (
            <div className="p-2 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400 flex items-start gap-1.5">
              <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
              <span>{t('ads.conflict_warning')} ({conflicts.length})</span>
            </div>
          )}
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">{t('common.create')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
