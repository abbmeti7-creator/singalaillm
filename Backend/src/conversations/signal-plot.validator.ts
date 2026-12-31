import { Injectable, Logger } from '@nestjs/common';

export interface SignalPlotSample {
  x: number;
  y: number;
}

export interface SignalPlotSpec {
  kind: 'continuous' | 'discrete';
  title: string;
  samples: SignalPlotSample[];
}

export interface SanitizePlotResult {
  content: string;
  validPlotCount: number;
  invalidPlotCount: number;
}

const SIGNAL_PLOT_FENCE_REGEX =
  /```[ \t]*signal-plot[ \t]*\r?\n([\s\S]*?)```/gi;

const MAX_PLOT_SAMPLES = 2000;
const MAX_PLOT_TITLE_LENGTH = 200;

export const INVALID_SIGNAL_PLOT_NOTICE =
  '> توجه: داده‌های یکی از نمودارهای این پاسخ معتبر نبود و برای جلوگیری از خطا در نمایش حذف شد. لطفاً در صورت نیاز دوباره درخواست رسم نمودار بدهید.';

@Injectable()
export class SignalPlotValidator {
  private readonly logger = new Logger(SignalPlotValidator.name);

  sanitizeMarkdownPlots(markdown: string): SanitizePlotResult {
    if (!markdown || !markdown.toLowerCase().includes('signal-plot')) {
      return {
        content: markdown,
        validPlotCount: 0,
        invalidPlotCount: 0,
      };
    }

    let validPlotCount = 0;
    let invalidPlotCount = 0;

    const sanitized = markdown.replace(
      SIGNAL_PLOT_FENCE_REGEX,
      (_match, rawBody: string) => {
        const result = this.validateRawBlock(rawBody);
        if (!result.valid) {
          invalidPlotCount += 1;
          this.logger.warn(
            `Neutralized invalid signal-plot block: ${result.reason}`,
          );
          return INVALID_SIGNAL_PLOT_NOTICE;
        }

        validPlotCount += 1;
        return `\`\`\`signal-plot\n${JSON.stringify(result.spec)}\n\`\`\``;
      },
    );

    return {
      content: sanitized,
      validPlotCount,
      invalidPlotCount,
    };
  }

  validateRawBlock(
    rawBody: string,
  ): { valid: true; spec: SignalPlotSpec } | { valid: false; reason: string } {
    const trimmed = rawBody.trim();
    if (!trimmed) {
      return { valid: false, reason: 'empty plot payload' };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { valid: false, reason: 'malformed JSON' };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, reason: 'root payload must be a JSON object' };
    }

    const obj = parsed as Record<string, unknown>;
    const kind = obj.kind;
    if (kind !== 'continuous' && kind !== 'discrete') {
      return {
        valid: false,
        reason: 'kind must be "continuous" or "discrete"',
      };
    }

    if (typeof obj.title !== 'string' || obj.title.trim().length === 0) {
      return { valid: false, reason: 'title must be a non-empty string' };
    }
    const title = obj.title.trim().slice(0, MAX_PLOT_TITLE_LENGTH);

    if (!Array.isArray(obj.samples)) {
      return { valid: false, reason: 'samples must be an array' };
    }

    if (obj.samples.length < 2) {
      return { valid: false, reason: 'samples must contain at least 2 points' };
    }

    if (obj.samples.length > MAX_PLOT_SAMPLES) {
      return {
        valid: false,
        reason: `samples exceeds maximum limit (${MAX_PLOT_SAMPLES})`,
      };
    }

    const samples: SignalPlotSample[] = [];
    for (let i = 0; i < obj.samples.length; i += 1) {
      const item: unknown = obj.samples[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return {
          valid: false,
          reason: `sample[${i}] must be an object with x and y`,
        };
      }
      const sample = item as Record<string, unknown>;
      const x = sample.x;
      const y = sample.y;

      if (
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        !Number.isFinite(x) ||
        !Number.isFinite(y)
      ) {
        return {
          valid: false,
          reason: `sample[${i}] x and y must be finite numbers`,
        };
      }

      if (kind === 'discrete' && !Number.isInteger(x)) {
        return {
          valid: false,
          reason: `sample[${i}].x must be an integer for discrete plots`,
        };
      }

      samples.push({ x, y });
    }

    return {
      valid: true,
      spec: {
        kind,
        title,
        samples,
      },
    };
  }
}
