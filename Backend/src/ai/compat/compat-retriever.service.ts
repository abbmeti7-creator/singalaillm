import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { HistoryMessage } from '../ai-provider.interface';
import { CompatChunk, CompatDocumentIndex } from './pdf-chunker.util';
import {
  isChapterSummaryRequest,
  normalizePersianForSearch,
  tokenizeForSearch,
} from './persian-text.util';

export interface RetrievalOptions {
  topK?: number;
  maxSummaryChars?: number;
}

export interface RetrievalResult {
  chunks: CompatChunk[];
  mode: 'summary' | 'embedding' | 'lexical';
  isSummaryRequest: boolean;
  coveredPages: number[];
  totalPages: number;
  coverageLimited: boolean;
  coverageNote: string | null;
}

const EMBEDDING_BATCH_SIZE = 32;
const DEFAULT_TOP_K = 8;
const DEFAULT_MAX_SUMMARY_CHARS = 48000;
const MIN_EMBEDDING_SCORE = 0.18;

@Injectable()
export class CompatRetrieverService {
  private readonly logger = new Logger(CompatRetrieverService.name);
  private readonly embeddingModel: string;

  constructor(private readonly configService: ConfigService) {
    this.embeddingModel =
      this.configService.get<string>('ai.openaiEmbeddingModel')?.trim() ||
      'text-embedding-3-small';
  }

