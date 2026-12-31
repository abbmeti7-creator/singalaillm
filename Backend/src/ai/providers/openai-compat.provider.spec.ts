import { HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { StorageService } from '../../storage/storage.interface';
import { isVectorStoreCompatibleWithProvider } from '../ai-provider.interface';
import { CompatRetrieverService } from '../compat/compat-retriever.service';
import { CompatChunk, CompatDocumentIndex } from '../compat/pdf-chunker.util';
import { PdfPageRendererService } from '../compat/pdf-page-renderer.service';
import { VisionExtractorService } from '../compat/vision-extractor.service';
import { OpenAiCompatProvider } from './openai-compat.provider';

describe('OpenAiCompatProvider & provider compatibility', () => {
  const chunkP5: CompatChunk = {
    id: 'p5-c1',
    page: 5,
    chunkIndex: 1,
    text: 'تبدیل فوریه سیگنال‌های غیرمتناوب را به حوزه فرکانس می‌برد.',
    normalizedText: 'تبدیل فوریه سیگنال های غیرمتناوب را به حوزه فرکانس می برد',
    imageKey: 'compat_abc_p5.jpg',
  };

  const chunkP8: CompatChunk = {
    id: 'p8-c1',
    page: 8,
    chunkIndex: 1,
    text: 'خاصیت جابجایی زمانی باعث ضرب در نمایی مختلط می‌شود.',
    normalizedText: 'خاصیت جابجایی زمانی باعث ضرب در نمایی مختلط می شود',
    imageKey: null,
  };

  const sampleIndex: CompatDocumentIndex = {
    version: 1,
    provider: 'openai_compat',
    sourceId: 'compat_abc',
    fileName: 'ch4-fourier.pdf',
    pageCount: 10,
    failedPages: [{ page: 9, reason: 'Vision error' }],
    embeddingModel: 'text-embedding-3-small',
    createdAt: '2026-12-28T00:00:00.000Z',
    chunks: [chunkP5, chunkP8],
  };

  let storage: jest.Mocked<StorageService>;
  let retriever: jest.Mocked<
    Pick<CompatRetrieverService, 'retrieve' | 'embedChunks'>
  >;
  let provider: OpenAiCompatProvider;

  beforeEach(() => {
    const config = {
      getOrThrow: jest.fn((key: string) => {
        if (key === 'ai.openaiApiKey') return 'test-key';
        if (key === 'ai.openaiModel') return 'gpt-4.1-mini';
        throw new Error(`Missing key ${key}`);
      }),
      get: jest.fn((key: string) => {
        if (key === 'ai.openaiBaseUrl') return 'https://api.gapgpt.ir/v1';
        if (key === 'ai.maxContextImages') return 3;
        if (key === 'ai.visionDetail') return 'auto';
        return undefined;
      }),
    } as unknown as ConfigService;

    storage = {
      save: jest.fn().mockResolvedValue(undefined),
      read: jest.fn(),
      delete: jest.fn().mockResolvedValue(undefined),
    };

    retriever = {
      retrieve: jest.fn(),
      embedChunks: jest.fn(),
    };

    provider = new OpenAiCompatProvider(
      config,
      storage,
      {} as PdfPageRendererService,
      {} as VisionExtractorService,
      retriever as unknown as CompatRetrieverService,
    );
  });

  it('verifies provider vectorStoreId compatibility across mock, openai_compat, and openai', () => {
    expect(isVectorStoreCompatibleWithProvider('mock', 'mock_vs_123')).toBe(
      true,
    );
    expect(isVectorStoreCompatibleWithProvider('mock', 'compat_vs_123')).toBe(
      false,
    );
    expect(
      isVectorStoreCompatibleWithProvider('openai_compat', 'compat_vs_123'),
    ).toBe(true);
    expect(
      isVectorStoreCompatibleWithProvider('openai_compat', 'mock_vs_123'),
    ).toBe(false);
    expect(isVectorStoreCompatibleWithProvider('openai', 'vs_abc123')).toBe(
      true,
    );
    expect(isVectorStoreCompatibleWithProvider('openai', 'compat_vs_123')).toBe(
      false,
    );
    expect(isVectorStoreCompatibleWithProvider('openai_compat', null)).toBe(
      false,
    );
  });

  it('builds citations strictly from server-verified chunks and discards hallucinated IDs', () => {
    const allowed = new Map<string, CompatChunk>([
      [chunkP5.id, chunkP5],
      [chunkP8.id, chunkP8],
    ]);

    const citations = provider.buildVerifiedCitations(
      ['p5-c1', 'p99-c1', 'chunk:p5-c1', 'p8-c1'],
      allowed,
      sampleIndex,
    );

    expect(citations).toHaveLength(2);
    expect(citations[0]).toEqual({
      fileId: 'compat_abc',
      fileName: 'ch4-fourier.pdf',
      quote: chunkP5.text,
      page: 5,
    });
    expect(citations[1].page).toBe(8);
  });

  it('returns empty citations when model returns invalid JSON or empty usedChunkIds', () => {
    const parsed = provider.parseStructuredReply('پاسخ متنی بدون قالب JSON');
    expect(parsed.answer).toBe('پاسخ متنی بدون قالب JSON');
    expect(parsed.usedChunkIds).toEqual([]);

    const allowed = new Map<string, CompatChunk>([[chunkP5.id, chunkP5]]);
    expect(
      provider.buildVerifiedCitations(
        parsed.usedChunkIds,
        allowed,
        sampleIndex,
      ),
    ).toEqual([]);
  });

  it('throws 409 FILE_PROVIDER_MISMATCH when vectorStoreId belongs to another provider', async () => {
    await expect(
      provider.generateReply({
        vectorStoreId: 'mock_vs_old',
        fileName: 'ch4-fourier.pdf',
        history: [],
        userMessage: 'تبدیل فوریه چیست؟',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.FILE_PROVIDER_MISMATCH,
      httpStatus: HttpStatus.CONFLICT,
    });
  });

  it('attaches relevant page images, verifies citations, and discloses failedPages in generateReply', async () => {
    storage.read.mockImplementation((key: string) => {
      if (key === 'compat_vs_abc.json') {
        return Promise.resolve(
          Buffer.from(JSON.stringify(sampleIndex), 'utf8'),
        );
      }
      if (key === 'compat_abc_p5.jpg') {
        return Promise.resolve(Buffer.from('fake-jpeg-bytes'));
      }
      return Promise.reject(new Error('not found'));
    });

    retriever.retrieve.mockResolvedValueOnce({
      chunks: [chunkP5],
      mode: 'embedding',
      isSummaryRequest: false,
      coveredPages: [5],
      totalPages: 10,
      coverageLimited: true,
      coverageNote: 'تبدیل بینایی صفحه‌های 9 با خطا مواجه شده است.',
    });

    type ChatPayload = {
      messages: Array<{ role: string; content: unknown }>;
    };
    const createMock = jest
      .fn<Promise<unknown>, [ChatPayload]>()
      .mockResolvedValueOnce({
        id: 'chatcmpl-1',
        model: 'gpt-4.1-mini',
        choices: [
          {
            message: {
              content: JSON.stringify({
                answer: 'پاسخ مستند درباره تبدیل فوریه.',
                usedChunkIds: ['p5-c1', 'p404-c1'],
              }),
            },
          },
        ],
      });

    (
      provider as unknown as {
        client: { chat: { completions: { create: jest.Mock } } };
      }
    ).client = {
      chat: { completions: { create: createMock } },
    };

    const result = await provider.generateReply({
      vectorStoreId: 'compat_vs_abc',
      fileName: 'ch4-fourier.pdf',
      history: [],
      userMessage: 'تبدیل فوریه چیست؟',
    });

    expect(result.citations).toEqual([
      {
        fileId: 'compat_abc',
        fileName: 'ch4-fourier.pdf',
        quote: chunkP5.text,
        page: 5,
      },
    ]);
    expect(result.content).toContain('پاسخ مستند درباره تبدیل فوریه.');
    expect(result.content).toContain('صفحه‌های 9');

    // Verify page 5 image was sent alongside text context
    const sentPayload = createMock.mock.calls[0][0];
    const userMsg = sentPayload.messages[sentPayload.messages.length - 1];
    expect(Array.isArray(userMsg.content)).toBe(true);
    const parts = userMsg.content as Array<{ type: string }>;
    expect(parts.some((p) => p.type === 'image_url')).toBe(true);
  });
});
