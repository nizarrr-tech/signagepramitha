import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Monitor, Users, Tv, Settings, Globe, Layout, FolderOpen, Puzzle, ListVideo, AlertTriangle, Megaphone,
  Activity, LayoutDashboard, Shield, ClipboardList, LogOut, Sun, Moon, MonitorSmartphone,
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { useBranding } from './BrandingProvider';
import { useI18n } from '../lib/i18n';
import { resolveMediaUrl } from '../lib/api';
import { getTheme, setTheme } from '../lib/theme';
import { useEffect, useState } from 'react';

interface MenuItem {
  href:       string;
  labelKey:   string;
  icon:       any;
  permission: string | null;
  external?:  boolean;
}

const MENU_ITEMS: MenuItem[] = [
  { href: '/',           labelKey: 'nav.dashboard',  icon: LayoutDashboard,   permission: null },
  { href: '/monitoring', labelKey: 'nav.monitoring', icon: Activity,          permission: 'screen.view' },
  { href: '/screens',    labelKey: 'nav.screens',    icon: MonitorSmartphone, permission: 'screen.view' },
  { href: '/layouts',   labelKey: 'nav.layouts',   icon: Layout,            permission: 'layout.view' },
  { href: '/playlists', labelKey: 'nav.playlists', icon: ListVideo,         permission: 'playlist.view' },
  { href: '/ads',       labelKey: 'nav.ads',       icon: Megaphone,         permission: 'ads.view' },
  { href: '/emergency', labelKey: 'nav.emergency', icon: AlertTriangle,     permission: 'emergency.manage' },
  { href: '/media',     labelKey: 'nav.media',     icon: FolderOpen,        permission: 'content.view' },
  { href: '/widgets',   labelKey: 'nav.widgets',   icon: Puzzle,            permission: 'content.view' },
  { href: '/admin',     labelKey: 'nav.admin_cms', icon: Monitor,           permission: 'content.view' },
  { href: '/operator',  labelKey: 'nav.operator',  icon: Tv,              permission: 'queue.call' },
  { href: '/users',     labelKey: 'nav.users',     icon: Users,           permission: 'user.manage' },
  { href: '/roles',     labelKey: 'nav.roles',     icon: Shield,          permission: 'user.manage' },
  { href: '/audit',     labelKey: 'nav.audit',     icon: ClipboardList,   permission: 'audit.view' },
  { href: '/settings',  labelKey: 'nav.settings',  icon: Settings,        permission: 'setting.manage' },
];

export default function Sidebar() {
  const router = useRouter();
  const { user, activeTenantId, logout, hasPermission } = useAuth();
  const { branding } = useBranding();
  const { t, locale, changeLocale } = useI18n();
  const [dark, setDark] = useState(true);

  useEffect(() => { setDark(getTheme() === 'dark'); }, []);

  const toggleTheme = () => {
    const next = dark ? 'light' : 'dark';
    setTheme(next);
    setDark(!dark);
  };

  const tenantParam = activeTenantId || user?.tenantId || '';
  const items: MenuItem[] = [
    ...MENU_ITEMS.filter(item => item.permission === null || hasPermission(item.permission)),
    ...(tenantParam
      ? [{ href: `/player?client=${encodeURIComponent(tenantParam)}`, labelKey: 'nav.player', icon: Tv, permission: null, external: true }]
      : []),
  ];

  return (
    <aside className="flex flex-col h-screen w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex-shrink-0">
      <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-2.5">
          {branding.logoUrl ? (
            <img src={resolveMediaUrl(branding.logoUrl)} alt={branding.appName} className="w-8 h-8 rounded-lg object-contain bg-black/10" />
          ) : (
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: branding.primaryColor }}>
              <Monitor size={16} className="text-white" />
            </div>
          )}
          <div>
            <div className="text-sm font-bold text-gray-900 dark:text-white leading-tight">{branding.appName || t('nav.brand_title')}</div>
            <div className="text-xs text-gray-500">{tenantParam || t('nav.brand_subtitle')}</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {items.map(item => {
          const Icon = item.icon;
          const active = !item.external && router.pathname.startsWith(item.href) && item.href !== '/';
          const isHome = item.href === '/' && router.pathname === '/';
          const isActive = active || isHome;

          const cls = `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
            isActive
              ? 'bg-red-600/15 text-red-600 dark:text-red-400 border border-red-600/30 dark:border-red-700/40'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800'
          }`;

          return item.external ? (
            <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" className={cls}>
              <Icon size={16} />
              {t(item.labelKey)}
            </a>
          ) : (
            <Link key={item.href} href={item.href} className={cls}>
              <Icon size={16} />
              {t(item.labelKey)}
            </Link>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-gray-200 dark:border-gray-800 space-y-3">
        {user && (
          <div className="px-2">
            <div className="text-xs font-semibold text-gray-900 dark:text-white truncate">{user.displayName || user.email}</div>
            <div className="text-xs text-gray-500 truncate">{user.roles[0] || '—'}</div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => changeLocale(locale === 'id' ? 'en' : 'id')}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 dark:hover:text-white px-2 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <Globe size={13} />
            {locale.toUpperCase()}
          </button>

          <button
            onClick={toggleTheme}
            className="text-gray-500 hover:text-gray-900 dark:hover:text-white p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            {dark ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <button
            onClick={logout}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-500 px-2 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <LogOut size={13} />
            {t('auth.logout')}
          </button>
        </div>
      </div>
    </aside>
  );
}
