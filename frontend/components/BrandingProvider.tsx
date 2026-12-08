import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { getServerUrl } from '../lib/network';
import { getActiveTenantId } from '../lib/auth';

export interface BrandingConfig {
  appName:      string;
  logoUrl:      string;
  faviconUrl:   string;
  loginBgUrl:   string;
  primaryColor: string;
  accentColor:  string;
  surfaceColor: string;
  language:     string;
  timezone:     string;
  dateFormat:   string;
}

const DEFAULT_BRANDING: BrandingConfig = {
  appName:      'Digital Signage',
  logoUrl:      '',
  faviconUrl:   '',
  loginBgUrl:   '',
  primaryColor: '#dc2626',
  accentColor:  '#2563eb',
  surfaceColor: '#111827',
  language:     'id',
  timezone:     'Asia/Jakarta',
  dateFormat:   'DD/MM/YYYY',
};

const BrandingContext = createContext<{
  branding: BrandingConfig;
  reloadBranding: () => Promise<void>;
}>({
  branding: DEFAULT_BRANDING,
  reloadBranding: async () => {},
});

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<BrandingConfig>(DEFAULT_BRANDING);

  const reloadBranding = useCallback(async () => {
    try {
      const base = getServerUrl();
      const tid = getActiveTenantId();
      const qs = tid ? `?tenantId=${encodeURIComponent(tid)}` : '';
      const res = await fetch(`${base}/api/settings/public${qs}`);
      if (!res.ok) return;
      const data = await res.json();
      const next: BrandingConfig = {
        appName:      data['branding.appName']      || DEFAULT_BRANDING.appName,
        logoUrl:      data['branding.logoUrl']      || '',
        faviconUrl:   data['branding.faviconUrl']   || '',
        loginBgUrl:   data['branding.loginBgUrl']   || '',
        primaryColor: data['branding.primaryColor'] || DEFAULT_BRANDING.primaryColor,
        accentColor:  data['branding.accentColor']  || DEFAULT_BRANDING.accentColor,
        surfaceColor: data['branding.surfaceColor'] || DEFAULT_BRANDING.surfaceColor,
        language:     data['localization.language'] || DEFAULT_BRANDING.language,
        timezone:     data['localization.timezone'] || DEFAULT_BRANDING.timezone,
        dateFormat:   data['localization.dateFormat'] || DEFAULT_BRANDING.dateFormat,
      };
      setBranding(next);

      if (typeof document !== 'undefined') {
        const root = document.documentElement.style;
        root.setProperty('--brand-primary', next.primaryColor);
        root.setProperty('--brand-accent', next.accentColor);
        root.setProperty('--brand-surface', next.surfaceColor);

        if (next.faviconUrl) {
          let link = document.querySelector<HTMLLinkElement>("link[rel*='icon']");
          if (!link) {
            link = document.createElement('link');
            link.rel = 'icon';
            document.head.appendChild(link);
          }
          link.href = next.faviconUrl;
        }
      }
    } catch {}
  }, []);

  useEffect(() => { reloadBranding(); }, [reloadBranding]);

  return (
    <BrandingContext.Provider value={{ branding, reloadBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
