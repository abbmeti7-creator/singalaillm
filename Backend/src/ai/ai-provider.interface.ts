export const AI_PROVIDER = Symbol('AI_PROVIDER');

export interface Citation {
  fileId: string | null;
  fileName: string;
  quote: string | null;
  page: number | null;
}

export interface PrepareSourceInput {
  buffer: Buffer;
  fileName: string;
}

export interface PrepareSourceResult {
  providerFileId: string;
  providerVectorStoreId: string;
}

export interface HistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateReplyInput {
  vectorStoreId: string;
  fileName: string;
  history: HistoryMessage[];
  userMessage: string;
}

export interface GenerateReplyResult {
  content: string;
  citations: Citation[];
  model: string;
  providerResponseId: string;
}

export interface AiProvider {
  prepareSource(input: PrepareSourceInput): Promise<PrepareSourceResult>;
  generateReply(input: GenerateReplyInput): Promise<GenerateReplyResult>;
}
