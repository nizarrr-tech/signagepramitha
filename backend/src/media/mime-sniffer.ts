export interface SniffedMedia {
  mimeType: string;
  type: 'IMAGE' | 'VIDEO' | 'PDF';
  ext: string;
  width?: number;
  height?: number;
}

export function sniffMediaBuffer(buffer: Buffer): SniffedMedia | null {
  if (!buffer || buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A + IHDR width/height at bytes 16..23
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    const width = buffer.length >= 24 ? buffer.readUInt32BE(16) : undefined;
    const height = buffer.length >= 24 ? buffer.readUInt32BE(20) : undefined;
    return { mimeType: 'image/png', type: 'IMAGE', ext: '.png', width, height };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', type: 'IMAGE', ext: '.jpg' };
  }

  // GIF: GIF87a / GIF89a
  const head6 = buffer.subarray(0, 6).toString('ascii');
  if (head6 === 'GIF87a' || head6 === 'GIF89a') {
    const width = buffer.readUInt16LE(6);
    const height = buffer.readUInt16LE(8);
    return { mimeType: 'image/gif', type: 'IMAGE', ext: '.gif', width, height };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', type: 'IMAGE', ext: '.webp' };
  }

  // BMP: BM
  if (buffer[0] === 0x42 && buffer[1] === 0x4d) {
    return { mimeType: 'image/bmp', type: 'IMAGE', ext: '.bmp' };
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mimeType: 'application/pdf', type: 'PDF', ext: '.pdf' };
  }

  // MP4 / MOV: ....ftyp
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand.startsWith('qt')) {
      return { mimeType: 'video/quicktime', type: 'VIDEO', ext: '.mov' };
    }
    return { mimeType: 'video/mp4', type: 'VIDEO', ext: '.mp4' };
  }

  // WebM: 1A 45 DF A3 (EBML)
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return { mimeType: 'video/webm', type: 'VIDEO', ext: '.webm' };
  }

  return null;
}
