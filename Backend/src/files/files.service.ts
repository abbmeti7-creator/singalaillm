import { InjectQueue } from '@nestjs/bullmq';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { createHash, randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import {
  type AiProviderType,
  isVectorStoreCompatibleWithProvider,
} from '../ai/ai-provider.interface';
import { AppError } from '../common/errors/app.error';
import { ErrorCode } from '../common/errors/error-codes.enum';
import { FileEntity, FileStatus } from '../database/entities/file.entity';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../storage/storage.interface';
import { FileStatusResponseDto } from './dto/file-status-response.dto';
import { ListFilesQueryDto } from './dto/list-files-query.dto';
import { ListFilesResponseDto } from './dto/list-files-response.dto';
import { UploadFileResponseDto } from './dto/upload-file-response.dto';
import { FileProcessingJobData } from './file-processing.processor';
import { restorePdfFilename } from './pdf-filename';
import { PdfValidator } from './pdf.validator';

export const FILE_PROCESSING_QUEUE = 'file-processing';

export interface FileContentResult {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}

@Injectable()
export class FilesService {
  private readonly aiProviderType: AiProviderType;

  constructor(
    @InjectRepository(FileEntity)
    private readonly fileRepo: Repository<FileEntity>,
    @Inject(STORAGE_SERVICE)
    private readonly storageService: StorageService,
    @InjectQueue(FILE_PROCESSING_QUEUE)
    private readonly fileQueue: Queue<FileProcessingJobData>,
    private readonly pdfValidator: PdfValidator,
    private readonly configService: ConfigService,
  ) {
    this.aiProviderType =
      this.configService.get<AiProviderType>('ai.provider') ?? 'mock';
  }

  async uploadFile(
    ownerUserId: string,
    sessionId: string,
    file: Express.Multer.File | undefined,
  ): Promise<UploadFileResponseDto> {
    this.pdfValidator.validate(file);
    const validFile = file!;

    const sha256 = createHash('sha256').update(validFile.buffer).digest('hex');
    const storageKey = `${randomUUID()}.pdf`;
    const originalName = restorePdfFilename(
      validFile.originalname || 'document.pdf',
    )
      .trim()
      .slice(0, 255);

    await this.storageService.save(storageKey, validFile.buffer);

    const entity = this.fileRepo.create({
      ownerUserId,
      sessionId,
      originalName,
      mimeType: validFile.mimetype || 'application/pdf',
      sizeBytes: validFile.buffer.length,
      sha256,
      storageKey,
      status: FileStatus.PROCESSING,
      errorMessage: null,
    });

    const saved = await this.fileRepo.save(entity);
    await this.enqueueProcessing(saved.id);

    return {
      fileId: saved.id,
      fileName: saved.originalName,
      status: saved.status,
    };
  }

  async listFiles(
    ownerUserId: string,
    query: ListFilesQueryDto,
  ): Promise<ListFilesResponseDto> {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;

    const [rows, total] = await this.fileRepo.findAndCount({
      where: { ownerUserId },
      order: { createdAt: 'DESC' },
      take: limit,
      skip: offset,
    });

    return {
      items: rows.map((file) => this.toFileStatusDto(file)),
      total,
      limit,
      offset,
    };
  }

  async getFileStatus(
    ownerUserId: string,
    fileId: string,
  ): Promise<FileStatusResponseDto> {
    const file = await this.fileRepo.findOne({
      where: { id: fileId, ownerUserId },
    });

    if (!file) {
      throw new AppError(
        ErrorCode.FILE_NOT_FOUND,
        HttpStatus.NOT_FOUND,
        'فایل درخواستی یافت نشد.',
      );
    }

    return this.toFileStatusDto(file);
  }

  async getFileContent(
    ownerUserId: string,
    fileId: string,
  ): Promise<FileContentResult> {
    const file = await this.fileRepo.findOne({
      where: { id: fileId, ownerUserId },
    });

    if (!file) {
      throw new AppError(
        ErrorCode.FILE_NOT_FOUND,
        HttpStatus.NOT_FOUND,
        'فایل درخواستی یافت نشد.',
      );
    }

    let buffer: Buffer;
    try {
      buffer = await this.storageService.read(file.storageKey);
    } catch (error) {
      const errCode =
        error && typeof error === 'object'
          ? (error as { code?: unknown }).code
          : undefined;
      if (errCode === 'ENOENT') {
        throw new AppError(
          ErrorCode.FILE_NOT_FOUND,
          HttpStatus.NOT_FOUND,
          'محتوای فایل درخواستی یافت نشد.',
        );
      }
      throw error;
    }

    return {
      buffer,
      fileName: restorePdfFilename(file.originalName),
      mimeType: 'application/pdf',
    };
  }

  async retryFile(
    ownerUserId: string,
    fileId: string,
  ): Promise<UploadFileResponseDto> {
    const file = await this.fileRepo.findOne({
      where: { id: fileId, ownerUserId },
    });

    if (!file) {
      throw new AppError(
        ErrorCode.FILE_NOT_FOUND,
        HttpStatus.NOT_FOUND,
        'فایل درخواستی یافت نشد.',
      );
    }

    const isProviderMismatched =
      file.status === FileStatus.READY &&
      !isVectorStoreCompatibleWithProvider(
        this.aiProviderType,
        file.providerVectorStoreId,
      );

    if (file.status !== FileStatus.FAILED && !isProviderMismatched) {
      throw new AppError(
        ErrorCode.FILE_NOT_READY,
        HttpStatus.CONFLICT,
        'تنها فایل‌های ناموفق یا فایل‌های پردازش‌شده با ارائه‌دهندهٔ دیگر قابل پردازش مجدد هستند.',
      );
    }

    file.status = FileStatus.PROCESSING;
    file.providerFileId = null;
    file.providerVectorStoreId = null;
    file.errorMessage = null;
    await this.fileRepo.save(file);

    await this.enqueueProcessing(file.id);

    return {
      fileId: file.id,
      fileName: restorePdfFilename(file.originalName),
      status: file.status,
    };
  }

  private toFileStatusDto(file: FileEntity): FileStatusResponseDto {
    return {
      fileId: file.id,
      fileName: restorePdfFilename(file.originalName),
      status: file.status,
      errorMessage: file.errorMessage,
      sizeBytes: file.sizeBytes,
      createdAt: file.createdAt.toISOString(),
    };
  }

  private async enqueueProcessing(fileId: string): Promise<void> {
    await this.fileQueue.add(
      'process-pdf',
      { fileId },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    );
  }
}
