import { Fragment, useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import {
  ClipboardList, ChevronLeft, ChevronRight, Loader2,
  AlertCircle, ChevronDown, RefreshCw,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import { fetchAuditLogs } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

interface AuditEntry {
  id: string;
  action: string;
  entityType?: string;
  entityId?: string;
  ipAddress?: string;
  createdAt: string;
  before?: string;
  after?: string;
  user?: { email: string; displayName: string };
}

function safeFormatJson(raw?: string): string {
  if (!raw) return '';
  try { return JSON.stringify(JSON.parse(raw), null, 2); }
  catch { return raw; }
}

export default function AuditPage() {
  const { t } = useI18n();
  const [logs,     setLogs]     = useState<AuditEntry[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [page,     setPage]     = useState(1);
  const [total,    setTotal]    = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [action,   setAction]   = useState('');
  const [from,     setFrom]     = useState('');
  const [to,       setTo]       = useState('');
  const LIMIT = 20;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await fetchAuditLogs({
        page,
        limit: LIMIT,
        action: action || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      setLogs(r.data.data || []);
      setTotal(r.data.total || 0);
    } catch (err: any) {
      const msg = err.response?.data?.message || t('common.error');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, action, from, to, t]);

  useEffect(() => { load(); }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <AppLayout>
      <Head><title>{t('audit.title')}</title></Head>
      <PermissionGate
        perm="audit.view"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <ClipboardList size={20} className="text-orange-500" /> {t('audit.title')}
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">{t('audit.entries_count', { total })}</p>
          </div>

          <div className="flex flex-wrap gap-3 mb-5">
            <input
              className="input text-sm w-52"
              placeholder={t('audit.filter_action')}
              value={action}
              onChange={e => { setAction(e.target.value); setPage(1); }}
            />
            <input
              type="date"
              className="input text-sm w-40"
              value={from}
              onChange={e => { setFrom(e.target.value); setPage(1); }}
            />
            <input
              type="date"
              className="input text-sm w-40"
              value={to}
              onChange={e => { setTo(e.target.value); setPage(1); }}
            />
            <button
              onClick={() => { setAction(''); setFrom(''); setTo(''); setPage(1); }}
              className="btn-secondary text-sm"
            >
              {t('common.reset')}
            </button>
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
          ) : logs.length === 0 ? (
            <div className="card text-center py-20 text-gray-500">{t('common.empty')}</div>
          ) : (
            <>
              <div className="card p-0 rounded-2xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-100 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">
                      <th className="text-left px-5 py-3">{t('audit.time')}</th>
                      <th className="text-left px-5 py-3">{t('audit.action')}</th>
                      <th className="text-left px-5 py-3">{t('audit.user')}</th>
                      <th className="text-left px-5 py-3">{t('audit.entity')}</th>
                      <th className="text-left px-5 py-3">{t('audit.ip')}</th>
                      <th className="px-5 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map(log => (
                      <Fragment key={log.id}>
                        <tr className="border-t border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/30">
                          <td className="px-5 py-3 text-xs text-gray-500 whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleString('id-ID')}
                          </td>
                          <td className="px-5 py-3">
                            <span className="font-mono text-xs bg-gray-100 dark:bg-gray-800 text-orange-500 dark:text-orange-400 px-2 py-1 rounded">
                              {log.action}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-gray-600 dark:text-gray-400 text-xs">{log.user?.email || '—'}</td>
                          <td className="px-5 py-3 text-gray-500 text-xs">
                            {log.entityType ? `${log.entityType}${log.entityId ? ` #${log.entityId.slice(0, 8)}` : ''}` : '—'}
                          </td>
                          <td className="px-5 py-3 text-gray-500 text-xs font-mono">{log.ipAddress || '—'}</td>
                          <td className="px-5 py-3">
                            {(log.before || log.after) && (
                              <button
                                onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                                className="text-gray-500 hover:text-gray-900 dark:hover:text-white"
                              >
                                <ChevronDown size={14} className={`transition-transform ${expanded === log.id ? 'rotate-180' : ''}`} />
                              </button>
                            )}
                          </td>
                        </tr>
                        {expanded === log.id && (log.before || log.after) && (
                          <tr className="border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/20">
                            <td colSpan={6} className="px-5 py-4">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {log.before && (
                                  <div>
                                    <div className="text-xs font-bold text-gray-500 mb-1">{t('audit.before')}</div>
                                    <pre className="text-xs text-red-500 dark:text-red-400 bg-gray-100 dark:bg-gray-900 rounded-lg p-3 overflow-auto max-h-40 font-mono">
                                      {safeFormatJson(log.before)}
                                    </pre>
                                  </div>
                                )}
                                {log.after && (
                                  <div>
                                    <div className="text-xs font-bold text-gray-500 mb-1">{t('audit.after')}</div>
                                    <pre className="text-xs text-green-600 dark:text-green-400 bg-gray-100 dark:bg-gray-900 rounded-lg p-3 overflow-auto max-h-40 font-mono">
                                      {safeFormatJson(log.after)}
                                    </pre>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <span className="text-xs text-gray-500">{t('common.total')}: {total}</span>
                  <div className="flex gap-2">
                    <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary p-2">
                      <ChevronLeft size={15} />
                    </button>
                    <span className="text-sm text-gray-500 self-center">{page}/{totalPages}</span>
                    <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="btn-secondary p-2">
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </PermissionGate>
    </AppLayout>
  );
}
