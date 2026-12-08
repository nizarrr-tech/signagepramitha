/**
 * JWT-based auth for CMS pages.
 * Access token stored in sessionStorage (15m).
 * Refresh token is an httpOnly cookie handled by the browser.
 */
import { getServerUrl } from './network';

const ACCESS_KEY = 'signage_access_token';
const USER_KEY   = 'signage_user';
const ACTIVE_TENANT_KEY = 'signage_active_tenant';

export interface AuthUser {
  id:          string;
  email:       string;
  displayName: string;
  tenantId:    string | null;
  roles:       string[];
  permissions: string[];
}

export function saveAccessToken(token: string) {
  if (typeof window !== 'undefined') sessionStorage.setItem(ACCESS_KEY, token);
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(ACCESS_KEY);
}

export function saveUser(user: AuthUser) {
  if (typeof window !== 'undefined') sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null'); }
  catch { return null; }
}

export function getActiveTenantId(): string {
  const user = getUser();
  if (user?.tenantId) return user.tenantId;
  if (typeof window !== 'undefined') {
    const saved = sessionStorage.getItem(ACTIVE_TENANT_KEY);
    if (saved) return saved;
  }
  return process.env.NEXT_PUBLIC_DEFAULT_CLIENT || 'PRAMITHA';
}

export function setActiveTenantId(tenantId: string) {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(ACTIVE_TENANT_KEY, tenantId);
  }
}

export function clearSession() {
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem(ACCESS_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(ACTIVE_TENANT_KEY);
  }
}

export function isAuthenticated(): boolean {
  const token = getAccessToken();
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp * 1000 > Date.now();
  } catch { return false; }
}

export function hasPermission(key: string): boolean {
  const user = getUser();
  if (!user) return false;
  if (user.permissions.includes('*')) return true;
  const [mod] = key.split('.');
  if (user.permissions.includes(`${mod}.*`)) return true;
  return user.permissions.includes(key);
}

export async function loginApi(email: string, password: string) {
  const res = await fetch(`${getServerUrl()}/api/auth/login`, {
    method:      'POST',
    credentials: 'include',
    headers:     { 'Content-Type': 'application/json' },
    body:        JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Login gagal');
  }
  return res.json() as Promise<{ accessToken: string; user: AuthUser }>;
}

export async function refreshApi(): Promise<{ accessToken: string; user?: AuthUser } | null> {
  try {
    const res = await fetch(`${getServerUrl()}/api/auth/refresh`, {
      method:      'POST',
      credentials: 'include',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

export async function logoutApi() {
  await fetch(`${getServerUrl()}/api/auth/logout`, {
    method:      'POST',
    credentials: 'include',
    headers:     { Authorization: `Bearer ${getAccessToken()}` },
  }).catch(() => {});
  clearSession();
}

export async function verifyPassword(password: string): Promise<boolean> {
  try {
    const res = await fetch(`${getServerUrl()}/api/auth/verify`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ password }),
    });
    return res.ok;
  } catch { return false; }
}
