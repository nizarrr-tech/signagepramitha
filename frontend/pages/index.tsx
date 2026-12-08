import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import {
  Monitor, Users, Tv, ClipboardList, Settings, Shield, Layout, MonitorSmartphone,
  FolderOpen, Puzzle, ListVideo, AlertTriangle, Megaphone, Activity, CheckCircle2, XCircle, Loader2, ExternalLink, LayoutDashboard,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../components/AuthProvider';
import { useI18n } from '../lib/i18n';
import { getServerUrl } from '../lib/network';

export default function DashboardPage() {
  const { user, activeTenantId, hasPermission } = useAuth();
  const { t } = useI18n();
  const [serverStatus, setServerStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  useEffect(() => {
    const base = getServerUrl();
    fetch(`${base}/health`, { signal: AbortSignal.timeout(5000) })
      .then(r => setServerStatus(r.ok ? 'online' : 'offline'))
      .catch(() => setServerStatus('offline'));
  }, []);

  const cards = [
    { href: '/monitoring', label: t('nav.monitoring'), icon: Activity,          perm: 'screen.view',      color: 'text-teal-500',    bg: 'bg-teal-500/10 border-teal-500/30' },
    { href: '/screens',    label: t('nav.screens'),    icon: MonitorSmartphone, perm: 'screen.view',      color: 'text-emerald-500', bg: 'bg-emerald-500/10 border-emerald-500/30' },
    { href: '/layouts',   label: t('nav.layouts'),   icon: Layout,            perm: 'layout.view',      color: 'text-violet-500',  bg: 'bg-violet-500/10 border-violet-500/30' },
    { href: '/playlists', label: t('nav.playlists'), icon: ListVideo,         perm: 'playlist.view',    color: 'text-pink-500',    bg: 'bg-pink-500/10 border-pink-500/30' },
    { href: '/ads',       label: t('nav.ads'),       icon: Megaphone,         perm: 'ads.view',         color: 'text-yellow-500',  bg: 'bg-yellow-500/10 border-yellow-500/30' },
    { href: '/emergency', label: t('nav.emergency'), icon: AlertTriangle,     perm: 'emergency.manage', color: 'text-rose-500',    bg: 'bg-rose-500/10 border-rose-500/30' },
    { href: '/media',    label: t('nav.media'),     icon: FolderOpen,        perm: 'content.view',  color: 'text-amber-500',   bg: 'bg-amber-500/10 border-amber-500/30' },
    { href: '/widgets',  label: t('nav.widgets'),   icon: Puzzle,            perm: 'content.view',  color: 'text-cyan-500',    bg: 'bg-cyan-500/10 border-cyan-500/30' },
    { href: '/admin',    label: t('nav.admin_cms'), icon: Monitor,           perm: 'content.view',  color: 'text-red-500',     bg: 'bg-red-500/10 border-red-500/30' },
    { href: '/operator', label: t('nav.operator'),  icon: Tv,            perm: 'queue.call',     color: 'text-purple-500', bg: 'bg-purple-500/10 border-purple-500/30' },
    { href: '/users',    label: t('nav.users'),     icon: Users,         perm: 'user.manage',    color: 'text-blue-500',   bg: 'bg-blue-500/10 border-blue-500/30' },
    { href: '/roles',    label: t('nav.roles'),     icon: Shield,        perm: 'user.manage',    color: 'text-indigo-500', bg: 'bg-indigo-500/10 border-indigo-500/30' },
    { href: '/audit',    label: t('nav.audit'),     icon: ClipboardList, perm: 'audit.view',     color: 'text-orange-500', bg: 'bg-orange-500/10 border-orange-500/30' },
    { href: '/settings', label: t('nav.settings'),  icon: Settings,      perm: 'setting.manage', color: 'text-cyan-500',   bg: 'bg-cyan-500/10 border-cyan-500/30' },
  ].filter(c => hasPermission(c.perm));

  const playerHref = `/player?client=${encodeURIComponent(activeTenantId || user?.tenantId || '')}`;

  return (
    <AppLayout>
      <Head><title>{t('dashboard.title')} — {t('nav.brand_title')}</title></Head>
      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <LayoutDashboard size={20} className="text-red-500" /> {t('dashboard.title')}
            </h1>
            {user && (
              <p className="text-gray-500 text-sm mt-0.5">
                {t('dashboard.welcome')}{' '}
                <span className="text-gray-900 dark:text-white font-medium">{user.displayName || user.email}</span>
                {user.roles[0] && <span className="ml-1 text-gray-500">· {user.roles[0]}</span>}
              </p>
            )}
          </div>

          <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold ${
            serverStatus === 'online'  ? 'bg-green-500/10 border-green-500/30 text-green-500' :
            serverStatus === 'offline' ? 'bg-red-500/10 border-red-500/30 text-red-500' :
            'bg-gray-200 dark:bg-gray-800 border-gray-300 dark:border-gray-700 text-gray-500'
          }`}>
            {serverStatus === 'checking' ? <Loader2 size={14} className="animate-spin" /> :
             serverStatus === 'online'   ? <CheckCircle2 size={14} /> :
             <XCircle size={14} />}
            {serverStatus === 'checking' ? t('dashboard.server_checking') :
             serverStatus === 'online'   ? t('dashboard.server_online') : t('dashboard.server_offline')}
          </div>
        </div>

        {cards.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {cards.map(card => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className={`flex items-center gap-4 p-5 rounded-2xl border ${card.bg} hover:scale-[1.01] transition-all`}
                >
                  <div className={`w-10 h-10 rounded-xl bg-black/10 dark:bg-black/20 flex items-center justify-center ${card.color}`}>
                    <Icon size={20} />
                  </div>
                  <span className="font-semibold text-gray-900 dark:text-white">{card.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        <div className="card rounded-2xl">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            <Tv size={15} className="text-red-500" /> {t('nav.player')}
          </h2>
          <a
            href={playerHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm text-blue-500 hover:text-blue-400 font-mono"
          >
            {playerHref} <ExternalLink size={13} />
          </a>
          <p className="text-xs text-gray-500 mt-1.5">{t('dashboard.player_hint')}</p>
        </div>
      </div>
    </AppLayout>
  );
}
