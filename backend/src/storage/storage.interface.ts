export interface UploadResult {
  url: string;
  publicId: string;
  storedFilename: string;
}

export interface IStorageProvider {
  upload(buffer: Buffer, originalName: string, mimeType: string, folder?: string): Promise<UploadResult>;
  delete(publicId: string): Promise<void>;
}
