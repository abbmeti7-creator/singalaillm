import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../storage/storage.interface';
import { StorageModule } from '../storage/storage.module';
import { AI_PROVIDER } from './ai-provider.interface';
import { CompatRetrieverService } from './compat/compat-retriever.service';
import { PdfPageRendererService } from './compat/pdf-page-renderer.service';
import { VisionExtractorService } from './compat/vision-extractor.service';
import { MockAiProvider } from './providers/mock-ai.provider';
import { OpenAiCompatProvider } from './providers/openai-compat.provider';
import { OpenAiProvider } from './providers/openai.provider';

@Module({
  imports: [StorageModule],
  providers: [
    MockAiProvider,
    PdfPageRendererService,
    VisionExtractorService,
    CompatRetrieverService,
    {
      provide: AI_PROVIDER,
      inject: [
        ConfigService,
        MockAiProvider,
        STORAGE_SERVICE,
        PdfPageRendererService,
        VisionExtractorService,
        CompatRetrieverService,
      ],
      useFactory: (
        configService: ConfigService,
        mockAiProvider: MockAiProvider,
        storageService: StorageService,
        pageRenderer: PdfPageRendererService,
        visionExtractor: VisionExtractorService,
        retriever: CompatRetrieverService,
      ) => {
        const provider = configService.get<string>('ai.provider') ?? 'mock';
        if (provider === 'openai') {
          return new OpenAiProvider(configService);
        }
        if (provider === 'openai_compat') {
          return new OpenAiCompatProvider(
            configService,
            storageService,
            pageRenderer,
            visionExtractor,
            retriever,
          );
        }
        return mockAiProvider;
      },
    },
  ],
  exports: [AI_PROVIDER],
})
export class AiModule {}
