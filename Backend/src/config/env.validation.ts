import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(3000),
  CORS_ORIGIN: Joi.string().min(1).default('http://localhost:3001'),

  DB_HOST: Joi.string().min(1).default('localhost'),
  DB_PORT: Joi.number().integer().min(1).max(65535).default(5434),
  DB_USER: Joi.string().min(1).default('signals'),
  DB_PASSWORD: Joi.string().min(1).default('signals'),
  DB_NAME: Joi.string().min(1).default('signals'),

  REDIS_HOST: Joi.string().min(1).default('localhost'),
  REDIS_PORT: Joi.number().integer().min(1).max(65535).default(6379),

  SESSION_SECRET: Joi.string().min(32).required(),
  SESSION_TTL_DAYS: Joi.number().integer().min(1).max(365).default(7),
  COOKIE_SECURE: Joi.boolean().default(false),

  MAX_FILE_SIZE_MB: Joi.number().integer().min(1).max(500).default(50),
  STORAGE_LOCAL_DIR: Joi.string().min(1).default('./storage'),

  AI_PROVIDER: Joi.string()
    .valid('openai', 'openai_compat', 'mock')
    .default('mock'),
  OPENAI_BASE_URL: Joi.string().uri().allow('').optional(),
  OPENAI_API_KEY: Joi.string().when('AI_PROVIDER', {
    is: Joi.valid('openai', 'openai_compat'),
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow('').optional(),
  }),
  OPENAI_MODEL: Joi.string().when('AI_PROVIDER', {
    is: Joi.valid('openai', 'openai_compat'),
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow('').optional(),
  }),
  OPENAI_EMBEDDING_MODEL: Joi.string()
    .allow('')
    .default('text-embedding-3-small'),
  OPENAI_TIMEOUT_MS: Joi.number().integer().min(1000).default(120000),
  OPENAI_MAX_RETRIES: Joi.number().integer().min(0).max(10).default(2),
  AI_ENABLE_CODE_INTERPRETER: Joi.boolean().default(true),
  AI_HISTORY_LIMIT: Joi.number().integer().min(1).max(100).default(20),
  AI_VISION_CONCURRENCY: Joi.number().integer().min(1).max(10).default(4),
  AI_VISION_DETAIL: Joi.string().valid('low', 'auto', 'high').default('auto'),
  AI_MAX_CONTEXT_IMAGES: Joi.number().integer().min(0).max(5).default(3),
  OPENAI_VECTOR_STORE_TTL_DAYS: Joi.number()
    .integer()
    .min(1)
    .max(365)
    .default(30),

  THROTTLE_TTL_MS: Joi.number().integer().min(1000).default(60000),
  THROTTLE_LIMIT: Joi.number().integer().min(1).default(60),
  MESSAGE_THROTTLE_LIMIT: Joi.number().integer().min(1).default(20),
});
