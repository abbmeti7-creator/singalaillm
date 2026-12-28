import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI, { toFile } from 'openai';
import { AppError } from '../../common/errors/app.error';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import {
  AiProvider,
  Citation,
  GenerateReplyInput,
  GenerateReplyResult,
  PrepareSourceInput,
  PrepareSourceResult,
} from '../ai-provider.interface';
import { TUTOR_SYSTEM_PROMPT } from '../prompts/tutor.prompt';

const VECTOR_STORE_POLL_INTERVAL_MS = 2000;
const VECTOR_STORE_POLL_TIMEOUT_MS = 10 * 60 * 1000;

@Injectable()
export class OpenAiProvider implements AiProvider {
  private readonly logger = new Logger(OpenAiProvider.name);
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly enableCodeInterpreter: boolean;
  private readonly vectorStoreTtlDays: number;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.getOrThrow<string>('ai.openaiApiKey');
    const baseURL = this.configService.get<string>('ai.openaiBaseUrl')?.trim();
    const timeout =
      this.configService.get<number>('ai.openaiTimeoutMs') ?? 120000;
    const maxRetries =
      this.configService.get<number>('ai.openaiMaxRetries') ?? 2;

    this.model = this.configService.getOrThrow<string>('ai.openaiModel');
    this.enableCodeInterpreter =
      this.configService.get<boolean>('ai.enableCodeInterpreter') ?? true;
    this.vectorStoreTtlDays =
      this.configService.get<number>('ai.vectorStoreTtlDays') ?? 30;

    this.client = new OpenAI({
      apiKey,
      ...(baseURL ? { baseURL } : {}),
      timeout,
      maxRetries,
    });
  }

  async prepareSource(input: PrepareSourceInput): Promise<PrepareSourceResult> {
    try {
      const uploadable = await toFile(input.buffer, input.fileName, {
        type: 'application/pdf',
      });

      const uploadedFile = await this.client.files.create({
        file: uploadable,
        purpose: 'assistants',
      });

      const vectorStore = await this.client.vectorStores.create({
        name: `signals_${input.fileName.slice(0, 60)}`,
        file_ids: [uploadedFile.id],
        expires_after: {
          anchor: 'last_active_at',
          days: this.vectorStoreTtlDays,
        },
      });

      await this.waitForVectorStoreFile(vectorStore.id, uploadedFile.id);

      return {
        providerFileId: uploadedFile.id,
        providerVectorStoreId: vectorStore.id,
      };
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async generateReply(input: GenerateReplyInput): Promise<GenerateReplyResult> {
    try {
      const tools: OpenAI.Responses.Tool[] = [
        {
          type: 'file_search',
          vector_store_ids: [input.vectorStoreId],
        },
      ];

      if (this.enableCodeInterpreter) {
        tools.push({
          type: 'code_interpreter',
          container: { type: 'auto' },
        });
      }

      const conversationInput: OpenAI.Responses.ResponseInput = [
        ...input.history.map((item) => ({
          role: item.role,
          content: item.content,
        })),
        {
          role: 'user' as const,
          content: input.userMessage,
        },
      ];

      const response = await this.client.responses.create({
        model: this.model,
        instructions: TUTOR_SYSTEM_PROMPT,
        input: conversationInput,
        tools,
        include: ['file_search_call.results'],
      });

      const citations = this.extractCitations(response, input.fileName);

      return {
        content: response.output_text ?? '',
        citations,
        model: response.model ?? this.model,
        providerResponseId: response.id,
      };
    } catch (error) {
      throw this.mapError(error);
    }
  }

  private async waitForVectorStoreFile(
    vectorStoreId: string,
    fileId: string,
  ): Promise<void> {
    const deadline = Date.now() + VECTOR_STORE_POLL_TIMEOUT_MS;

    while (Date.now() < deadline) {
      const vsFile = await this.client.vectorStores.files.retrieve(fileId, {
        vector_store_id: vectorStoreId,
      });

      if (vsFile.status === 'completed') {
        return;
      }

      if (vsFile.status === 'failed' || vsFile.status === 'cancelled') {
        throw new AppError(
          ErrorCode.AI_PROVIDER_ERROR,
          HttpStatus.BAD_GATEWAY,
          'پردازش فایل در سرویس هوش مصنوعی ناموفق بود.',
        );
      }

      await new Promise((resolve) =>
        setTimeout(resolve, VECTOR_STORE_POLL_INTERVAL_MS),
      );
    }

    throw new AppError(
      ErrorCode.AI_TIMEOUT,
      HttpStatus.GATEWAY_TIMEOUT,
      'زمان پردازش فایل در سرویس هوش مصنوعی به پایان رسید.',
    );
  }

  private extractCitations(
    response: OpenAI.Responses.Response,
    fallbackFileName: string,
  ): Citation[] {
    const snippetByFileId = new Map<string, string>();
    const citationsByKey = new Map<string, Citation>();

    const outputs = response.output ?? [];
    for (const item of outputs) {
      if (item.type === 'file_search_call' && Array.isArray(item.results)) {
        for (const result of item.results) {
          if (
            result.file_id &&
            result.text &&
            !snippetByFileId.has(result.file_id)
          ) {
            snippetByFileId.set(
              result.file_id,
              result.text.trim().slice(0, 300),
            );
          }
        }
      }
    }

    for (const item of outputs) {
      if (item.type !== 'message' || !Array.isArray(item.content)) {
        continue;
      }
      for (const part of item.content) {
        if (part.type !== 'output_text' || !Array.isArray(part.annotations)) {
          continue;
        }
        for (const annotation of part.annotations) {
          if (annotation.type !== 'file_citation') {
            continue;
          }
          const fileId = annotation.file_id ?? null;
          const fileName = annotation.filename ?? fallbackFileName;
          const dedupeKey = fileId ?? fileName;
          if (!citationsByKey.has(dedupeKey)) {
            citationsByKey.set(dedupeKey, {
              fileId,
              fileName,
              quote: fileId ? (snippetByFileId.get(fileId) ?? null) : null,
              page: null,
            });
          }
        }
      }
    }

    return Array.from(citationsByKey.values());
  }

  private mapError(error: unknown): AppError {
    if (error instanceof AppError) {
      return error;
    }

    if (
      error instanceof OpenAI.APIConnectionTimeoutError ||
      error instanceof OpenAI.APIConnectionError
    ) {
      this.logger.warn(`OpenAI timeout/connection error: ${error.message}`);
      return new AppError(
        ErrorCode.AI_TIMEOUT,
        HttpStatus.GATEWAY_TIMEOUT,
        'پاسخ‌دهی سرویس هوش مصنوعی با تاخیر مواجه شد. لطفاً دوباره تلاش کنید.',
      );
    }

    const message = error instanceof Error ? error.message : 'Unknown error';
    this.logger.error(`OpenAI provider error: ${message}`);
    return new AppError(
      ErrorCode.AI_PROVIDER_ERROR,
      HttpStatus.BAD_GATEWAY,
      'ارتباط با سرویس هوش مصنوعی با خطا مواجه شد. لطفاً دوباره تلاش کنید.',
    );
  }
}
