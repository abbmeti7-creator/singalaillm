import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';
import { StorageService } from './storage.interface';

@Injectable()
export class LocalStorageService implements StorageService {
  private readonly baseDir: string;

  constructor(private readonly configService: ConfigService) {
    this.baseDir = path.resolve(
      this.configService.get<string>('files.storageLocalDir') ?? './storage',
    );
  }

  private resolveSafePath(key: string): string {
    const normalizedKey = path.basename(key);
    const targetPath = path.resolve(this.baseDir, normalizedKey);
    if (!targetPath.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid storage key path');
    }
    return targetPath;
  }

  async save(key: string, buffer: Buffer): Promise<void> {
    await fs.mkdir(this.baseDir, { recursive: true });
    const targetPath = this.resolveSafePath(key);
    await fs.writeFile(targetPath, buffer);
  }

  async read(key: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(key);
    return fs.readFile(targetPath);
  }

  async delete(key: string): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    await fs.rm(targetPath, { force: true });
  }
}
