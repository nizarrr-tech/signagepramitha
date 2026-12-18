import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import {
  Monitor, Users, Tv, ClipboardList, Settings, Shield, Layout, MonitorSmartphone,
  FolderOpen, Puzzle, ListVideo, AlertTriangle, Megaphone, Activity,
  CheckCircle2, XCircle, Loader2, ExternalLink, LayoutDashboard, ArrowUpRight, Zap,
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
    { href: '/monitoring', label: t('nav.monitoring'), icon: Activity,          perm: 'screen.view',      gradient: 'linear-gradient(135deg, #11998e, #38ef7d)', glow: 'rgba(56,239,125,0.3)', desc: 'Pantau layar real-time' },
    { href: '/screens',    label: t('nav.screens'),    icon: MonitorSmartphone, perm: 'screen.view',      gradient: 'linear-gradient(135deg, #2af598, #009efd)', glow: 'rgba(0,158,253,0.3)', desc: 'Kelola perangkat layar' },
    { href: '/layouts',    label: t('nav.layouts'),    icon: Layout,            perm: 'layout.view',      gradient: 'linear-gradient(135deg, #667eea, #764ba2)', glow: 'rgba(102,126,234,0.3)', desc: 'Desain zona tampilan' },
    { href: '/playlists',  label: t('nav.playlists'),  icon: ListVideo,         perm: 'playlist.view',    gradient: 'linear-gradient(135deg, #f093fb, #f5576c)', glow: 'rgba(240,147,251,0.3)', desc: 'Atur urutan konten' },
    { href: '/ads',        label: t('nav.ads'),        icon: Megaphone,         perm: 'ads.view',         gradient: 'linear-gradient(135deg, #f7971e, #ffd200)', glow: 'rgba(255,210,0,0.3)', desc: 'Kelola iklan berbayar' },
    { href: '/emergency',  label: t('nav.emergency'),  icon: AlertTriangle,     perm: 'emergency.manage', gradient: 'linear-gradient(135deg, #f83600, #f9d423)', glow: 'rgba(248,54,0,0.3)', desc: 'Siaran pesan darurat' },
    { href: '/media',      label: t('nav.media'),      icon: FolderOpen,        perm: 'content.view',     gradient: 'linear-gradient(135deg, #f7971e, #ffd200)', glow: 'rgba(247,151,30,0.3)', desc: 'Perpustakaan media' },
    { href: '/widgets',    label: t('nav.widgets'),    icon: Puzzle,            perm: 'content.view',     gradient: 'linear-gradient(135deg, #4facfe, #00f2fe)', glow: 'rgba(79,172,254,0.3)', desc: 'Komponen konten' },
    { href: '/admin',      label: t('nav.admin_cms'),  icon: Monitor,           perm: 'content.view',     gradient: 'linear-gradient(135deg, #f5576c, #f093fb)', glow: 'rgba(245,87,108,0.3)', desc: 'Edit konten klinik' },
    { href: '/operator',   label: t('nav.operator'),   icon: Tv,                perm: 'queue.call',       gradient: 'linear-gradient(135deg, #a18cd1, #fbc2eb)', glow: 'rgba(161,140,209,0.3)', desc: 'Panggil nomor antrian' },
    { href: '/users',      label: t('nav.users'),      icon: Users,             perm: 'user.manage',      gradient: 'linear-gradient(135deg, #4facfe, #0072ff)', glow: 'rgba(79,172,254,0.3)', desc: 'Kelola pengguna' },
    { href: '/roles',      label: t('nav.roles'),      icon: Shield,            perm: 'user.manage',      gradient: 'linear-gradient(135deg, #667eea, #764ba2)', glow: 'rgba(102,126,234,0.3)', desc: 'Atur peran & izin' },
    { href: '/audit',      label: t('nav.audit'),      icon: ClipboardList,     perm: 'audit.view',       gradient: 'linear-gradient(135deg, #f7971e, #f5576c)', glow: 'rgba(247,151,30,0.3)', desc: 'Riwayat aktivitas' },
    { href: '/settings',   label: t('nav.settings'),   icon: Settings,          perm: 'setting.manage',   gradient: 'linear-gradient(135deg, #74b9ff, #a29bfe)', glow: 'rgba(116,185,255,0.3)', desc: 'Konfigurasi sistem' },
  ].filter(c => hasPermission(c.perm));

  const playerHref = `/player?client=${encodeURIComponent(activeTenantId || user?.tenantId || '')}`;
  const hour = new Date().getHours();
  const greeting = hour < 11 ? 'Selamat Pagi' : hour < 15 ? 'Selamat Siang' : hour < 18 ? 'Selamat Sore' : 'Selamat Malam';

  return (
    <AppLayout>
      <Head><title>Dashboard — Digital Signage</title></Head>
      <div className="p-6 max-w-7xl mx-auto">

        {/* Hero Header */}
        <div
          className="relative rounded-3xl p-8 mb-8 overflow-hidden animate-fade-in-up"
          style={{
            background: 'linear-gradient(135deg, rgba(102,126,234,0.2) 0%, rgba(118,75,162,0.2) 100%)',
            border: '1px solid rgba(102,126,234,0.3)',
            boxShadow: '0 8px 40px rgba(102,126,234,0.15)',
          }}
        >
          {/* Decorative orbs */}
          <div className="absolute top-0 right-0 w-64 h-64 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(118,75,162,0.3) 0%, transparent 70%)', transform: 'translate(30%, -30%)' }} />
          <div className="absolute bottom-0 left-1/4 w-48 h-48 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(102,126,234,0.2) 0%, transparent 70%)', transform: 'translate(-50%, 50%)' }} />

          <div className="relative flex flex-wrap items-start justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Zap size={16} style={{ color: '#ffd200' }} />
                <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.5)' }}>
                  {greeting}
                </span>
              </div>
              <h1 className="text-3xl font-bold text-white mb-1">
                {user?.displayName || user?.email?.split('@')[0] || 'Admin'} 👋
              </h1>
              <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 15 }}>
                {user?.roles?.[0] && <span className="mr-2 font-semibold" style={{ color: 'rgba(255,255,255,0.7)' }}>{user.roles[0]}</span>}
                Selamat datang di platform Digital Signage
              </p>
            </div>

            {/* Server status */}
            <div
              className="flex items-center gap-3 px-5 py-3 rounded-2xl"
              style={{
                background: serverStatus === 'online'
                  ? 'rgba(56,239,125,0.1)'
                  : serverStatus === 'offline'
                    ? 'rgba(245,87,108,0.1)'
                    : 'rgba(255,255,255,0.05)',
                border: `1px solid ${serverStatus === 'online' ? 'rgba(56,239,125,0.3)' : serverStatus === 'offline' ? 'rgba(245,87,108,0.3)' : 'rgba(255,255,255,0.1)'}`,
              }}
            >
              {serverStatus === 'checking' ? (
                <Loader2 size={16} className="animate-spin" style={{ color: 'rgba(255,255,255,0.5)' }} />
              ) : serverStatus === 'online' ? (
                <div className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: '#38ef7d', boxShadow: '0 0 8px #38ef7d' }} />
              ) : (
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#f5576c' }} />
              )}
              <div>
                <div className="text-sm font-bold" style={{ color: serverStatus === 'online' ? '#38ef7d' : serverStatus === 'offline' ? '#f5576c' : 'rgba(255,255,255,0.5)' }}>
                  {serverStatus === 'checking' ? 'Memeriksa...' : serverStatus === 'online' ? 'Server Online' : 'Server Offline'}
                </div>
                <div className="text-xs" style={{ color: 'rgba(255,255,255,0.3)' }}>Backend Railway</div>
              </div>
            </div>
          </div>
        </div>

        {/* Menu Cards Grid */}
        {cards.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <LayoutDashboard size={16} style={{ color: 'rgba(255,255,255,0.4)' }} />
              <span className="text-sm font-semibold uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.4)' }}>
                Menu Utama
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {cards.map((card, i) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.href}
                    href={card.href}
                    className="group relative rounded-2xl p-5 overflow-hidden transition-all duration-300 animate-fade-in-up"
                    style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.07)',
                      animationDelay: `${i * 40}ms`,
                    }}
                    onMouseEnter={e => {
                      const el = e.currentTarget as HTMLElement;
                      el.style.transform = 'translateY(-4px) scale(1.01)';
                      el.style.boxShadow = `0 12px 40px ${card.glow}`;
                      el.style.borderColor = 'rgba(255,255,255,0.15)';
                    }}
                    onMouseLeave={e => {
                      const el = e.currentTarget as HTMLElement;
                      el.style.transform = '';
                      el.style.boxShadow = '';
                      el.style.borderColor = 'rgba(255,255,255,0.07)';
                    }}
                  >
                    {/* Background gradient on hover */}
                    <div
                      className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
                      style={{ background: `radial-gradient(circle at 30% 30%, ${card.glow.replace('0.3', '0.08')} 0%, transparent 70%)` }}
                    />

                    <div className="relative">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 shadow-lg"
                        style={{ background: card.gradient, boxShadow: `0 4px 15px ${card.glow}` }}
                      >
                        <Icon size={20} className="text-white" />
                      </div>
                      <div className="text-sm font-bold text-white mb-1">{card.label}</div>
                      <div className="text-xs" style={{ color: 'rgba(255,255,255,0.35)' }}>{card.desc}</div>
                    </div>

                    <ArrowUpRight
                      size={14}
                      className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity"
                      style={{ color: 'rgba(255,255,255,0.5)' }}
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Player shortcut */}
        <div
          className="rounded-2xl p-6 relative overflow-hidden animate-fade-in-up delay-300"
          style={{
            background: 'linear-gradient(135deg, rgba(42,245,152,0.1) 0%, rgba(0,158,253,0.1) 100%)',
            border: '1px solid rgba(42,245,152,0.2)',
          }}
        >
          <div className="absolute right-0 top-0 w-40 h-40 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(0,158,253,0.15) 0%, transparent 70%)', transform: 'translate(30%, -30%)' }} />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #2af598, #009efd)', boxShadow: '0 4px 20px rgba(42,245,152,0.3)' }}
              >
                <Tv size={22} className="text-white" />
              </div>
              <div>
                <div className="text-base font-bold text-white">Player Signage</div>
                <div className="text-xs font-mono mt-0.5" style={{ color: 'rgba(255,255,255,0.4)' }}>{playerHref}</div>
              </div>
            </div>
            <a
              href={playerHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all"
              style={{
                background: 'linear-gradient(135deg, #2af598, #009efd)',
                boxShadow: '0 4px 15px rgba(42,245,152,0.3)',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)'; (e.currentTarget as HTMLElement).style.boxShadow = '0 8px 25px rgba(42,245,152,0.4)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = ''; (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 15px rgba(42,245,152,0.3)'; }}
            >
              <ExternalLink size={14} /> Buka Player
            </a>
          </div>
        </div>

      </div>
    </AppLayout>
  );
}
