import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Monitor, Lock, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { loginApi, saveAccessToken, saveUser, isAuthenticated } from '../lib/auth';
import { useBranding } from '../components/BrandingProvider';
import { resolveMediaUrl } from '../lib/api';
import { useI18n } from '../lib/i18n';

export default function LoginPage() {
  const router = useRouter();
  const { branding } = useBranding();
  const { t }  = useI18n();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [show,     setShow]     = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  useEffect(() => {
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
      toast.success(t('common.success'));
      const redirect = (router.query.from as string) || '/';
      router.push(redirect);
    } catch (err: any) {
      setError(err.message || t('auth.invalid_credentials'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head><title>{t('auth.login_title')} — {branding.appName || t('nav.brand_title')}</title></Head>
      <div
        className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center px-4 bg-cover bg-center"
        style={branding.loginBgUrl ? { backgroundImage: `url(${resolveMediaUrl(branding.loginBgUrl)})` } : undefined}
      >
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            {branding.logoUrl ? (
              <img src={resolveMediaUrl(branding.logoUrl)} alt={branding.appName} className="w-16 h-16 rounded-2xl object-contain mx-auto mb-4 bg-white/10 p-1" />
            ) : (
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl" style={{ background: branding.primaryColor }}>
                <Monitor size={30} className="text-white" />
              </div>
            )}
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{branding.appName || t('auth.login_title')}</h1>
            <p className="text-gray-500 text-sm mt-1">{t('auth.login_subtitle')}</p>
          </div>

          <div className="card rounded-2xl p-7 shadow-2xl">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1.5 block">
                  {t('auth.email')}
                </label>
                <input
                  type="email"
                  className="input text-sm"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setError(''); }}
                  autoFocus
                  autoComplete="email"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1.5 block">
                  {t('auth.password')}
                </label>
                <div className="relative">
                  <input
                    type={show ? 'text' : 'password'}
                    className="input text-sm pr-10"
                    value={password}
                    onChange={e => { setPassword(e.target.value); setError(''); }}
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShow(!show)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-900 dark:hover:text-white"
                  >
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="bg-red-500/10 border border-red-500/40 rounded-xl px-4 py-3 text-sm text-red-500 dark:text-red-400 flex items-start gap-2">
                  <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !email || !password}
                className="w-full py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2 disabled:opacity-50 bg-red-600 hover:bg-red-500 transition-all active:scale-95"
              >
                {loading
                  ? <><Loader2 size={16} className="animate-spin" />{t('auth.logging_in')}</>
                  : <><Lock size={16} />{t('auth.login_button')}</>
                }
              </button>
            </form>
          </div>

          <div className="mt-5 text-center">
            <a
              href="/player"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-300 transition-colors inline-flex items-center gap-1.5"
            >
              <Monitor size={11} /> {t('auth.open_player')}
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
