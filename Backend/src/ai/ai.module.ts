import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageModule } from '../storage/storage.module';
import { AI_PROVIDER } from './ai-provider.interface';
import { MockAiProvider } from './providers/mock-ai.provider';
import { OpenAiProvider } from './providers/openai.provider';

@Module({
  imports: [StorageModule],
  providers: [
    MockAiProvider,
    {
      provide: AI_PROVIDER,
      inject: [ConfigService, MockAiProvider],
      useFactory: (
        configService: ConfigService,
        mockAiProvider: MockAiProvider,
      ) => {
        const provider = configService.get<string>('ai.provider') ?? 'mock';
        if (provider === 'openai') {
          return new OpenAiProvider(configService);
        }
        return mockAiProvider;
      },
    },
  ],
  exports: [AI_PROVIDER],
})
export class AiModule {}
