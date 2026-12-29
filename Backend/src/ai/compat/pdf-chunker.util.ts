import { normalizePersianForSearch } from './persian-text.util';

export const COMPAT_INDEX_PREFIX = 'compat_vs_';
export const COMPAT_FILE_PREFIX = 'compat_file_';

export interface CompatFailedPage {
  page: number;
  reason: string;
}

export interface CompatPageRecord {
  page: number;
  markdown: string;
  rawText: string;
  imageKey: string | null;
  visionSucceeded: boolean;
  error?: string;
}

export interface CompatChunk {
  id: string;
  page: number;
  chunkIndex: number;
  text: string;
  normalizedText: string;
  imageKey: string | null;
  embedding?: number[];
}

export interface CompatDocumentIndex {
  version: 1;
  provider: 'openai_compat';
  sourceId: string;
  fileName: string;
  pageCount: number;
  failedPages: CompatFailedPage[];
  embeddingModel: string | null;
  createdAt: string;
  chunks: CompatChunk[];
}

export interface ChunkOptions {
  maxChars?: number;
  overlapChars?: number;
}

/**
 * Splits a page's Markdown/LaTeX into atomic blocks without breaking
 * display math (`$$...$$`) or fenced code blocks (```...```).
 */
function splitIntoAtomicBlocks(markdown: string): string[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let current: string[] = [];
  let inMathBlock = false;
  let inCodeFence = false;

  const flush = () => {
    const joined = current.join('\n').trim();
    if (joined.length > 0) {
      blocks.push(joined);
    }
    current = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      if (!inCodeFence && !inMathBlock && current.length > 0) {
        flush();
      }
      current.push(line);
      inCodeFence = !inCodeFence;
      if (!inCodeFence) {
        flush();
      }
      continue;
    }

    if (!inCodeFence && trimmed === '$$') {
      if (!inMathBlock && current.length > 0) {
        flush();
      }
      current.push(line);
      inMathBlock = !inMathBlock;
      if (!inMathBlock) {
        flush();
      }
      continue;
    }

    if (!inCodeFence && !inMathBlock && trimmed === '') {
      flush();
      continue;
    }

    current.push(line);
  }

  flush();
  return blocks;
}

export function chunkPageMarkdown(
  page: number,
  markdown: string,
  imageKey: string | null,
  options?: ChunkOptions,
): CompatChunk[] {
  const maxChars = options?.maxChars ?? 1200;
  const overlapChars = options?.overlapChars ?? 150;

  const trimmed = markdown.trim();
  if (!trimmed) {
    return [];
  }

  const blocks = splitIntoAtomicBlocks(trimmed);
  const groupedTexts: string[] = [];
  let buffer = '';

  for (const block of blocks) {
    if (!buffer) {
      buffer = block;
      continue;
    }

    if (buffer.length + 2 + block.length <= maxChars) {
      buffer = `${buffer}\n\n${block}`;
      continue;
    }

    groupedTexts.push(buffer);

    if (
      overlapChars > 0 &&
      !block.startsWith('$$') &&
      !block.startsWith('```')
    ) {
      const tail = buffer
        .slice(Math.max(0, buffer.length - overlapChars))
        .trim();
      const candidate = tail ? `${tail}\n\n${block}` : block;
      buffer = candidate.length <= maxChars ? candidate : block;
    } else {
      buffer = block;
    }
  }

  if (buffer) {
    groupedTexts.push(buffer);
  }

  return groupedTexts.map((text, index) => ({
    id: `p${page}-c${index + 1}`,
    page,
    chunkIndex: index + 1,
    text,
    normalizedText: normalizePersianForSearch(text),
    imageKey,
  }));
}

export function buildQuoteFromChunk(
  chunk: Pick<CompatChunk, 'text'>,
  maxLength = 280,
): string {
  const compact = chunk.text.replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLength) {
    return compact;
  }
  return `${compact.slice(0, maxLength - 1).trimEnd()}…`;
}
