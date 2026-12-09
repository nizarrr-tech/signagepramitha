/** Parse CORS_ORIGINS env var — supports wildcard globs such as https://*.vercel.app */
export function parseCorsOrigins(raw: string | undefined): (string | RegExp)[] {
  const defaults = [
    'http://localhost:3000',
    'http://localhost:3002',
    /^https:\/\/[^/]+\.vercel\.app$/,
    /^https:\/\/[^/]+\.railway\.app$/,
  ];
  if (!raw || !raw.trim()) return defaults;
  return raw
    .split(',')
    .map(o => o.trim())
    .filter(Boolean)
    .map(o => {
      if (o.includes('*')) {
        const escaped = o.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]+');
        return new RegExp(`^${escaped}$`);
      }
      return o;
    });
}
