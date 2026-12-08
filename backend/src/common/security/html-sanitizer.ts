/**
 * Strict HTML sanitizer for Custom HTML widgets (no external DOM needed).
 * Strips dangerous tags (<script>, <iframe>, <object>, <embed>, <link>, <meta>, <base>),
 * inline event handlers (on*=), and javascript:/vbscript:/data:text/html URIs.
 */
export function sanitizeCustomHtml(html: string): string {
  if (!html) return '';
  let clean = String(html);

  // Remove dangerous block tags and their inner contents
  clean = clean.replace(/<\s*(script|iframe|object|embed|applet|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  // Remove self-closing / unclosed dangerous tags
  clean = clean.replace(/<\s*(script|iframe|object|embed|applet|base|meta|link|form)[^>]*\/?>/gi, '');

  // Strip inline event handlers: onclick="...", onload='...', onmouseover=...
  clean = clean.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Strip javascript:, vbscript:, data:text/html in href/src/action/style
  clean = clean.replace(/(href|src|action|poster|background)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html):[^"']*\2/gi, '$1="#"');
  clean = clean.replace(/(href|src|action|poster|background)\s*=\s*(?:javascript|vbscript):[^\s>]+/gi, '$1="#"');

  // Strip CSS expression() or url(javascript:...)
  clean = clean.replace(/expression\s*\([^)]*\)/gi, '');
  clean = clean.replace(/url\(\s*['"]?\s*(?:javascript|vbscript):[^)]*\)/gi, 'none');

  return clean;
}
