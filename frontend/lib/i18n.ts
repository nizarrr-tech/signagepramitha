import { useEffect, useState, useCallback } from 'react';
import idMessages from '../messages/id.json';
import enMessages from '../messages/en.json';

export type Locale = 'id' | 'en';
const MESSAGES: Record<Locale, Record<string, any>> = { id: idMessages, en: enMessages };
const LS_KEY = 'signage_locale';
const LOCALE_EVENT = 'signage-locale-change';

function getLocale(): Locale {
  if (typeof window === 'undefined') return 'id';
  const stored = localStorage.getItem(LS_KEY);
  return stored === 'en' ? 'en' : 'id';
}

function resolvePath(obj: any, path: string): string {
  const parts = path.split('.');
  let cursor = obj;
  for (const p of parts) {
    if (!cursor || typeof cursor !== 'object') return path;
    cursor = cursor[p];
  }
  return typeof cursor === 'string' ? cursor : path;
}

export function useI18n() {
  const [locale, setLocale] = useState<Locale>('id');

  useEffect(() => {
    setLocale(getLocale());
    const onChange = () => setLocale(getLocale());
    window.addEventListener(LOCALE_EVENT, onChange);
    return () => window.removeEventListener(LOCALE_EVENT, onChange);
  }, []);

  const t = useCallback((key: string, vars?: Record<string, string | number>): string => {
    let msg = resolvePath(MESSAGES[locale], key);
    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        msg = msg.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      });
    }
    return msg;
  }, [locale]);

  const changeLocale = useCallback((l: Locale) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LS_KEY, l);
      window.dispatchEvent(new Event(LOCALE_EVENT));
    }
    setLocale(l);
  }, []);

  return { t, locale, changeLocale };
}
