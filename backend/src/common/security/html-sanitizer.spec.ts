import { sanitizeCustomHtml } from './html-sanitizer';

describe('sanitizeCustomHtml', () => {
  it('removes script, iframe, inline handlers, and javascript URIs', () => {
    const dirty = `
      <div onclick="alert(1)" class="box">
        <h2>Hello</h2>
        <script>alert('xss')</script>
        <iframe src="https://evil.com"></iframe>
        <a href="javascript:alert(2)">Click</a>
      </div>
    `;
    const clean = sanitizeCustomHtml(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('<h2>Hello</h2>');
  });
});
