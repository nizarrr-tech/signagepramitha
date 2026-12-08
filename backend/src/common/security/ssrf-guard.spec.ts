import { assertSafePublicUrl, isPrivateOrReservedIp } from './ssrf-guard';

describe('ssrf-guard', () => {
  it('flags private, loopback, and metadata IPs', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.5')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.5.1')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.10')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
  });

  it('rejects non-http schemes, localhost, and metadata URLs', async () => {
    await expect(assertSafePublicUrl('file:///etc/passwd')).rejects.toThrow();
    await expect(assertSafePublicUrl('http://localhost:3001/health')).rejects.toThrow();
    await expect(assertSafePublicUrl('http://169.254.169.254/latest/meta-data')).rejects.toThrow();
    await expect(assertSafePublicUrl('http://127.0.0.1:8080')).rejects.toThrow();
  });

  it('allows public IPv4 HTTPS URLs', async () => {
    const parsed = await assertSafePublicUrl('https://8.8.8.8/dns-query');
    expect(parsed.hostname).toBe('8.8.8.8');
  });
});
