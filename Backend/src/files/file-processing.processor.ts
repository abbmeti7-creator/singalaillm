import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Job } from 'bullmq';
import { Repository } from 'typeorm';
import { AI_PROVIDER, type AiProvider } from '../ai/ai-provider.interface';
import { FileEntity, FileStatus } from '../database/entities/file.entity';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../storage/storage.interface';

export interface FileProcessingJobData {
  fileId: string;
}

@Processor('file-processing')
export class FileProcessingProcessor extends WorkerHost {
  private readonly logger = new Logger(FileProcessingProcessor.name);

  constructor(
    @InjectRepository(FileEntity)
    private readonly fileRepo: Repository<FileEntity>,
    @Inject(STORAGE_SERVICE)
    private readonly storageService: StorageService,
    @Inject(AI_PROVIDER)
    private readonly aiProvider: AiProvider,
  ) {
    super();
  }

  async process(job: Job<FileProcessingJobData>): Promise<void> {
    const { fileId } = job.data;
    const file = await this.fileRepo.findOne({ where: { id: fileId } });

    if (!file) {
      this.logger.warn(`Skipping processing for missing file ${fileId}`);
      return;
    }

    try {
      const buffer = await this.storageService.read(file.storageKey);
      const prepared = await this.aiProvider.prepareSource({
        buffer,
        fileName: file.originalName,
      });

      await this.fileRepo.update(
        { id: file.id },
        {
          providerFileId: prepared.providerFileId,
          providerVectorStoreId: prepared.providerVectorStoreId,
          status: FileStatus.READY,
          errorMessage: null,
        },
      );
    } catch (error) {
      const maxAttempts = job.opts.attempts ?? 1;
      const isFinalAttempt = job.attemptsMade + 1 >= maxAttempts;

      this.logger.error(
        `File processing failed for ${fileId} (attempt ${job.attemptsMade + 1}/${maxAttempts})`,
        error instanceof Error ? error.stack : undefined,
      );

      if (isFinalAttempt) {
        await this.fileRepo.update(
          { id: file.id },
          {
            status: FileStatus.FAILED,
            errorMessage:
              'پردازش فایل PDF با خطا مواجه شد. می‌توانید دوباره تلاش کنید.',
          },
        );
      }

      throw error;
    }
  }
}
