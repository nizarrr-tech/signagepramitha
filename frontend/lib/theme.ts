const LS_KEY = 'signage_theme';

export type Theme = 'dark' | 'light';

export function getTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  return (localStorage.getItem(LS_KEY) as Theme) || 'dark';
}

export function setTheme(t: Theme) {
  localStorage.setItem(LS_KEY, t);
  applyTheme(t);
}

export function applyTheme(t: Theme) {
  if (typeof document === 'undefined') return;
  if (t === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}
