import { Injectable, Logger } from '@nestjs/common';
import { IStorageProvider, UploadResult } from './storage.interface';
import { LocalStorageProvider } from './local.storage';
import { S3StorageProvider } from './s3.storage';

@Injectable()
export class StorageService implements IStorageProvider {
  private readonly logger = new Logger('StorageService');
  private readonly provider: IStorageProvider;

  constructor(
    private readonly local: LocalStorageProvider,
    private readonly s3: S3StorageProvider,
  ) {
    const mode = (process.env.STORAGE_PROVIDER || 'local').toLowerCase();
    this.provider = mode === 's3' ? this.s3 : this.local;
    this.logger.log(`Storage provider initialized: ${mode}`);
  }

  upload(buffer: Buffer, originalName: string, mimeType: string, folder?: string): Promise<UploadResult> {
    return this.provider.upload(buffer, originalName, mimeType, folder);
  }

  delete(publicId: string): Promise<void> {
    return this.provider.delete(publicId);
  }
}
