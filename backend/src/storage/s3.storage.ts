import { Injectable, Logger } from '@nestjs/common';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { extname } from 'path';
import { IStorageProvider, UploadResult } from './storage.interface';

@Injectable()
export class S3StorageProvider implements IStorageProvider {
  private readonly logger = new Logger('S3StorageProvider');
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor() {
    const endpoint = process.env.S3_ENDPOINT;
    const region = process.env.S3_REGION || 'auto';
    this.bucket = process.env.S3_BUCKET || '';
    this.publicBaseUrl = (process.env.S3_PUBLIC_BASE_URL || '').replace(/\/+$/, '');

    this.client = new S3Client({
      region,
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
      },
    });
  }

  async upload(
    buffer: Buffer,
    originalName: string,
    mimeType: string,
    folder?: string,
  ): Promise<UploadResult> {
    if (!this.bucket) {
      throw new Error('S3_BUCKET environment variable is not configured');
    }
    const ext = extname(originalName).toLowerCase();
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    const safeFolder = folder ? folder.replace(/[^a-zA-Z0-9_/-]/g, '').replace(/^\/+|\/+$/g, '') : 'media';
    const key = `${safeFolder}/${unique}`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType || 'application/octet-stream',
      }),
    );

    const url = this.publicBaseUrl
      ? `${this.publicBaseUrl}/${key}`
      : `${(process.env.S3_ENDPOINT || '').replace(/\/+$/, '')}/${this.bucket}/${key}`;

    this.logger.log(`Uploaded to S3: ${key}`);
    return { url, publicId: key, storedFilename: unique };
  }

  async delete(publicId: string): Promise<void> {
    if (!publicId || !this.bucket) return;
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: publicId,
      }),
    );
  }
}
