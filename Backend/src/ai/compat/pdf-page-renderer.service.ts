import { Injectable, Logger } from '@nestjs/common';
import { createCanvas } from '@napi-rs/canvas';

export interface RenderedPdfPage {
  page: number;
  imageBuffer: Buffer | null;
  rawText: string;
  renderError?: string;
}

export interface RenderedPdfDocument {
  pageCount: number;
  pages: RenderedPdfPage[];
}

interface PdfJsTextItem {
  str?: string;
}

interface PdfJsPage {
  getViewport(params: { scale: number }): { width: number; height: number };
  render(params: {
    canvasContext: unknown;
    viewport: { width: number; height: number };
  }): { promise: Promise<void> };
  getTextContent(): Promise<{ items: PdfJsTextItem[] }>;
  cleanup?: () => void;
}

interface PdfJsDocument {
  numPages: number;
  getPage(pageNumber: number): Promise<PdfJsPage>;
}

interface PdfJsLoadingTask {
  promise: Promise<PdfJsDocument>;
  destroy?: () => Promise<void>;
}

interface PdfJsModule {
  getDocument(params: {
    data: Uint8Array;
    useSystemFonts?: boolean;
    disableFontFace?: boolean;
    verbosity?: number;
  }): PdfJsLoadingTask;
}

@Injectable()
export class PdfPageRendererService {
  private readonly logger = new Logger(PdfPageRendererService.name);

  async renderPdf(
    buffer: Buffer,
    options?: { scale?: number; jpegQuality?: number },
  ): Promise<RenderedPdfDocument> {
    const scale = options?.scale ?? 1.5;
    const jpegQuality = options?.jpegQuality ?? 80;

    const pdfjs = await this.loadPdfJs();
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    });

    try {
      const doc = await loadingTask.promise;
      const pages: RenderedPdfPage[] = [];

      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
        const rendered = await this.renderSinglePage(
          doc,
          pageNumber,
          scale,
          jpegQuality,
        );
        pages.push(rendered);
      }

      return {
        pageCount: doc.numPages,
        pages,
      };
    } finally {
      if (loadingTask.destroy) {
        await loadingTask.destroy().catch(() => undefined);
      }
    }
  }

  private async renderSinglePage(
    doc: PdfJsDocument,
    pageNumber: number,
    scale: number,
    jpegQuality: number,
  ): Promise<RenderedPdfPage> {
    let rawText = '';

    try {
      const page = await doc.getPage(pageNumber);

      try {
        const textContent = await page.getTextContent();
        rawText = textContent.items
          .map((item) => (typeof item.str === 'string' ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
      } catch (textErr) {
        this.logger.warn(
          `Auxiliary text extraction failed on page ${pageNumber}: ${this.errorMessage(textErr)}`,
        );
      }

      try {
        const viewport = page.getViewport({ scale });
        const width = Math.max(1, Math.ceil(viewport.width));
        const height = Math.max(1, Math.ceil(viewport.height));

        const canvas = createCanvas(width, height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);

        await page.render({ canvasContext: ctx, viewport }).promise;
        const imageBuffer = canvas.toBuffer('image/jpeg', jpegQuality);

        return {
          page: pageNumber,
          imageBuffer,
          rawText,
        };
      } catch (renderErr) {
        const message = this.errorMessage(renderErr);
        this.logger.warn(`Page ${pageNumber} render failed: ${message}`);
        return {
          page: pageNumber,
          imageBuffer: null,
          rawText,
          renderError: `رندر تصویر صفحه با خطا مواجه شد: ${message}`,
        };
      } finally {
        page.cleanup?.();
      }
    } catch (pageErr) {
      const message = this.errorMessage(pageErr);
      this.logger.warn(`Failed to load page ${pageNumber}: ${message}`);
      return {
        page: pageNumber,
        imageBuffer: null,
        rawText,
        renderError: `بارگذاری صفحه با خطا مواجه شد: ${message}`,
      };
    }
  }

  private async loadPdfJs(): Promise<PdfJsModule> {
    return (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfJsModule;
  }

  private errorMessage(err: unknown): string {
    return err instanceof Error ? err.message : String(err);
  }
}
