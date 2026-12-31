import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../../storage/storage.interface';
import { CompatFailedPage, CompatPageRecord } from './pdf-chunker.util';
import {
  RenderedPdfDocument,
  RenderedPdfPage,
} from './pdf-page-renderer.service';

const VISION_TRANSCRIPTION_PROMPT = `تو یک مبدل دقیق صفحات جزوه و کتاب درس «سیگنال‌ها و سیستم‌ها» به Markdown و LaTeX هستی.
محتوای تصویر این صفحه را به‌طور دقیق، کامل و وفادار به متن اصلی به Markdown تبدیل کن:
1. تمام متن فارسی و انگلیسی، تیترها، تعاریف، مثال‌ها، قضایا و نکات را دقیقاً استخراج کن.
2. تمام فرمول‌های ریاضی را با LaTeX استاندارد بنویس (درون‌خطی با $...$ و بلوکی با $$ باز و بسته روی خط‌های جداگانه).
3. اگر نمودار یا شکل مهندسی در صفحه هست، عنوان، محورها و اطلاعات کلیدی آن را کوتاه در یک پاراگراف [شکل: ...] توصیف کن.
4. هیچ توضیح اضافه، مقدمه یا نتیجه‌گیری از خودت اضافه نکن؛ فقط محتوای همین صفحه را برگردان.
5. اگر متن خام کمکی همراه درخواست داده شده، فقط به‌عنوان راهنمای کمکی از آن استفاده کن و مبنای اصلی همیشه تصویر صفحه است (متن خام PDF فارسی اغلب به‌هم‌ریخته است).`;

@Injectable()
export class VisionExtractorService {
  private readonly logger = new Logger(VisionExtractorService.name);
  private readonly model: string;
  private readonly concurrency: number;
  private readonly detail: 'low' | 'auto' | 'high';

  constructor(
    private readonly configService: ConfigService,
    @Inject(STORAGE_SERVICE)
    private readonly storageService: StorageService,
  ) {
    this.model = this.configService.get<string>('ai.openaiModel') ?? '';
    this.concurrency =
      this.configService.get<number>('ai.visionConcurrency') ?? 4;
    this.detail =
      this.configService.get<'low' | 'auto' | 'high'>('ai.visionDetail') ??
      'auto';
  }

  async extractPages(
    client: OpenAI,
    sourceId: string,
    rendered: RenderedPdfDocument,
  ): Promise<{ pages: CompatPageRecord[]; failedPages: CompatFailedPage[] }> {
    const results: CompatPageRecord[] = new Array<CompatPageRecord>(
      rendered.pages.length,
    );
    const failedPages: CompatFailedPage[] = [];

    let nextIndex = 0;
    const workerCount = Math.min(
      Math.max(1, this.concurrency),
      Math.max(1, rendered.pages.length),
    );

    const workers = Array.from({ length: workerCount }, async () => {
      while (nextIndex < rendered.pages.length) {
        const currentIndex = nextIndex;
        nextIndex += 1;
        const pageInput = rendered.pages[currentIndex];
        const record = await this.processSinglePage(
          client,
          sourceId,
          pageInput,
        );
        results[currentIndex] = record;

        if (!record.visionSucceeded) {
          failedPages.push({
            page: record.page,
            reason:
              record.error ?? 'تبدیل تصویر صفحه با مدل بینایی ناموفق بود.',
          });
        }
      }
    });

    await Promise.all(workers);

    failedPages.sort((a, b) => a.page - b.page);

    return {
      pages: results,
      failedPages,
    };
  }

  private async processSinglePage(
    client: OpenAI,
    sourceId: string,
    pageInput: RenderedPdfPage,
  ): Promise<CompatPageRecord> {
    let imageKey: string | null = null;

    if (!pageInput.imageBuffer) {
      return {
        page: pageInput.page,
        markdown: pageInput.rawText,
        rawText: pageInput.rawText,
        imageKey: null,
        visionSucceeded: false,
        error:
          pageInput.renderError ?? 'تصویر صفحه برای تحلیل بینایی ساخته نشد.',
      };
    }

    try {
      imageKey = `${sourceId}_p${pageInput.page}.jpg`;
      await this.storageService.save(imageKey, pageInput.imageBuffer);
    } catch (storageErr) {
      const msg = this.errorMessage(storageErr);
      this.logger.warn(
        `Failed saving rendered image for page ${pageInput.page}: ${msg}`,
      );
      imageKey = null;
    }

    try {
      const base64 = pageInput.imageBuffer.toString('base64');
      const userParts: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
        {
          type: 'text',
          text: pageInput.rawText
            ? `شماره صفحه: ${pageInput.page}\nمتن خام کمکی (ممکن است ناقص یا به‌هم‌ریخته باشد):\n${pageInput.rawText.slice(0, 1500)}`
            : `شماره صفحه: ${pageInput.page}`,
        },
        {
          type: 'image_url',
          image_url: {
            url: `data:image/jpeg;base64,${base64}`,
            detail: this.detail,
          },
        },
      ];

      const completion = await client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: VISION_TRANSCRIPTION_PROMPT },
          { role: 'user', content: userParts },
        ],
        max_tokens: 2048,
      });

      const markdown = this.stripOuterMarkdownFence(
        completion.choices?.[0]?.message?.content ?? '',
      );

      if (!markdown) {
        return {
          page: pageInput.page,
          markdown: pageInput.rawText,
          rawText: pageInput.rawText,
          imageKey,
          visionSucceeded: false,
          error: 'مدل بینایی خروجی متنی خالی برگرداند.',
        };
      }

      return {
        page: pageInput.page,
        markdown,
        rawText: pageInput.rawText,
        imageKey,
        visionSucceeded: true,
      };
    } catch (visionErr) {
      const msg = this.errorMessage(visionErr);
      this.logger.warn(
        `Vision transcription failed on page ${pageInput.page}: ${msg}`,
      );
      return {
        page: pageInput.page,
        markdown: pageInput.rawText,
        rawText: pageInput.rawText,
        imageKey,
        visionSucceeded: false,
        error: `خطا در تبدیل بینایی صفحه: ${msg}`,
      };
    }
  }

  private stripOuterMarkdownFence(content: string): string {
    const trimmed = content.trim();
    if (/^```(?:markdown|md)?[ \t]*\r?\n/i.test(trimmed)) {
      return trimmed
        .replace(/^```(?:markdown|md)?[ \t]*\r?\n/i, '')
        .replace(/\r?\n```[ \t]*$/, '')
        .trim();
    }
    return trimmed;
  }

  private errorMessage(err: unknown): string {
    return err instanceof Error ? err.message : String(err);
  }
}
