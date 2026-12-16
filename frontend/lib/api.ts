import axios, { AxiosInstance } from 'axios';
import { getServerUrl } from './network';
import {
  getAccessToken, getActiveTenantId, getUser,
  refreshApi, saveAccessToken, saveUser, clearSession,
} from './auth';

export const API_URL = typeof window !== 'undefined'
  ? getServerUrl()
  : (process.env.NEXT_PUBLIC_API_URL || 'https://signagepramitha-production.up.railway.app');

export const getApiUrl = () => getServerUrl();

export function resolveMediaUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const base = typeof window !== 'undefined' ? getServerUrl() : API_URL;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function makeApi(): AxiosInstance {
  const base = typeof window !== 'undefined'
    ? getServerUrl()
    : (process.env.NEXT_PUBLIC_API_URL || 'https://signagepramitha-production.up.railway.app');

  const instance = axios.create({ baseURL: base, timeout: 30000, withCredentials: true });

  instance.interceptors.request.use(config => {
    const token = getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    const user = getUser();
    if (user && user.tenantId === null && !config.headers['x-tenant-id']) {
      config.headers['x-tenant-id'] = getActiveTenantId();
    }
    return config;
  });

  let refreshing = false;
  instance.interceptors.response.use(
    res => res,
    async err => {
      const originalRequest = err.config;
      if (err.response?.status === 401 && !refreshing && !originalRequest?._retry) {
        originalRequest._retry = true;
        refreshing = true;
        try {
          const refreshed = await refreshApi();
          if (refreshed?.accessToken) {
            saveAccessToken(refreshed.accessToken);
            if (refreshed.user) saveUser(refreshed.user);
            originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
            refreshing = false;
            return instance(originalRequest);
          }
        } catch {}
        refreshing = false;
        clearSession();
        if (typeof window !== 'undefined') window.location.href = '/login';
      }
      return Promise.reject(err);
    },
  );

  return instance;
}

const getApi = () => makeApi();
export default getApi();

