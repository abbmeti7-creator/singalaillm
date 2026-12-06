import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { memoryStorage } from 'multer';
import { AiModule } from '../ai/ai.module';
import { FileEntity } from '../database/entities/file.entity';
import { StorageModule } from '../storage/storage.module';
import { FileProcessingProcessor } from './file-processing.processor';
import { FilesController } from './files.controller';
import { FILE_PROCESSING_QUEUE, FilesService } from './files.service';
import { PdfValidator } from './pdf.validator';

@Module({
  imports: [
    TypeOrmModule.forFeature([FileEntity]),
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const maxMb = configService.get<number>('files.maxFileSizeMb') ?? 50;
        return {
          storage: memoryStorage(),
          limits: {
            fileSize: maxMb * 1024 * 1024,
            files: 1,
          },
        };
      },
    }),
    BullModule.registerQueue({
      name: FILE_PROCESSING_QUEUE,
    }),
    StorageModule,
    AiModule,
  ],
  controllers: [FilesController],
  providers: [FilesService, PdfValidator, FileProcessingProcessor],
  exports: [FilesService],
})
export class FilesModule {}
