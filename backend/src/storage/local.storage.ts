import { Injectable } from '@nestjs/common';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'fs';
import { extname, join } from 'path';
import { IStorageProvider, UploadResult } from './storage.interface';

@Injectable()
export class LocalStorageProvider implements IStorageProvider {
  private readonly uploadRoot = join(process.cwd(), 'uploads');

  constructor() {
    if (!existsSync(this.uploadRoot)) {
      mkdirSync(this.uploadRoot, { recursive: true });
    }
  }

  async upload(
    buffer: Buffer,
    originalName: string,
    _mimeType: string,
    folder?: string,
  ): Promise<UploadResult> {
    const ext = extname(originalName).toLowerCase();
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    const safeFolder = folder ? folder.replace(/[^a-zA-Z0-9_-]/g, '') : '';
    const dir = safeFolder ? join(this.uploadRoot, safeFolder) : this.uploadRoot;
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    const relativeKey = safeFolder ? `${safeFolder}/${unique}` : unique;
    writeFileSync(join(this.uploadRoot, relativeKey), buffer);

    return {
      url: `/resources/${relativeKey}`,
      publicId: relativeKey,
      storedFilename: unique,
    };
  }

  async delete(publicId: string): Promise<void> {
    if (!publicId) return;
    const filePath = join(this.uploadRoot, publicId);
    if (existsSync(filePath)) unlinkSync(filePath);
  }
}
