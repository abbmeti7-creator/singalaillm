#backend of the project

## AI Signals Tutor — Sprint 1 Backend (NestJS + TypeORM + PostgreSQL + Redis/BullMQ)

بک‌اند Modular Monolith با **NestJS 11**، **TypeORM 0.3**، **PostgreSQL 16**، **Redis 7 (BullMQ)** و **OpenAI Responses API (`file_search` + `code_interpreter`)** برای اسپرینت ۱ (`US-001` تا `US-005`).

---

### راه‌اندازی سریع (Quick Start)

1. کپی فایل تنظیمات محیطی و مقداردهی `SESSION_SECRET` (حداقل ۳۲ کاراکتر):
   ```bash
   cp .env.example .env
   ```
2. نصب وابستگی‌ها:
   ```bash
   npm install
   ```
3. بالا آوردن PostgreSQL (`localhost:5434`) و Redis (`localhost:6379`) با Docker:
   ```bash
   docker compose up -d
   ```
4. اجرای مایگریشن دیتابیس (`synchronize: false` همیشه غیرفعال است):
   ```bash
   npm run migration:run
   ```
5. اجرای سرور توسعه:
   ```bash
   npm run start:dev
   ```
   - API prefix: `http://localhost:3000/api/v1`
   - Swagger UI: `http://localhost:3000/api/docs`

---

### تغییر بین `AI_PROVIDER=mock`، `AI_PROVIDER=openai_compat` و `AI_PROVIDER=openai`

- **حالت آزمایشی (`AI_PROVIDER=mock`):** بدون نیاز به کلید و بدون هزینه‌ی API کار می‌کند؛ پاسخ فارسی ساختاریافته شامل متن سؤال و تعداد پیام‌های پیشین برمی‌گرداند.
- **حالت پروکسی‌های سازگار با OpenAI (`AI_PROVIDER=openai_compat` — مثل GapGPT):** صفحات PDF را روی سرور به تصویر رندر کرده و با مدل Vision به Markdown + LaTeX تبدیل می‌کند، با Embeddings بازیابی انجام می‌دهد و `citations` تأییدشده همراه با شماره‌صفحه‌ی واقعی (`page`) برمی‌گرداند:
  ```env
  AI_PROVIDER=openai_compat
  OPENAI_BASE_URL=https://api.gapgpt.ir/v1
  OPENAI_API_KEY=sk-...
  OPENAI_MODEL=gpt-4.1-mini
  OPENAI_EMBEDDING_MODEL=text-embedding-3-small
  ```
- **حالت رسمی OpenAI (`AI_PROVIDER=openai`):** از OpenAI Responses API + File Search استفاده می‌کند (`page` در این حالت `null` است).

> **نکته درباره تغییر پروایدر:** اگر فایلی با پروایدر دیگر (مثلاً `mock`) پردازش شده باشد و بعد `AI_PROVIDER` را عوض کنید، هنگام ساخت گفتگو یا ارسال پیام خطای `409 FILE_PROVIDER_MISMATCH` برمی‌گردد و می‌توانید همان فایل را با `POST /api/v1/files/:fileId/retry` مجدداً پردازش کنید.

---

### متغیرهای محیطی (`.env`)

