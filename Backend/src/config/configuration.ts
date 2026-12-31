export interface AppConfig {
  app: {
    nodeEnv: string;
    port: number;
    corsOrigin: string;
  };
  db: {
    host: string;
    port: number;
    user: string;
    password: string;
    name: string;
  };
  redis: {
    host: string;
    port: number;
  };
  session: {
    secret: string;
    ttlDays: number;
    cookieSecure: boolean;
  };
  files: {
    maxFileSizeMb: number;
    storageLocalDir: string;
  };
  ai: {
    provider: 'openai' | 'openai_compat' | 'mock';
    openaiBaseUrl: string;
    openaiApiKey: string;
    openaiModel: string;
    openaiEmbeddingModel: string;
    openaiTimeoutMs: number;
    openaiMaxRetries: number;
    enableCodeInterpreter: boolean;
    historyLimit: number;
    visionConcurrency: number;
    visionDetail: 'low' | 'auto' | 'high';
    maxContextImages: number;
    vectorStoreTtlDays: number;
  };
  throttle: {
    ttlMs: number;
    limit: number;
    messageLimit: number;
  };
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return value.toLowerCase() === 'true';
}

export const configuration = (): AppConfig => ({
  app: {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number(process.env.PORT ?? 3000),
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3001',
  },
  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5434),
    user: process.env.DB_USER ?? 'signals',
    password: process.env.DB_PASSWORD ?? 'signals',
    name: process.env.DB_NAME ?? 'signals',
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
  },
  session: {
    secret: process.env.SESSION_SECRET ?? '',
    ttlDays: Number(process.env.SESSION_TTL_DAYS ?? 7),
    cookieSecure: parseBool(process.env.COOKIE_SECURE, false),
  },
  files: {
    maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB ?? 50),
    storageLocalDir: process.env.STORAGE_LOCAL_DIR ?? './storage',
  },
  ai: {
    provider:
      (process.env.AI_PROVIDER as 'openai' | 'openai_compat' | 'mock') ??
      'mock',
    openaiBaseUrl: process.env.OPENAI_BASE_URL ?? '',
    openaiApiKey: process.env.OPENAI_API_KEY ?? '',
    openaiModel: process.env.OPENAI_MODEL ?? '',
    openaiEmbeddingModel:
      process.env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small',
    openaiTimeoutMs: Number(process.env.OPENAI_TIMEOUT_MS ?? 120000),
    openaiMaxRetries: Number(process.env.OPENAI_MAX_RETRIES ?? 2),
    enableCodeInterpreter: parseBool(
      process.env.AI_ENABLE_CODE_INTERPRETER,
      true,
    ),
    historyLimit: Number(process.env.AI_HISTORY_LIMIT ?? 20),
    visionConcurrency: Number(process.env.AI_VISION_CONCURRENCY ?? 4),
    visionDetail:
      (process.env.AI_VISION_DETAIL as 'low' | 'auto' | 'high') ?? 'auto',
    maxContextImages: Number(process.env.AI_MAX_CONTEXT_IMAGES ?? 3),
    vectorStoreTtlDays: Number(process.env.OPENAI_VECTOR_STORE_TTL_DAYS ?? 30),
  },
  throttle: {
    ttlMs: Number(process.env.THROTTLE_TTL_MS ?? 60000),
    limit: Number(process.env.THROTTLE_LIMIT ?? 60),
    messageLimit: Number(process.env.MESSAGE_THROTTLE_LIMIT ?? 20),
  },
});
