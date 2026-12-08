import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import {
  Shield, Plus, Check, Loader2, ChevronDown, ChevronRight,
  AlertCircle, RefreshCw, Trash2,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import PermissionGate from '../../components/PermissionGate';
import { fetchRoles, createRole, deleteRole, setRolePerms, fetchPermissions } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

interface Permission { id: string; key: string; description: string; module: string; }
interface Role { id: string; name: string; description: string; isSystem: boolean; permissions: { permission: Permission }[]; }

export default function RolesPage() {
  const { t } = useI18n();
  const [roles,        setRoles]        = useState<Role[]>([]);
  const [permissions,  setPermissions]  = useState<Permission[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');
  const [saving,       setSaving]       = useState<string | null>(null);
  const [expanded,     setExpanded]     = useState<string | null>(null);
  const [showNew,      setShowNew]      = useState(false);
  const [pendingPerms, setPendingPerms] = useState<Record<string, Set<string>>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rr, pr] = await Promise.all([
        fetchRoles({ limit: 100 }),
        fetchPermissions(),
      ]);
      const roleData = (rr.data.data || []) as Role[];
      setRoles(roleData);
      setPermissions(pr.data || []);
      const init: Record<string, Set<string>> = {};
      roleData.forEach(r => {
        init[r.id] = new Set(r.permissions.map((p: any) => p.permission?.key || p.permissionId));
      });
      setPendingPerms(init);
    } catch (err: any) {
      const msg = err.response?.data?.message || t('common.error');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const togglePerm = (roleId: string, key: string) => {
    setPendingPerms(prev => {
      const set = new Set(prev[roleId] || []);
      set.has(key) ? set.delete(key) : set.add(key);
      return { ...prev, [roleId]: set };
    });
  };

  const savePerms = async (role: Role) => {
    if (role.isSystem) { toast.error(t('roles.cannot_modify_system')); return; }
    setSaving(role.id);
    try {
      await setRolePerms(role.id, Array.from(pendingPerms[role.id] || new Set()));
      toast.success(t('roles.update_success'));
      load();
    } catch {
      toast.error(t('common.error'));
    } finally {
      setSaving(null);
    }
  };

  const handleDeleteRole = async (role: Role) => {
    if (role.isSystem) return;
    if (!confirm(t('common.confirm_delete'))) return;
    try {
      await deleteRole(role.id);
      toast.success(t('roles.delete_success'));
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    }
  };

  const byModule = permissions.reduce((acc, p) => {
    if (!acc[p.module]) acc[p.module] = [];
    acc[p.module].push(p);
    return acc;
  }, {} as Record<string, Permission[]>);

  return (
    <AppLayout>
      <Head><title>{t('roles.title')}</title></Head>
      <PermissionGate
        perm="user.manage"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Shield size={20} className="text-purple-500" /> {t('roles.title')}
              </h1>
              <p className="text-gray-500 text-sm mt-0.5">{t('roles.matrix_title')}</p>
            </div>
            <button onClick={() => setShowNew(true)} className="btn-primary flex items-center gap-2 text-sm">
              <Plus size={15} /> {t('roles.new_role')}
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
          ) : roles.length === 0 ? (
            <div className="card text-center py-20 text-gray-500">{t('common.empty')}</div>
          ) : (
            <div className="space-y-3">
              {roles.map(role => {
                const isOpen = expanded === role.id;
                const pending = pendingPerms[role.id] || new Set<string>();
                const original = new Set<string>(role.permissions.map((p: any) => p.permission?.key || ''));
                const changed =
                  Array.from(pending).some(k => !original.has(k)) ||
                  Array.from(original).some(k => !pending.has(k));

                return (
                  <div key={role.id} className="card p-0 rounded-2xl overflow-hidden">
                    <div
                      className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/30"
                      onClick={() => setExpanded(isOpen ? null : role.id)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-purple-600/20 border border-purple-700/40 rounded-lg flex items-center justify-center">
                          <Shield size={15} className="text-purple-500" />
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                            {role.name}
                            {role.isSystem && (
                              <span className="text-xs bg-gray-200 dark:bg-gray-800 text-gray-500 px-2 py-0.5 rounded-full">
                                {t('roles.system_role')}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500">
                            {t('roles.active_perms_count', { count: pending.size })}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {!role.isSystem && changed && (
                          <button
                            onClick={e => { e.stopPropagation(); savePerms(role); }}
                            disabled={saving === role.id}
                            className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                          >
                            {saving === role.id ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                            {t('common.save')}
                          </button>
                        )}
                        {!role.isSystem && (
                          <button
                            onClick={e => { e.stopPropagation(); handleDeleteRole(role); }}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-red-500 hover:bg-red-500/10"
                            title={t('common.delete')}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                        {isOpen ? <ChevronDown size={16} className="text-gray-500" /> : <ChevronRight size={16} className="text-gray-500" />}
                      </div>
                    </div>

                    {isOpen && (
                      <div className="border-t border-gray-200 dark:border-gray-800 px-5 py-4">
                        {Object.entries(byModule).map(([mod, perms]) => (
                          <div key={mod} className="mb-4">
                            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">{mod}</div>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                              {perms.map(p => {
                                const checked = pending.has(p.key);
                                return (
                                  <label
                                    key={p.key}
                                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                                      role.isSystem
                                        ? 'opacity-50 cursor-not-allowed border-gray-200 dark:border-gray-800'
                                        : checked
                                          ? 'border-purple-500/60 bg-purple-500/10'
                                          : 'border-gray-200 dark:border-gray-800 hover:border-gray-400 dark:hover:border-gray-700'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      disabled={role.isSystem}
                                      onChange={() => !role.isSystem && togglePerm(role.id, p.key)}
                                      className="rounded accent-purple-500"
                                    />
                                    <div>
                                      <div className="text-xs font-semibold text-gray-900 dark:text-white">{p.key}</div>
                                      <div className="text-xs text-gray-500">{p.description}</div>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {showNew && <NewRoleModal onClose={() => setShowNew(false)} onCreated={load} t={t} />}
      </PermissionGate>
    </AppLayout>
  );
}

function NewRoleModal({ onClose, onCreated, t }: any) {
  const [name, setName]     = useState('');
  const [desc, setDesc]     = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createRole({ name, description: desc });
      toast.success(t('roles.create_success'));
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
      <div className="card rounded-2xl p-6 w-full max-w-sm shadow-2xl">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-5">{t('roles.new_role')}</h2>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">{t('roles.role_name')}</label>
            <input className="input text-sm" value={name} onChange={e => setName(e.target.value)} required />
          </div>
          <div>
            <label className="label">{t('roles.description')}</label>
            <input className="input text-sm" value={desc} onChange={e => setDesc(e.target.value)} />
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
