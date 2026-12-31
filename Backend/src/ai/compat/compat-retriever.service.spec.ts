import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { CompatRetrieverService } from './compat-retriever.service';
import { CompatChunk, CompatDocumentIndex } from './pdf-chunker.util';
import { normalizePersianForSearch } from './persian-text.util';

function makeChunk(
  page: number,
  text: string,
  embedding?: number[],
): CompatChunk {
  return {
    id: `p${page}-c1`,
    page,
    chunkIndex: 1,
    text,
    normalizedText: normalizePersianForSearch(text),
    imageKey: `src_p${page}.jpg`,
    embedding,
  };
}

function makeIndex(
  chunks: CompatChunk[],
  overrides?: Partial<CompatDocumentIndex>,
): CompatDocumentIndex {
  return {
    version: 1,
    provider: 'openai_compat',
    sourceId: 'compat_test',
    fileName: 'fourier.pdf',
    pageCount: chunks.length,
    failedPages: [],
    embeddingModel: 'text-embedding-3-small',
    createdAt: '2026-12-28T00:00:00.000Z',
    chunks,
    ...overrides,
  };
}

describe('CompatRetrieverService', () => {
  const configService = {
    get: jest.fn((key: string) =>
      key === 'ai.openaiEmbeddingModel' ? 'text-embedding-3-small' : undefined,
    ),
  } as unknown as ConfigService;

  const retriever = new CompatRetrieverService(configService);

  it('ranks chunks using embedding cosine similarity + hybrid lexical boost', async () => {
    const chunks = [
      makeChunk(1, 'معرفی درس سیگنال‌ها و سیستم‌ها', [1, 0, 0]),
      makeChunk(2, 'خاصیت جابجایی زمانی تبدیل فوریه پیوسته', [0, 1, 0]),
      makeChunk(3, 'قضیه پارسوال و انرژی سیگنال', [0, 0, 1]),
    ];
    const index = makeIndex(chunks);

    const mockClient = {
      embeddings: {
        create: jest.fn().mockResolvedValue({
          data: [{ index: 0, embedding: [0, 0.99, 0.05] }],
        }),
      },
    } as unknown as OpenAI;

    const result = await retriever.retrieve(
      mockClient,
      index,
      'جابجایی زمانی در تبدیل فوریه چیست؟',
      [],
      { topK: 2 },
    );

    expect(result.mode).toBe('embedding');
    expect(result.chunks[0].id).toBe('p2-c1');
    expect(result.coveredPages).toContain(2);
  });

  it('falls back to normalized Persian lexical retrieval when query embeddings fail', async () => {
    const chunks = [
      makeChunk(1, 'مقدمه سیگنال‌های انرژی و توان', [1, 0]),
      makeChunk(4, 'تبديل فوريه پيوسته و قضيه كانولوشن', [0, 1]),
    ];
    const index = makeIndex(chunks);

    const mockClient = {
      embeddings: {
        create: jest
          .fn()
          .mockRejectedValue(new Error('Embedding endpoint down')),
      },
    } as unknown as OpenAI;

    const result = await retriever.retrieve(
      mockClient,
      index,
      'قضیه کانولوشن در تبدیل فوریه',
      [],
      { topK: 2 },
    );

    expect(result.mode).toBe('lexical');
    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0].page).toBe(4);
  });

  it('includes recent conversation history in retrieval query for follow-up turns', () => {
    const query = retriever.buildRetrievalQuery(
      'مرحله دوم را بیشتر توضیح بده',
      [
        { role: 'user', content: 'تبدیل فوریه پالس مستطیلی را حساب کن' },
        { role: 'assistant', content: 'مرحله اول: انتگرال فوریه...' },
      ],
    );

    expect(query).toContain('مرحله دوم را بیشتر توضیح بده');
    expect(query).toContain('تبدیل فوریه پالس مستطیلی');
  });

  it('covers all chapter pages for summary requests and discloses failed pages or truncation', async () => {
    const chunks = [
      makeChunk(1, 'صفحه یک: مقدمه فوریه'),
      makeChunk(2, 'صفحه دو: خواص خطی بودن'),
      makeChunk(4, 'صفحه چهار: قضیه پارسوال'),
    ];
    const index = makeIndex(chunks, {
      pageCount: 4,
      failedPages: [{ page: 3, reason: 'Vision timeout' }],
      embeddingModel: null,
    });

    const mockClient = {} as OpenAI;

    const fullResult = await retriever.retrieve(
      mockClient,
      index,
      'خلاصه کل فصل را بگو',
      [],
    );

    expect(fullResult.mode).toBe('summary');
    expect(fullResult.isSummaryRequest).toBe(true);
    expect(fullResult.chunks).toHaveLength(3);
    expect(fullResult.coverageLimited).toBe(true);
    expect(fullResult.coverageNote).toContain('3');

    // Tight budget forces sampling and reports page coverage limit
    const tightResult = await retriever.retrieve(
      mockClient,
      index,
      'خلاصه کل فصل را بگو',
      [],
      { maxSummaryChars: 30 },
    );
    expect(tightResult.coverageLimited).toBe(true);
    expect(tightResult.coverageNote).toContain('حجم بالای فایل');
  });
});
