import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Monitor, Users, Tv, Settings, Globe, Layout, FolderOpen, Puzzle, ListVideo, AlertTriangle, Megaphone,
  Activity, LayoutDashboard, Shield, ClipboardList, LogOut, Sun, Moon, MonitorSmartphone, ChevronRight,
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
  gradient?:  string;
}

const MENU_ITEMS: MenuItem[] = [
  { href: '/',           labelKey: 'nav.dashboard',  icon: LayoutDashboard,   permission: null,                 gradient: 'from-violet-500 to-purple-600' },
  { href: '/monitoring', labelKey: 'nav.monitoring', icon: Activity,          permission: 'screen.view',        gradient: 'from-teal-400 to-cyan-500' },
  { href: '/screens',    labelKey: 'nav.screens',    icon: MonitorSmartphone, permission: 'screen.view',        gradient: 'from-emerald-400 to-green-500' },
  { href: '/layouts',    labelKey: 'nav.layouts',    icon: Layout,            permission: 'layout.view',        gradient: 'from-violet-500 to-indigo-600' },
  { href: '/playlists',  labelKey: 'nav.playlists',  icon: ListVideo,         permission: 'playlist.view',      gradient: 'from-pink-500 to-rose-600' },
  { href: '/ads',        labelKey: 'nav.ads',        icon: Megaphone,         permission: 'ads.view',           gradient: 'from-yellow-400 to-orange-500' },
  { href: '/emergency',  labelKey: 'nav.emergency',  icon: AlertTriangle,     permission: 'emergency.manage',   gradient: 'from-red-500 to-rose-600' },
  { href: '/media',      labelKey: 'nav.media',      icon: FolderOpen,        permission: 'content.view',       gradient: 'from-amber-400 to-yellow-500' },
  { href: '/widgets',    labelKey: 'nav.widgets',    icon: Puzzle,            permission: 'content.view',       gradient: 'from-cyan-400 to-blue-500' },
  { href: '/admin',      labelKey: 'nav.admin_cms',  icon: Monitor,           permission: 'content.view',       gradient: 'from-red-500 to-pink-600' },
  { href: '/operator',   labelKey: 'nav.operator',   icon: Tv,                permission: 'queue.call',         gradient: 'from-purple-500 to-violet-600' },
  { href: '/users',      labelKey: 'nav.users',      icon: Users,             permission: 'user.manage',        gradient: 'from-blue-500 to-indigo-600' },
  { href: '/roles',      labelKey: 'nav.roles',      icon: Shield,            permission: 'user.manage',        gradient: 'from-indigo-500 to-purple-600' },
  { href: '/audit',      labelKey: 'nav.audit',      icon: ClipboardList,     permission: 'audit.view',         gradient: 'from-orange-400 to-red-500' },
  { href: '/settings',   labelKey: 'nav.settings',   icon: Settings,          permission: 'setting.manage',     gradient: 'from-slate-400 to-gray-500' },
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
    ...(tenantParam ? [{
      href: `/player?client=${encodeURIComponent(tenantParam)}`,
      labelKey: 'nav.player', icon: Tv, permission: null, external: true,
      gradient: 'from-green-400 to-teal-500',
    }] : []),
  ];

  return (
    <aside
      className="flex flex-col h-screen flex-shrink-0 relative"
      style={{
        width: 240,
        background: 'rgba(10, 10, 20, 0.95)',
        borderRight: '1px solid rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)',
      }}
    >
      {/* Gradient glow top */}
      <div
        className="absolute top-0 left-0 right-0 h-32 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at 50% -20%, rgba(102,126,234,0.2) 0%, transparent 70%)' }}
      />

      {/* Logo / Brand */}
      <div className="relative px-4 py-5" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="flex items-center gap-3">
          {branding.logoUrl ? (
            <img
              src={resolveMediaUrl(branding.logoUrl)}
              alt={branding.appName}
              className="w-9 h-9 rounded-xl object-contain"
              style={{ background: 'rgba(255,255,255,0.05)' }}
            />
          ) : (
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', boxShadow: '0 4px 15px rgba(102,126,234,0.4)' }}
            >
              <Monitor size={18} className="text-white" />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-bold text-white leading-tight truncate">
              {branding.appName || 'Digital Signage'}
            </div>
            <div className="text-xs truncate" style={{ color: 'rgba(255,255,255,0.35)' }}>
              {tenantParam || 'Platform'}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-3 overflow-y-auto space-y-0.5">
        {items.map((item, i) => {
          const Icon = item.icon;
          const active = !item.external && (
            (item.href === '/' && router.pathname === '/') ||
            (item.href !== '/' && router.pathname.startsWith(item.href))
          );

          if (active) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl relative overflow-hidden group"
                style={{
                  background: 'rgba(102,126,234,0.15)',
                  border: '1px solid rgba(102,126,234,0.3)',
                }}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 bg-gradient-to-br ${item.gradient || 'from-blue-500 to-indigo-600'}`}
                  style={{ boxShadow: '0 2px 10px rgba(0,0,0,0.3)' }}
                >
                  <Icon size={14} className="text-white" />
                </div>
                <span className="text-sm font-semibold text-white truncate flex-1">{t(item.labelKey)}</span>
                <ChevronRight size={12} style={{ color: 'rgba(255,255,255,0.4)' }} />
                {/* Active indicator */}
                <div
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full"
                  style={{ background: 'linear-gradient(to bottom, #667eea, #764ba2)' }}
                />
              </Link>
            );
          }

          if (item.external) {
            return (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 group"
                style={{ color: 'rgba(255,255,255,0.5)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)'; (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.9)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = ''; (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.5)'; }}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 bg-gradient-to-br ${item.gradient || 'from-gray-500 to-gray-600'} opacity-70 group-hover:opacity-100`}>
                  <Icon size={14} className="text-white" />
                </div>
                <span className="text-sm font-medium truncate flex-1">{t(item.labelKey)}</span>
              </a>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 group"
              style={{ color: 'rgba(255,255,255,0.5)' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)'; (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.9)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = ''; (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.5)'; }}
            >
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 bg-gradient-to-br ${item.gradient || 'from-gray-500 to-gray-600'} opacity-70 group-hover:opacity-100 transition-opacity`}>
                <Icon size={14} className="text-white" />
              </div>
              <span className="text-sm font-medium truncate flex-1">{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div
        className="px-4 py-4 space-y-3"
        style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
      >
        {user && (
          <div
            className="flex items-center gap-3 p-2.5 rounded-xl"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 font-bold text-xs text-white"
              style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)' }}
            >
              {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{user.displayName || user.email}</div>
              <div className="text-xs truncate" style={{ color: 'rgba(255,255,255,0.35)' }}>{user.roles[0] || '—'}</div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <button
            onClick={() => changeLocale(locale === 'id' ? 'en' : 'id')}
            className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-all"
            style={{ color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.04)' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'white'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.08)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.4)'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; }}
          >
            <Globe size={12} />
            {locale.toUpperCase()}
          </button>

          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-lg transition-all"
            style={{ color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.04)' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'white'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.08)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.4)'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; }}
          >
            {dark ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <button
            onClick={logout}
            className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-all"
            style={{ color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.04)' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = '#f5576c'; (e.currentTarget as HTMLElement).style.background = 'rgba(245,87,108,0.1)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.4)'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; }}
          >
            <LogOut size={12} />
            {t('auth.logout')}
          </button>
        </div>
      </div>
    </aside>
  );
}
