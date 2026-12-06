export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');

export interface StorageService {
  save(key: string, buffer: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}