// ── Media ──────────────────────────────────────────────────
export const uploadFile     = (fd: FormData) => getApi().post('/api/media/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
export const uploadMultiple = (fd: FormData) => getApi().post('/api/media/upload-multiple', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
export const fetchMediaList    = (p?: any)             => getApi().get('/api/media', { params: p });
export const fetchMediaFolders = ()                    => getApi().get('/api/media/folders');
export const fetchMediaUsage   = (id: string)          => getApi().get(`/api/media/${id}/usage`);
export const updateMedia       = (id: string, b: any)  => getApi().patch(`/api/media/${id}`, b);
export const fetchVideos       = (p?: any)             => getApi().get('/api/media/videos', { params: p });
export const fetchImages       = (p?: any)             => getApi().get('/api/media/images', { params: p });
export const deleteMedia       = (id: string)          => getApi().delete(`/api/media/${id}`);

// ── Signage ────────────────────────────────────────────────
export const fetchSignageConfig    = (tid: string)       => getApi().get(`/api/signage/${tid}`);
export const fetchSignageCmsConfig = (tid: string)       => getApi().get(`/api/signage/${tid}/cms`);
export const updateSignageContent  = (tid: string, b: any) => getApi().post(`/api/signage/${tid}/content`, b);
export const publishSignageContent = (tid: string)       => getApi().post(`/api/signage/${tid}/content/publish`);
export const submitForReview       = (tid: string)       => getApi().post(`/api/signage/${tid}/content/submit`);
export const approveContent        = (tid: string)       => getApi().post(`/api/signage/${tid}/content/approve`);
export const rejectContent         = (tid: string)       => getApi().post(`/api/signage/${tid}/content/reject`);

// ── Queue ──────────────────────────────────────────────────
export const fetchQueue  = (tid: string) => getApi().get(`/api/signage/${tid}/queue`);
export const callQueue   = (tid: string, body: any) => getApi().post(`/api/signage/${tid}/queue/call`, body);
export const resetQueue  = (tid: string) => getApi().post(`/api/signage/${tid}/queue/reset`, {});
export const updateLoket = (tid: string, body: any) => getApi().post(`/api/signage/${tid}/queue/loket`, body);

// ── Clients / Tenants ──────────────────────────────────────
export const fetchClients = () => getApi().get('/api/clients');
export const createClient = (body: any) => getApi().post('/api/clients', body);
export const fetchTenants = (p?: any) => getApi().get('/api/tenants', { params: p });
export const createTenant = (body: any) => getApi().post('/api/tenants', body);
export const updateTenant = (id: string, body: any) => getApi().patch(`/api/tenants/${id}`, body);

// ── Users ──────────────────────────────────────────────────
export const fetchUsers       = (p?: any)              => getApi().get('/api/users', { params: p });
export const fetchUser        = (id: string)           => getApi().get(`/api/users/${id}`);
export const createUser       = (body: any)            => getApi().post('/api/users', body);
export const updateUser       = (id: string, body: any) => getApi().patch(`/api/users/${id}`, body);
export const assignUserRoles  = (id: string, roleIds: string[]) => getApi().post(`/api/users/${id}/roles`, { roleIds });
export const setUserScreens   = (id: string, items: { scopeType: 'SCREEN' | 'GROUP'; targetId: string }[]) =>
  getApi().put(`/api/users/${id}/screens`, { items });
export const resetUserPassword = (id: string)         => getApi().post(`/api/users/${id}/reset-password`);
export const changePassword   = (body: any)            => getApi().post('/api/users/change-password', body);

// ── Roles ──────────────────────────────────────────────────
export const fetchRoles       = (p?: any)              => getApi().get('/api/roles', { params: p });
export const fetchRole        = (id: string)           => getApi().get(`/api/roles/${id}`);
export const createRole       = (body: any)            => getApi().post('/api/roles', body);
export const updateRole       = (id: string, body: any) => getApi().patch(`/api/roles/${id}`, body);
export const deleteRole       = (id: string)           => getApi().delete(`/api/roles/${id}`);
export const setRolePerms     = (id: string, keys: string[]) => getApi().post(`/api/roles/${id}/permissions`, { permissionKeys: keys });
export const fetchPermissions = ()                     => getApi().get('/api/permissions');

// ── Audit ──────────────────────────────────────────────────
export const fetchAuditLogs = (p?: any) => getApi().get('/api/audit', { params: p });

// ── Settings ───────────────────────────────────────────────
export const fetchSettings       = ()                   => getApi().get('/api/settings');
export const setSetting          = (key: string, body: any) => getApi().put(`/api/settings/${key}`, body);
export const fetchPublicSettings = (tenantId?: string)  => getApi().get('/api/settings/public', { params: { tenantId } });

// ── Screens & Device Pairing (Phase 2) ─────────────────────
export const fetchScreens       = (p?: any)                    => getApi().get('/api/screens', { params: p });
export const fetchScreen        = (id: string)                 => getApi().get(`/api/screens/${id}`);
export const createScreen       = (body: any)                  => getApi().post('/api/screens', body);
export const updateScreen       = (id: string, body: any)      => getApi().patch(`/api/screens/${id}`, body);
export const deleteScreen       = (id: string)                 => getApi().delete(`/api/screens/${id}`);
export const assignScreenLayout = (id: string, layoutId: string | null) =>
  getApi().post(`/api/screens/${id}/assign-layout`, { layoutId });
export const revokeScreenToken  = (id: string)                 => getApi().post(`/api/screens/${id}/revoke-token`);
export const pairDevice         = (body: { code: string; screenId: string; label?: string }) =>
  getApi().post('/api/device/pair', body);

export const fetchScreenGroups      = (p?: any)               => getApi().get('/api/screen-groups', { params: p });
export const createScreenGroup      = (body: any)             => getApi().post('/api/screen-groups', body);
export const updateScreenGroup      = (id: string, body: any) => getApi().patch(`/api/screen-groups/${id}`, body);
export const deleteScreenGroup      = (id: string)            => getApi().delete(`/api/screen-groups/${id}`);
export const assignGroupLayout      = (id: string, layoutId: string, applyToScreens = true) =>
  getApi().post(`/api/screen-groups/${id}/assign-layout`, { layoutId, applyToScreens });

// ── Dynamic Layouts (Phase 2) ──────────────────────────────
export const fetchLayouts        = (p?: any)                    => getApi().get('/api/layouts', { params: p });
export const fetchLayout         = (id: string)                 => getApi().get(`/api/layouts/${id}`);
export const createLayout        = (body: any)                  => getApi().post('/api/layouts', body);
export const updateLayout        = (id: string, body: any)      => getApi().patch(`/api/layouts/${id}`, body);
export const deleteLayout        = (id: string)                 => getApi().delete(`/api/layouts/${id}`);
export const cloneLayout         = (id: string, name?: string)  => getApi().post(`/api/layouts/${id}/clone`, { name });
export const fetchLayoutVersions = (id: string)                 => getApi().get(`/api/layouts/${id}/versions`);
export const rollbackLayout      = (id: string, version: number) =>
  getApi().post(`/api/layouts/${id}/rollback/${version}`);
export const submitLayout        = (id: string) => getApi().post(`/api/layouts/${id}/submit`);
export const publishLayout       = (id: string) => getApi().post(`/api/layouts/${id}/publish`);
export const approveLayout       = (id: string) => getApi().post(`/api/layouts/${id}/approve`);
export const rejectLayout        = (id: string) => getApi().post(`/api/layouts/${id}/reject`);

// ── Widgets (Phase 3) ──────────────────────────────────────
export const fetchWidgets        = ()                             => getApi().get('/api/widgets');
export const validateWidgetConfig = (key: string, config: any)   => getApi().post(`/api/widgets/${key}/validate`, { config });
export const previewWidgetData    = (key: string, config: any)   => getApi().post(`/api/widgets/${key}/preview-data`, { config });

// ── Playlists & Emergency Overrides (Phase 4) ──────────────
export const fetchPlaylists   = (p?: any)              => getApi().get('/api/playlists', { params: p });
export const fetchPlaylist    = (id: string)           => getApi().get(`/api/playlists/${id}`);
export const createPlaylist   = (body: any)            => getApi().post('/api/playlists', body);
export const updatePlaylist   = (id: string, body: any) => getApi().patch(`/api/playlists/${id}`, body);
export const deletePlaylist   = (id: string)           => getApi().delete(`/api/playlists/${id}`);
export const submitPlaylist   = (id: string)           => getApi().post(`/api/playlists/${id}/submit`);
export const publishPlaylist  = (id: string)           => getApi().post(`/api/playlists/${id}/publish`);
export const approvePlaylist  = (id: string)           => getApi().post(`/api/playlists/${id}/approve`);
export const rejectPlaylist   = (id: string)           => getApi().post(`/api/playlists/${id}/reject`);
export const resolvePlaylist  = (id: string, body: any) => getApi().post(`/api/playlists/${id}/resolve`, body);

export const fetchEmergencyOverrides   = (p?: any)       => getApi().get('/api/emergency-overrides', { params: p });
export const createEmergencyOverride   = (body: any)     => getApi().post('/api/emergency-overrides', body);
export const deactivateEmergencyOverride = (id: string)  => getApi().post(`/api/emergency-overrides/${id}/deactivate`);

// ── Paid Advertising (Phase 5) ─────────────────────────────
export const fetchAdvertisers     = (p?: any)              => getApi().get('/api/ads/advertisers', { params: p });
export const createAdvertiser     = (body: any)            => getApi().post('/api/ads/advertisers', body);
export const fetchAdCampaigns     = (p?: any)              => getApi().get('/api/ads/campaigns', { params: p });
export const createAdCampaign     = (body: any)            => getApi().post('/api/ads/campaigns', body);
export const fetchAdCreatives     = (p?: any)              => getApi().get('/api/ads/creatives', { params: p });
export const createAdCreative     = (body: any)            => getApi().post('/api/ads/creatives', body);
export const fetchAdPlacements    = (p?: any)              => getApi().get('/api/ads/placements', { params: p });
export const checkAdConflicts     = (body: any)            => getApi().post('/api/ads/placements/check-conflicts', body);
export const createAdPlacement    = (body: any)            => getApi().post('/api/ads/placements', body);
export const submitAdPlacement    = (id: string)           => getApi().post(`/api/ads/placements/${id}/submit`);
export const approveAdPlacement   = (id: string)           => getApi().post(`/api/ads/placements/${id}/approve`);
export const rejectAdPlacement    = (id: string)           => getApi().post(`/api/ads/placements/${id}/reject`);
export const pauseAdPlacement     = (id: string)           => getApi().post(`/api/ads/placements/${id}/pause`);
export const resumeAdPlacement    = (id: string)           => getApi().post(`/api/ads/placements/${id}/resume`);
export const fetchAdBillingReport = (p?: any)              => getApi().get('/api/ads/reports/billing', { params: p });
export const exportAdPlacementsCsv = (p?: any)             => getApi().get('/api/ads/placements/export', { params: p, responseType: 'blob' });
export const exportAdBillingCsv    = (p?: any)             => getApi().get('/api/ads/reports/billing/export', { params: p, responseType: 'blob' });

// ── Monitoring Dashboard (Phase 7) ─────────────────────────
export const fetchMonitoringScreens = (p?: any) => getApi().get('/api/monitoring/screens', { params: p });
export const fetchMonitoringAlerts  = (p?: any) => getApi().get('/api/monitoring/alerts', { params: p });
export const ackMonitoringAlert     = (id: string) => getApi().post(`/api/monitoring/alerts/${id}/ack`);
export const fetchMonitoringPop     = (p?: any) => getApi().get('/api/monitoring/proof-of-play', { params: p });
export const fetchMonitoringErrors  = (p?: any) => getApi().get('/api/monitoring/errors', { params: p });
export const sendScreenCommand      = (id: string, command: 'reload' | 'restart' | 'refresh') =>
  getApi().post(`/api/monitoring/screens/${id}/command`, { command });
