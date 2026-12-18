import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Monitor, Lock, Eye, EyeOff, Loader2, AlertCircle, Zap, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { loginApi, saveAccessToken, saveUser, isAuthenticated } from '../lib/auth';
import { useBranding } from '../components/BrandingProvider';
import { resolveMediaUrl } from '../lib/api';

export default function LoginPage() {
  const router = useRouter();
  const { branding } = useBranding();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [show,     setShow]     = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [mounted,  setMounted]  = useState(false);

  useEffect(() => {
    setMounted(true);
    if (isAuthenticated()) router.replace('/');
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setError('');
    try {
      const result = await loginApi(email.trim(), password);
      saveAccessToken(result.accessToken);
      saveUser(result.user);
      toast.success('Login berhasil!');
      const redirect = (router.query.from as string) || '/';
      router.push(redirect);
    } catch (err: any) {
      setError(err.message || 'Kredensial tidak valid');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head><title>Masuk — {branding.appName || 'Digital Signage'}</title></Head>
      <div
        className="min-h-screen flex items-center justify-center relative overflow-hidden"
        style={{
          background: '#05050f',
        }}
      >
        {/* Animated background orbs */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            className="absolute rounded-full animate-float"
            style={{
              width: 600, height: 600,
              top: '-20%', left: '-10%',
              background: 'radial-gradient(circle, rgba(102,126,234,0.15) 0%, transparent 70%)',
            }}
          />
          <div
            className="absolute rounded-full animate-float"
            style={{
              width: 500, height: 500,
              bottom: '-15%', right: '-10%',
              background: 'radial-gradient(circle, rgba(118,75,162,0.15) 0%, transparent 70%)',
              animationDelay: '1.5s',
            }}
          />
          <div
            className="absolute rounded-full animate-float"
            style={{
              width: 300, height: 300,
              top: '40%', left: '60%',
              background: 'radial-gradient(circle, rgba(79,172,254,0.1) 0%, transparent 70%)',
              animationDelay: '3s',
            }}
          />
          {/* Grid pattern */}
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
              backgroundSize: '60px 60px',
            }}
          />
        </div>

        {/* Login card */}
        <div
          className={`relative w-full max-w-md mx-4 ${mounted ? 'animate-fade-in-up' : 'opacity-0'}`}
        >
          {/* Top glow */}
          <div
            className="absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-20 pointer-events-none"
            style={{ background: 'radial-gradient(ellipse, rgba(102,126,234,0.4) 0%, transparent 70%)', filter: 'blur(20px)' }}
          />

          <div
            className="relative rounded-3xl overflow-hidden"
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.1)',
              backdropFilter: 'blur(40px)',
              boxShadow: '0 20px 60px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.08) inset',
            }}
          >
            {/* Gradient top bar */}
            <div className="h-0.5 w-full" style={{ background: 'linear-gradient(90deg, #667eea, #764ba2, #f093fb, #4facfe)' }} />

            <div className="p-8">
              {/* Logo */}
              <div className="text-center mb-8">
                <div className="inline-flex items-center justify-center mb-4">
                  {branding.logoUrl ? (
                    <img src={resolveMediaUrl(branding.logoUrl)} alt={branding.appName} className="w-16 h-16 rounded-2xl object-contain" />
                  ) : (
                    <div
                      className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-2xl"
                      style={{
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        boxShadow: '0 8px 30px rgba(102,126,234,0.5)',
                      }}
                    >
                      <Monitor size={32} className="text-white" />
                    </div>
                  )}
                </div>
                <h1 className="text-2xl font-bold text-white mb-1">
                  {branding.appName || 'Digital Signage'}
                </h1>
                <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 14 }}>
                  Platform Digital Signage & Antrian
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="label">Email</label>
                  <input
                    type="email"
                    className="input"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setError(''); }}
                    placeholder="admin@klinik.id"
                    autoFocus
                    autoComplete="email"
                  />
                </div>

                <div>
                  <label className="label">Password</label>
                  <div className="relative">
                    <input
                      type={show ? 'text' : 'password'}
                      className="input pr-11"
                      value={password}
                      onChange={e => { setPassword(e.target.value); setError(''); }}
                      placeholder="••••••••"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShow(!show)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                      style={{ color: 'rgba(255,255,255,0.3)' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.7)'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.3)'; }}
                    >
                      {show ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm animate-fade-in"
                    style={{
                      background: 'rgba(245,87,108,0.1)',
                      border: '1px solid rgba(245,87,108,0.3)',
                      color: '#f5576c',
                    }}
                  >
                    <AlertCircle size={15} className="flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || !email || !password}
                  className="w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2.5 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    boxShadow: '0 4px 20px rgba(102,126,234,0.4)',
                  }}
                  onMouseEnter={e => {
                    if (!(e.currentTarget as HTMLButtonElement).disabled) {
                      (e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)';
                      (e.currentTarget as HTMLElement).style.boxShadow = '0 8px 30px rgba(102,126,234,0.5)';
                    }
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLElement).style.transform = '';
                    (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 20px rgba(102,126,234,0.4)';
                  }}
                >
                  {loading ? (
                    <><Loader2 size={16} className="animate-spin" /> Memproses...</>
                  ) : (
                    <><Lock size={16} /> Masuk <ArrowRight size={14} /></>
                  )}
                </button>
              </form>
            </div>

            {/* Footer */}
            <div
              className="px-8 py-4 flex items-center justify-between"
              style={{ borderTop: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.2)' }}
            >
              <span className="text-xs" style={{ color: 'rgba(255,255,255,0.25)' }}>
                © 2026 {branding.appName || 'Digital Signage'}
              </span>
              <a
                href="/player"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs font-medium transition-colors"
                style={{ color: 'rgba(255,255,255,0.3)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.7)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.3)'; }}
              >
                <Monitor size={11} /> Buka Player
              </a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
