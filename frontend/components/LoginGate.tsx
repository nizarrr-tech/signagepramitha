import { useState, useEffect } from 'react';
import { Monitor, Lock, Eye, EyeOff, X, Loader2 } from 'lucide-react';
import { isAuthenticated, saveAccessToken, saveUser, clearSession, loginApi } from '../lib/auth';

interface Props {
  title:    string;
  children: React.ReactNode;
  onLogout?: () => void;
}

export default function LoginGate({ title, children, onLogout }: Props) {
  const [authed,  setAuthed]  = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setAuthed(isAuthenticated());
    setChecked(true);
  }, []);

  const handleLogout = () => {
    clearSession();
    setAuthed(false);
    onLogout?.();
  };

  if (!checked) return null;
  if (!authed)  return <LoginScreen title={title} onLogin={() => setAuthed(true)} />;
  return <>{children}</>;
}

export function LoginScreen({ title, onLogin }: { title: string; onLogin: () => void }) {
  const [email,   setEmail]   = useState('');
  const [pw,      setPw]      = useState('');
  const [show,    setShow]    = useState(false);
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !pw) return;
    setLoading(true);
    setError('');
    try {
      const result = await loginApi(email.trim(), pw);
      saveAccessToken(result.accessToken);
      saveUser(result.user);
      onLogin();
    } catch (err: any) {
      setError(err.message || 'Login gagal');
      setPw('');
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-red-600 flex items-center justify-center mx-auto mb-4 shadow-xl shadow-red-900/40">
            <Monitor size={30} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          <p className="text-gray-500 text-sm mt-1">Klinik Pramitha</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-7">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1 block">Email</label>
              <input type="email" className="input text-sm" value={email}
                onChange={e => { setEmail(e.target.value); setError(''); }} autoFocus />
            </div>
            <div className="relative">
              <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1 block">Password</label>
              <input type={show ? 'text' : 'password'} className="input text-sm pr-10"
                value={pw} onChange={e => { setPw(e.target.value); setError(''); }} />
              <button type="button" onClick={() => setShow(!show)}
                className="absolute right-3 bottom-2.5 text-gray-500 hover:text-white">
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {error && (
              <div className="bg-red-950/40 border border-red-800/60 rounded-xl px-4 py-3 text-sm text-red-400 flex items-start gap-2">
                <X size={14} className="mt-0.5 flex-shrink-0" /> {error}
              </div>
            )}
            <button type="submit" disabled={loading || !email || !pw}
              className="w-full py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2 disabled:opacity-50 bg-red-600 hover:bg-red-500">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
              {loading ? 'Masuk...' : 'Masuk'}
            </button>
          </form>
          <p className="text-xs text-gray-600 text-center mt-5">Butuh akses? Hubungi administrator.</p>
        </div>
      </div>
    </div>
  );
}
