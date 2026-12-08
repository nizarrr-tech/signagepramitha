import { sniffMediaBuffer } from './mime-sniffer';

describe('sniffMediaBuffer', () => {
  it('detects PNG and reads width/height', () => {
    const buf = Buffer.alloc(24);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
    buf.writeUInt32BE(1920, 16);
    buf.writeUInt32BE(1080, 20);
    const res = sniffMediaBuffer(buf);
    expect(res).toEqual({ mimeType: 'image/png', type: 'IMAGE', ext: '.png', width: 1920, height: 1080 });
  });

  it('detects JPEG and PDF', () => {
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(sniffMediaBuffer(jpg)?.mimeType).toBe('image/jpeg');

    const pdf = Buffer.from('%PDF-1.7\nhello world');
    expect(sniffMediaBuffer(pdf)).toEqual({ mimeType: 'application/pdf', type: 'PDF', ext: '.pdf' });
  });

  it('rejects plain text pretending to be an image', () => {
    const fake = Buffer.from('not really a png file at all');
    expect(sniffMediaBuffer(fake)).toBeNull();
  });
});
