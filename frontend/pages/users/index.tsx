import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import {
  Users, Plus, PowerOff, Power, Key, Loader2, ChevronLeft,
  ChevronRight, AlertCircle, RefreshCw, Trash2,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import {
  fetchUsers, createUser, updateUser, assignUserRoles, resetUserPassword, fetchRoles,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';

interface User {
  id: string;
  email: string;
  displayName: string;
  isActive: boolean;
  roles: any[];
  createdAt: string;
}
interface Role { id: string; name: string; }

export default function UsersPage() {
  const { t } = useI18n();
  const [users,    setUsers]    = useState<User[]>([]);
  const [roles,    setRoles]    = useState<Role[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [page,     setPage]     = useState(1);
  const [total,    setTotal]    = useState(0);
  const [search,   setSearch]   = useState('');
  const [showForm, setShowForm] = useState(false);
  const LIMIT = 15;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ur, rr] = await Promise.all([
        fetchUsers({ page, limit: LIMIT, search: search || undefined }),
        fetchRoles({ limit: 100 }),
      ]);
      setUsers(ur.data.data || []);
      setTotal(ur.data.total || 0);
      setRoles(rr.data.data || []);
    } catch (err: any) {
      const msg = err.response?.data?.message || t('common.error');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, search, t]);

  useEffect(() => { load(); }, [load]);

  const handleToggle = async (u: User) => {
    try {
      await updateUser(u.id, { isActive: !u.isActive });
      toast.success(t('users.update_success'));
      load();
    } catch {
      toast.error(t('common.error'));
    }
  };

  const handleResetPw = async (u: User) => {
    if (!confirm(`${t('users.reset_password')}: ${u.email}?`)) return;
    try {
      const r = await resetUserPassword(u.id);
      toast.success(t('users.password_reset_success', { password: r.data.tempPassword }), { duration: 10000 });
    } catch {
      toast.error(t('common.error'));
    }
  };

  const handleAssignRole = async (userId: string, roleId: string) => {
    try {
      await assignUserRoles(userId, roleId ? [roleId] : []);
      toast.success(t('users.update_success'));
      load();
    } catch {
      toast.error(t('common.error'));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <AppLayout>
      <Head><title>{t('users.title')}</title></Head>
      <PermissionGate
        perm="user.manage"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Users size={20} className="text-blue-500" /> {t('users.title')}
              </h1>
              <p className="text-gray-500 text-sm mt-0.5">{t('users.registered_count', { total })}</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                className="input text-sm w-48"
                placeholder={t('common.search')}
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
              <button onClick={() => setShowForm(true)} className="btn-primary flex items-center gap-2 text-sm whitespace-nowrap">
                <Plus size={15} /> {t('users.new_user')}
              </button>
            </div>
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
          ) : users.length === 0 ? (
            <div className="card text-center py-20 text-gray-500">
              <p>{t('common.empty')}</p>
              <p className="text-xs mt-1">{t('common.no_data_hint')}</p>
            </div>
          ) : (
            <>
              <div className="card p-0 rounded-2xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-100 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">
                      <th className="text-left px-5 py-3">{t('users.display_name')}</th>
                      <th className="text-left px-5 py-3">{t('users.email')}</th>
                      <th className="text-left px-5 py-3">{t('users.role')}</th>
                      <th className="text-left px-5 py-3">{t('common.status')}</th>
                      <th className="px-5 py-3">{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id} className="border-t border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/30">
                        <td className="px-5 py-3 font-medium text-gray-900 dark:text-white">{u.displayName || '—'}</td>
                        <td className="px-5 py-3 text-gray-500 dark:text-gray-400 font-mono text-xs">{u.email}</td>
                        <td className="px-5 py-3">
                          <select
                            className="bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-900 dark:text-white"
                            value={u.roles[0]?.role?.id || u.roles[0]?.roleId || ''}
                            onChange={e => handleAssignRole(u.id, e.target.value)}
                          >
                            <option value="">—</option>
                            {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                          </select>
                        </td>
                        <td className="px-5 py-3">
                          <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                            u.isActive ? 'bg-green-500/15 text-green-600 dark:text-green-400' : 'bg-gray-500/15 text-gray-500'
                          }`}>
                            {u.isActive ? t('common.active') : t('common.inactive')}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => handleToggle(u)}
                              className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 hover:text-gray-900 dark:hover:text-white"
                              title={u.isActive ? t('users.deactivate') : t('users.activate')}
                            >
                              {u.isActive ? <PowerOff size={14} /> : <Power size={14} />}
                            </button>
                            <button
                              onClick={() => handleResetPw(u)}
                              className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 hover:text-yellow-500"
                              title={t('users.reset_password')}
                            >
                              <Key size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <span className="text-xs text-gray-500">{t('common.total')}: {total}</span>
                  <div className="flex gap-2">
                    <button
                      disabled={page === 1}
                      onClick={() => setPage(p => p - 1)}
                      className="btn-secondary p-2"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className="text-sm text-gray-500 self-center">{page} / {totalPages}</span>
                    <button
                      disabled={page === totalPages}
                      onClick={() => setPage(p => p + 1)}
                      className="btn-secondary p-2"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {showForm && <CreateUserModal roles={roles} onClose={() => setShowForm(false)} onCreated={load} t={t} />}
      </PermissionGate>
    </AppLayout>
  );
}

function CreateUserModal({ roles, onClose, onCreated, t }: any) {
  const [email,  setEmail]  = useState('');
  const [name,   setName]   = useState('');
  const [pw,     setPw]     = useState('');
  const [roleId, setRoleId] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createUser({ email, displayName: name, password: pw, roleIds: roleId ? [roleId] : [] });
      toast.success(t('users.create_success'));
      onCreated();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="card rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-5">{t('users.new_user')}</h2>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">{t('users.display_name')}</label>
            <input className="input text-sm" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('users.email')}</label>
            <input type="email" className="input text-sm" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="label">{t('users.password_label')}</label>
            <input type="password" className="input text-sm" value={pw} onChange={e => setPw(e.target.value)} minLength={6} required />
          </div>
          <div>
            <label className="label">{t('users.role')}</label>
            <select className="input text-sm" value={roleId} onChange={e => setRoleId(e.target.value)}>
              <option value="">—</option>
              {roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {saving && <Loader2 size={14} className="animate-spin" />}
              {t('common.create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
