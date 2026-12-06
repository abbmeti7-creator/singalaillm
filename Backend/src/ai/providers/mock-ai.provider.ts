import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import {
  AiProvider,
  GenerateReplyInput,
  GenerateReplyResult,
  PrepareSourceInput,
  PrepareSourceResult,
} from '../ai-provider.interface';

@Injectable()
export class MockAiProvider implements AiProvider {
  async prepareSource(input: PrepareSourceInput): Promise<PrepareSourceResult> {
    const digest = createHash('sha256')
      .update(input.buffer)
      .update(input.fileName)
      .digest('hex')
      .slice(0, 16);

    return Promise.resolve({
      providerFileId: `mock_file_${digest}`,
      providerVectorStoreId: `mock_vs_${digest}`,
    });
  }

  async generateReply(input: GenerateReplyInput): Promise<GenerateReplyResult> {
    const historyCount = input.history.length;
    const responseHash = createHash('sha256')
      .update(`${input.vectorStoreId}:${historyCount}:${input.userMessage}`)
      .digest('hex')
      .slice(0, 12);

    const content = [
      `پاسخ آزمایشی (Mock) بر اساس منبع «${input.fileName}»:`,
      `پرسش شما: ${input.userMessage}`,
      `تعداد پیام‌های پیشین در زمینه گفتگو: ${historyCount}`,
    ].join('\n');

    return Promise.resolve({
      content,
      citations: [],
      model: 'mock',
      providerResponseId: `mock_resp_${responseHash}`,
    });
  }
}