  async embedChunks(
    client: OpenAI,
    chunks: CompatChunk[],
  ): Promise<{ embeddingModel: string | null; embeddedCount: number }> {
    if (!this.embeddingModel || chunks.length === 0) {
      return { embeddingModel: null, embeddedCount: 0 };
    }

    try {
      let embeddedCount = 0;

      for (let i = 0; i < chunks.length; i += EMBEDDING_BATCH_SIZE) {
        const batch = chunks.slice(i, i + EMBEDDING_BATCH_SIZE);
        const inputs = batch.map((c) => c.text.slice(0, 6000));

        const response = await client.embeddings.create({
          model: this.embeddingModel,
          input: inputs,
        });

        for (const item of response.data) {
          const target = batch[item.index];
          if (target && Array.isArray(item.embedding)) {
            target.embedding = item.embedding;
            embeddedCount += 1;
          }
        }
      }

      if (embeddedCount === 0) {
        return { embeddingModel: null, embeddedCount: 0 };
      }

      return { embeddingModel: this.embeddingModel, embeddedCount };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Embedding generation failed (${this.embeddingModel}); falling back to lexical search: ${msg}`,
      );
      for (const chunk of chunks) {
        delete chunk.embedding;
      }
      return { embeddingModel: null, embeddedCount: 0 };
    }
  }

  buildRetrievalQuery(userMessage: string, history: HistoryMessage[]): string {
    const trimmedUser = userMessage.trim();
    if (history.length === 0) {
      return trimmedUser;
    }

    const recentContext = history
      .slice(-4)
      .map((msg) => msg.content.trim().slice(0, 300))
      .filter((text) => text.length > 0)
      .join('\n');

    if (!recentContext) {
      return trimmedUser;
    }

    return `${trimmedUser}\n\nزمینه گفتگوی اخیر:\n${recentContext}`;
  }

  async retrieve(
    client: OpenAI,
    index: CompatDocumentIndex,
    userMessage: string,
    history: HistoryMessage[],
    options?: RetrievalOptions,
  ): Promise<RetrievalResult> {
    const topK = options?.topK ?? DEFAULT_TOP_K;
    const maxSummaryChars =
      options?.maxSummaryChars ?? DEFAULT_MAX_SUMMARY_CHARS;

    if (index.chunks.length === 0) {
      return {
        chunks: [],
        mode: 'lexical',
        isSummaryRequest: isChapterSummaryRequest(userMessage),
        coveredPages: [],
        totalPages: index.pageCount,
        coverageLimited: true,
        coverageNote: this.buildCoverageNote(index, [], true),
      };
    }

    const summaryIntent = isChapterSummaryRequest(userMessage);
    if (summaryIntent) {
      return this.retrieveForSummary(index, maxSummaryChars);
    }

    const retrievalQuery = this.buildRetrievalQuery(userMessage, history);
    const hasEmbeddings =
      Boolean(index.embeddingModel) &&
      index.chunks.some(
        (chunk) => Array.isArray(chunk.embedding) && chunk.embedding.length > 0,
      );

    if (hasEmbeddings && index.embeddingModel) {
      try {
        const queryEmbRes = await client.embeddings.create({
          model: index.embeddingModel,
          input: retrievalQuery.slice(0, 6000),
        });
        const queryVector = queryEmbRes.data?.[0]?.embedding;

        if (Array.isArray(queryVector) && queryVector.length > 0) {
          const selected = this.rankByEmbeddingHybrid(
            index.chunks,
            queryVector,
            retrievalQuery,
            topK,
          );
          const coveredPages = this.uniqueSortedPages(selected);
          const coverageLimited = index.failedPages.length > 0;
          return {
            chunks: selected,
            mode: 'embedding',
            isSummaryRequest: false,
            coveredPages,
            totalPages: index.pageCount,
            coverageLimited,
            coverageNote: this.buildCoverageNote(index, coveredPages, false),
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Query embedding failed; falling back to lexical retrieval: ${msg}`,
        );
      }
    }

    const selected = this.rankByLexical(index.chunks, retrievalQuery, topK);
    const coveredPages = this.uniqueSortedPages(selected);
    const coverageLimited = index.failedPages.length > 0;

    return {
      chunks: selected,
      mode: 'lexical',
      isSummaryRequest: false,
      coveredPages,
      totalPages: index.pageCount,
      coverageLimited,
      coverageNote: this.buildCoverageNote(index, coveredPages, false),
    };
  }

  private retrieveForSummary(
    index: CompatDocumentIndex,
    maxSummaryChars: number,
  ): RetrievalResult {
    const orderedChunks = [...index.chunks].sort((a, b) =>
      a.page !== b.page ? a.page - b.page : a.chunkIndex - b.chunkIndex,
    );

    const totalChars = orderedChunks.reduce((sum, c) => sum + c.text.length, 0);

    let selected: CompatChunk[];
    let truncatedByBudget = false;

    if (totalChars <= maxSummaryChars) {
      selected = orderedChunks;
    } else {
      truncatedByBudget = true;
      selected = this.sampleEvenlyWithinBudget(orderedChunks, maxSummaryChars);
    }

    const coveredPages = this.uniqueSortedPages(selected);
    const coverageLimited =
      truncatedByBudget ||
      index.failedPages.length > 0 ||
      coveredPages.length < index.pageCount;

    return {
      chunks: selected,
      mode: 'summary',
      isSummaryRequest: true,
      coveredPages,
      totalPages: index.pageCount,
      coverageLimited,
      coverageNote: this.buildCoverageNote(
        index,
        coveredPages,
        truncatedByBudget,
      ),
    };
  }

  private sampleEvenlyWithinBudget(
    orderedChunks: CompatChunk[],
    maxChars: number,
  ): CompatChunk[] {
    // First pass: pick one representative chunk per page evenly distributed
    const byPage = new Map<number, CompatChunk[]>();
    for (const chunk of orderedChunks) {
      const list = byPage.get(chunk.page) ?? [];
      list.push(chunk);
      byPage.set(chunk.page, list);
    }

    const pages = Array.from(byPage.keys()).sort((a, b) => a - b);
    const selected: CompatChunk[] = [];
    let usedChars = 0;

    const firstPassCandidates = pages
      .map((p) => byPage.get(p)?.[0])
      .filter((c): c is CompatChunk => Boolean(c));

    // Estimate stride if even 1 chunk per page exceeds budget
    const firstPassTotal = firstPassCandidates.reduce(
      (sum, c) => sum + c.text.length,
      0,
    );
    const stride =
      firstPassTotal > maxChars
        ? Math.max(1, Math.ceil(firstPassTotal / maxChars))
        : 1;

    for (let i = 0; i < firstPassCandidates.length; i += stride) {
      const chunk = firstPassCandidates[i];
      if (usedChars + chunk.text.length > maxChars && selected.length > 0) {
        break;
      }
      selected.push(chunk);
      usedChars += chunk.text.length;
    }

    // Second pass: fill remaining budget with additional chunks in page order
    const selectedIds = new Set(selected.map((c) => c.id));
    for (const chunk of orderedChunks) {
      if (selectedIds.has(chunk.id)) {
        continue;
      }
      if (usedChars + chunk.text.length > maxChars) {
        continue;
      }
      selected.push(chunk);
      selectedIds.add(chunk.id);
      usedChars += chunk.text.length;
    }

    return selected.sort((a, b) =>
      a.page !== b.page ? a.page - b.page : a.chunkIndex - b.chunkIndex,
    );
  }

  private rankByEmbeddingHybrid(
    chunks: CompatChunk[],
    queryVector: number[],
    query: string,
    topK: number,
  ): CompatChunk[] {
    const lexicalScores = this.computeLexicalScores(chunks, query);
    const maxLex = Math.max(1e-9, ...lexicalScores.values());

    const scored = chunks
      .map((chunk) => {
        const cosine =
          chunk.embedding && chunk.embedding.length === queryVector.length
            ? this.cosineSimilarity(queryVector, chunk.embedding)
            : 0;
        const normLex = (lexicalScores.get(chunk.id) ?? 0) / maxLex;
        const combined = 0.85 * cosine + 0.15 * normLex;
        return { chunk, cosine, combined };
      })
      .filter(
        (item) =>
          item.cosine >= MIN_EMBEDDING_SCORE ||
          item.combined >= MIN_EMBEDDING_SCORE,
      )
      .sort((a, b) => b.combined - a.combined);

    return scored.slice(0, topK).map((item) => item.chunk);
  }

  private rankByLexical(
    chunks: CompatChunk[],
    query: string,
    topK: number,
  ): CompatChunk[] {
    const scores = this.computeLexicalScores(chunks, query);

    return chunks
      .map((chunk) => ({ chunk, score: scores.get(chunk.id) ?? 0 }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map((item) => item.chunk);
  }

  private computeLexicalScores(
    chunks: CompatChunk[],
    query: string,
  ): Map<string, number> {
    const scores = new Map<string, number>();
    const queryTokens = Array.from(new Set(tokenizeForSearch(query)));
    const normalizedQuery = normalizePersianForSearch(query);

    if (queryTokens.length === 0) {
      return scores;
    }

    const totalDocs = chunks.length;
    const docFreq = new Map<string, number>();

    for (const token of queryTokens) {
      let count = 0;
      for (const chunk of chunks) {
        if (chunk.normalizedText.includes(token)) {
          count += 1;
        }
      }
      docFreq.set(token, count);
    }

    for (const chunk of chunks) {
      let score = 0;
      for (const token of queryTokens) {
        if (!chunk.normalizedText.includes(token)) {
          continue;
        }
        const df = docFreq.get(token) ?? 1;
        const idf = Math.log((totalDocs + 1) / (df + 1)) + 1;
        score += idf;
      }

      if (
        normalizedQuery.length >= 4 &&
        chunk.normalizedText.includes(normalizedQuery)
      ) {
        score += 3;
      }

      if (score > 0) {
        scores.set(chunk.id, score);
      }
    }

    return scores;
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom > 0 ? dot / denom : 0;
  }

  private uniqueSortedPages(chunks: CompatChunk[]): number[] {
    return Array.from(new Set(chunks.map((c) => c.page))).sort((a, b) => a - b);
  }

  private buildCoverageNote(
    index: CompatDocumentIndex,
    coveredPages: number[],
    truncatedByBudget: boolean,
  ): string | null {
    const notes: string[] = [];

    if (truncatedByBudget) {
      notes.push(
        `به‌دلیل حجم بالای فایل (${index.pageCount} صفحه)، در این درخواست ${coveredPages.length} صفحه پوشش داده شده است.`,
      );
    }

    if (index.failedPages.length > 0) {
      const failedNums = index.failedPages.map((p) => p.page).join('، ');
      notes.push(
        `تبدیل بینایی صفحه‌های ${failedNums} با خطا مواجه شده و ممکن است پوشش این صفحات ناقص باشد.`,
      );
    }

    return notes.length > 0 ? notes.join(' ') : null;
  }
}
