import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { useRouter } from 'next/router';
import {
  AuthUser, getUser, getActiveTenantId, setActiveTenantId as storeActiveTenant,
  saveAccessToken, saveUser, clearSession, isAuthenticated, refreshApi, logoutApi,
} from '../lib/auth';

interface AuthContextValue {
  user:            AuthUser | null;
  loading:         boolean;
  activeTenantId:  string;
  setActiveTenant: (tenantId: string) => void;
  logout:          () => Promise<void>;
  hasPermission:   (key: string) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  activeTenantId: '',
  setActiveTenant: () => {},
  logout: async () => {},
  hasPermission: () => false,
});

const PUBLIC_ROUTES = ['/login', '/player', '/password', '/network'];
const REFRESH_INTERVAL_MS = 12 * 60 * 1000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTenantId, setActiveTenantState] = useState<string>('');

  const setActiveTenant = useCallback((tenantId: string) => {
    storeActiveTenant(tenantId);
    setActiveTenantState(tenantId);
  }, []);

  const logout = useCallback(async () => {
    await logoutApi();
    clearSession();
    setUser(null);
    router.push('/login');
  }, [router]);

  const hasPermission = useCallback((key: string): boolean => {
    if (!user) return false;
    if (user.permissions.includes('*')) return true;
    const [mod] = key.split('.');
    if (user.permissions.includes(`${mod}.*`)) return true;
    return user.permissions.includes(key);
  }, [user]);

  useEffect(() => {
    const isPublic = PUBLIC_ROUTES.some(r => router.pathname.startsWith(r));

    if (isAuthenticated()) {
      const u = getUser();
      setUser(u);
      setActiveTenantState(getActiveTenantId());
      setLoading(false);
      return;
    }

    refreshApi().then(refreshed => {
      if (refreshed?.accessToken) {
        saveAccessToken(refreshed.accessToken);
        if (refreshed.user) saveUser(refreshed.user);
        const u = refreshed.user || getUser();
        setUser(u);
        setActiveTenantState(getActiveTenantId());
        setLoading(false);
      } else {
        clearSession();
        setLoading(false);
        if (!isPublic) router.push('/login');
      }
    });
  }, [router.pathname]);

  useEffect(() => {
    const id = setInterval(async () => {
      if (!isAuthenticated()) return;
      const refreshed = await refreshApi();
      if (refreshed?.accessToken) {
        saveAccessToken(refreshed.accessToken);
        if (refreshed.user) {
          saveUser(refreshed.user);
          setUser(refreshed.user);
        }
      } else {
        clearSession();
        setUser(null);
        router.push('/login');
      }
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, loading, activeTenantId, setActiveTenant, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() { return useContext(AuthContext); }
