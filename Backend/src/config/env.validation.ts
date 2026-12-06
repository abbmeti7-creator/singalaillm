import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(3000),
  CORS_ORIGIN: Joi.string().min(1).default('http://localhost:5173'),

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

  AI_PROVIDER: Joi.string().valid('openai', 'mock').default('mock'),
  OPENAI_API_KEY: Joi.string().when('AI_PROVIDER', {
    is: 'openai',
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow('').optional(),
  }),
  OPENAI_MODEL: Joi.string().when('AI_PROVIDER', {
    is: 'openai',
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow('').optional(),
  }),
  OPENAI_TIMEOUT_MS: Joi.number().integer().min(1000).default(120000),
  OPENAI_MAX_RETRIES: Joi.number().integer().min(0).max(10).default(2),
  AI_ENABLE_CODE_INTERPRETER: Joi.boolean().default(true),
  AI_HISTORY_LIMIT: Joi.number().integer().min(1).max(100).default(20),
  OPENAI_VECTOR_STORE_TTL_DAYS: Joi.number()
    .integer()
    .min(1)
    .max(365)
    .default(30),

  THROTTLE_TTL_MS: Joi.number().integer().min(1000).default(60000),
  THROTTLE_LIMIT: Joi.number().integer().min(1).default(60),
  MESSAGE_THROTTLE_LIMIT: Joi.number().integer().min(1).default(20),
});