| متغیر | پیش‌فرض | توضیح |
|---|---|---|
| `NODE_ENV` | `development` | محیط اجرا (`development` \| `production` \| `test`) |
| `PORT` | `3000` | پورت HTTP سرور |
| `CORS_ORIGIN` | `http://localhost:3001` | دامنه‌ی مجاز فرانت با `credentials: true` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `localhost`, `5434`, `signals`, `signals`, `signals` | اتصال PostgreSQL |
| `REDIS_HOST`, `REDIS_PORT` | `localhost`, `6379` | اتصال Redis برای BullMQ |
| `SESSION_SECRET` | **الزامی** (حداقل ۳۲ کاراکتر) | کلید امضای کوکی `httpOnly` نشست (`sid`) |
| `SESSION_TTL_DAYS` | `7` | عمر نشست در دیتابیس و کوکی |
| `COOKIE_SECURE` | `false` | در محیط HTTPS روی `true` تنظیم شود |
| `MAX_FILE_SIZE_MB` | `50` | حداکثر حجم مجاز فایل PDF |
| `STORAGE_LOCAL_DIR` | `./storage` | مسیر ذخیره‌ی خصوصی فایل‌های PDF |
| `AI_PROVIDER` | `mock` | انتخاب `mock`، `openai_compat` یا `openai` |
| `OPENAI_BASE_URL` | خالی | آدرس پایه برای پروکسی‌های سازگار با OpenAI (مثلاً `https://api.gapgpt.ir/v1`) |
| `OPENAI_API_KEY` | الزامی در حالت `openai` / `openai_compat` | کلید API سمت سرور |
| `OPENAI_MODEL` | الزامی در حالت `openai` / `openai_compat` | نام مدل (مثلاً `gpt-4.1-mini`) |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | مدل Embedding برای بازیابی در `openai_compat` |
| `OPENAI_TIMEOUT_MS` | `120000` | تایم‌اوت درخواست به سرویس AI |
| `OPENAI_MAX_RETRIES` | `2` | تعداد تلاش مجدد SDK |
| `AI_ENABLE_CODE_INTERPRETER` | `true` | فعال‌سازی ابزار محاسباتی در `openai` |
| `AI_HISTORY_LIMIT` | `20` | تعداد پیام‌های کامل قبلی در زمینه گفتگو |
| `AI_VISION_CONCURRENCY` | `4` | تعداد صفحات موازی برای تبدیل Vision در `openai_compat` |
| `AI_VISION_DETAIL` | `auto` | سطح جزئیات تصویر Vision (`low` \| `auto` \| `high`) |
| `AI_MAX_CONTEXT_IMAGES` | `3` | حداکثر تعداد تصاویر صفحات مرتبط ارسالی به مدل در هر پاسخ |
| `OPENAI_VECTOR_STORE_TTL_DAYS` | `30` | مدت نگهداری Vector Store در OpenAI |
| `THROTTLE_TTL_MS` | `60000` | پنجره زمانی محدودیت نرخ (میلی‌ثانیه) |
| `THROTTLE_LIMIT` | `60` | سقف کل درخواست‌ها در دقیقه به ازای هر نشست |
| `MESSAGE_THROTTLE_LIMIT` | `20` | سقف ارسال پیام در دقیقه به ازای هر نشست |

---

### اندپوینت‌ها (`/api/v1`)

| Method | Path | توضیح |
|---|---|---|
| `GET` | `/api/v1/health` | وضعیت اتصال PostgreSQL و Redis |
| `POST` | `/api/v1/files` | آپلود PDF (`multipart/form-data` فیلد `file`) ← `202` |
| `GET` | `/api/v1/files/:fileId` | وضعیت پردازش فایل (`processing` / `ready` / `failed`) |
| `POST` | `/api/v1/files/:fileId/retry` | تلاش مجدد پردازش فایل ناموفق ← `202` |
| `POST` | `/api/v1/conversations` | ساخت گفتگوی متصل به یک فایل `ready` ← `201` |
| `GET` | `/api/v1/conversations/:id` | اطلاعات گفتگو و فایل متصل‌شده |
| `POST` | `/api/v1/conversations/:id/messages` | ارسال پرسش/تمرین (با `clientMessageId` برای idempotency) ← `201` |
| `GET` | `/api/v1/conversations/:id/messages` | دریافت تاریخچه‌ی پیام‌ها با صفحه‌بندی `limit` و `afterSeq` |

---

### اسکریپت‌های کاربردی

```bash
npm run build              # کامپایل پروژه
npm run lint               # بررسی ESLint + Prettier
npm test                   # تست‌های واحد (Jest)
npm run test:e2e           # تست‌های یکپارچه روی Postgres + Redis واقعی (AI_PROVIDER=mock)
npm run migration:generate # تولید مایگریشن جدید TypeORM
npm run migration:run      # اجرای مایگریشن‌ها
npm run migration:revert   # برگرداندن آخرین مایگریشن
```
