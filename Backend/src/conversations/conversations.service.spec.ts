import { HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { AppError } from '../common/errors/app.error';
import { ErrorCode } from '../common/errors/error-codes.enum';
import { ConversationEntity } from '../database/entities/conversation.entity';
import { FileEntity, FileStatus } from '../database/entities/file.entity';
import {
  MessageEntity,
  MessageRole,
  MessageStatus,
} from '../database/entities/message.entity';
import { ConversationsService } from './conversations.service';
import {
  INVALID_SIGNAL_PLOT_NOTICE,
  SignalPlotValidator,
} from './signal-plot.validator';

function makeReadyConversation(): ConversationEntity {
  const file = Object.assign(new FileEntity(), {
    id: 'file-1',
    ownerUserId: 'owner-1',
    sessionId: 'sess-1',
    originalName: 'signals.pdf',
    status: FileStatus.READY,
    providerVectorStoreId: 'mock_vs_1',
  });
  return Object.assign(new ConversationEntity(), {
    id: 'conv-1',
    ownerUserId: 'owner-1',
    sessionId: 'sess-1',
    fileId: 'file-1',
    title: null,
    file,
    createdAt: new Date('2026-12-06T12:00:00.000Z'),
    updatedAt: new Date('2026-12-06T12:00:00.000Z'),
  });
}

function makeMessage(partial: Partial<MessageEntity>): MessageEntity {
  return Object.assign(new MessageEntity(), {
    id: 'msg-id',
    seq: 1,
    conversationId: 'conv-1',
    clientMessageId: null,
    parentMessageId: null,
    role: MessageRole.USER,
    content: 'سوال',
    status: MessageStatus.COMPLETED,
    citationsJson: [],
    errorCode: null,
    model: null,
    promptVersion: null,
    createdAt: new Date('2026-12-06T12:00:00.000Z'),
    ...partial,
  });
}

describe('ConversationsService', () => {
  let service: ConversationsService;
  let conversationRepo: {
    findOne: jest.Mock;
    findAndCount: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
  };
  let fileRepo: { findOne: jest.Mock };
  let messageRepo: {
    findOne: jest.Mock;
    find: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let dataSource: { transaction: jest.Mock };
  let aiProvider: {
    prepareSource: jest.Mock;
    generateReply: jest.Mock;
  };
  let configService: ConfigService;

  beforeEach(() => {
    conversationRepo = {
      findOne: jest.fn(),
      findAndCount: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
    };
    fileRepo = {
      findOne: jest.fn(),
    };
    messageRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((data: Partial<MessageEntity>) => makeMessage(data)),
      save: jest.fn((entity: MessageEntity) => Promise.resolve(entity)),
    };
    dataSource = {
      transaction: jest.fn(),
    };
    aiProvider = {
      prepareSource: jest.fn(),
      generateReply: jest.fn().mockResolvedValue({
        content: 'پاسخ دستیار',
        citations: [],
        model: 'mock',
        providerResponseId: 'resp-1',
      }),
    };
    configService = {
      get: jest.fn((key: string) =>
        key === 'ai.historyLimit' ? 20 : undefined,
      ),
    } as unknown as ConfigService;

    service = new ConversationsService(
      conversationRepo as unknown as Repository<ConversationEntity>,
      fileRepo as unknown as Repository<FileEntity>,
      messageRepo as unknown as Repository<MessageEntity>,
      dataSource as unknown as DataSource,
      aiProvider,
      configService,
      new SignalPlotValidator(),
    );
  });

  it('returns stored reply when clientMessageId already has a completed assistant child', async () => {
    conversationRepo.findOne.mockResolvedValue(makeReadyConversation());
    const existingUser = makeMessage({
      id: 'user-1',
      clientMessageId: 'cid-1',
      role: MessageRole.USER,
    });
    const completedAssistant = makeMessage({
      id: 'asst-1',
      parentMessageId: 'user-1',
      role: MessageRole.ASSISTANT,
      status: MessageStatus.COMPLETED,
      content: 'پاسخ ذخیره‌شده',
    });

    messageRepo.findOne
      .mockResolvedValueOnce(existingUser)
      .mockResolvedValueOnce(completedAssistant);

    const res = await service.sendMessage('owner-1', 'conv-1', {
      content: 'سوال تکراری',
      clientMessageId: 'cid-1',
    });

    expect(conversationRepo.findOne).toHaveBeenCalledWith({
      where: { id: 'conv-1', ownerUserId: 'owner-1' },
      relations: { file: true },
    });
    expect(res.assistantMessage.id).toBe('asst-1');
    expect(res.assistantMessage.content).toBe('پاسخ ذخیره‌شده');
    expect(aiProvider.generateReply).not.toHaveBeenCalled();
  });

  it('throws 409 MESSAGE_IN_PROGRESS when clientMessageId has a pending assistant child', async () => {
    conversationRepo.findOne.mockResolvedValue(makeReadyConversation());
    const existingUser = makeMessage({
      id: 'user-2',
      clientMessageId: 'cid-2',
      role: MessageRole.USER,
    });
    const pendingAssistant = makeMessage({
      id: 'asst-2',
      parentMessageId: 'user-2',
      role: MessageRole.ASSISTANT,
      status: MessageStatus.PENDING,
      content: '',
    });

    messageRepo.findOne
      .mockResolvedValueOnce(existingUser)
      .mockResolvedValueOnce(pendingAssistant);

    await expect(
      service.sendMessage('owner-1', 'conv-1', {
        content: 'سوال در حال پردازش',
        clientMessageId: 'cid-2',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.MESSAGE_IN_PROGRESS,
      httpStatus: HttpStatus.CONFLICT,
    });
  });

  it('regenerates reply when clientMessageId has a failed assistant child', async () => {
    conversationRepo.findOne.mockResolvedValue(makeReadyConversation());
    const existingUser = makeMessage({
      id: 'user-3',
      seq: 5,
      clientMessageId: 'cid-3',
      role: MessageRole.USER,
      content: 'سوال قبلی ناموفق',
    });
    const failedAssistant = makeMessage({
      id: 'asst-3',
      seq: 6,
      parentMessageId: 'user-3',
      role: MessageRole.ASSISTANT,
      status: MessageStatus.FAILED,
      errorCode: ErrorCode.AI_TIMEOUT,
    });

    messageRepo.findOne
      .mockResolvedValueOnce(existingUser)
      .mockResolvedValueOnce(failedAssistant);

    const res = await service.sendMessage('owner-1', 'conv-1', {
      content: 'سوال قبلی ناموفق',
      clientMessageId: 'cid-3',
    });

    expect(aiProvider.generateReply).toHaveBeenCalledTimes(1);
    expect(res.assistantMessage.status).toBe(MessageStatus.COMPLETED);
    expect(res.assistantMessage.content).toBe('پاسخ دستیار');
    expect(conversationRepo.update).toHaveBeenCalledWith(
      { id: 'conv-1' },
      {
        providerConversationRef: 'resp-1',
        title: 'سوال قبلی ناموفق',
      },
    );
  });

  it('recovers from PostgreSQL 23505 unique-violation race on clientMessageId', async () => {
    conversationRepo.findOne.mockResolvedValue(makeReadyConversation());
    const existingUser = makeMessage({
      id: 'user-race',
      clientMessageId: 'cid-race',
      role: MessageRole.USER,
    });
    const completedAssistant = makeMessage({
      id: 'asst-race',
      parentMessageId: 'user-race',
      role: MessageRole.ASSISTANT,
      status: MessageStatus.COMPLETED,
      content: 'پاسخ از درخواست همزمان',
    });

    messageRepo.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existingUser)
      .mockResolvedValueOnce(completedAssistant);

    dataSource.transaction.mockRejectedValueOnce({
      driverError: { code: '23505' },
    });

    const res = await service.sendMessage('owner-1', 'conv-1', {
      content: 'درخواست همزمان',
      clientMessageId: 'cid-race',
    });

    expect(res.assistantMessage.id).toBe('asst-race');
    expect(aiProvider.generateReply).not.toHaveBeenCalled();
  });

  it('marks assistant message failed with errorCode and rethrows when AI provider fails', async () => {
    conversationRepo.findOne.mockResolvedValue(makeReadyConversation());
    const userMsg = makeMessage({ id: 'user-4', seq: 1 });
    const pendingAssistant = makeMessage({
      id: 'asst-4',
      seq: 2,
      parentMessageId: 'user-4',
      role: MessageRole.ASSISTANT,
      status: MessageStatus.PENDING,
      content: '',
    });

    dataSource.transaction.mockResolvedValueOnce({
      userMessage: userMsg,
      assistantMessage: pendingAssistant,
    });

    aiProvider.generateReply.mockRejectedValueOnce(
      new AppError(
        ErrorCode.AI_TIMEOUT,
        HttpStatus.GATEWAY_TIMEOUT,
        'پاسخ‌دهی با تاخیر مواجه شد.',
      ),
    );

    await expect(
      service.sendMessage('owner-1', 'conv-1', { content: 'سوال' }),
    ).rejects.toMatchObject({
      code: ErrorCode.AI_TIMEOUT,
      httpStatus: HttpStatus.GATEWAY_TIMEOUT,
    });

    expect(messageRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'asst-4',
        status: MessageStatus.FAILED,
        errorCode: ErrorCode.AI_TIMEOUT,
      }),
    );
  });

  it('throws 409 FILE_NOT_READY if file is not ready', async () => {
    const conv = makeReadyConversation();
    conv.file!.status = FileStatus.PROCESSING;
    conversationRepo.findOne.mockResolvedValue(conv);

    await expect(
      service.sendMessage('owner-1', 'conv-1', { content: 'سلام' }),
    ).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_READY,
      httpStatus: HttpStatus.CONFLICT,
    });
  });

  it('lists owner conversations with optional fileId filter', async () => {
    const conv = makeReadyConversation();
    conv.title = 'تبدیل فوریه پیوسته';
    conversationRepo.findAndCount.mockResolvedValueOnce([[conv], 1]);

    const res = await service.listConversations('owner-1', {
      limit: 10,
      offset: 0,
      fileId: 'file-1',
    });

    expect(conversationRepo.findAndCount).toHaveBeenCalledWith({
      where: { ownerUserId: 'owner-1', fileId: 'file-1' },
      relations: { file: true },
      order: { updatedAt: 'DESC' },
      take: 10,
      skip: 0,
    });
    expect(res.total).toBe(1);
    expect(res.items[0].title).toBe('تبدیل فوریه پیوسته');
    expect(res.items[0].conversationId).toBe('conv-1');
  });

  it('sanitizes signal-plot blocks in assistant reply (keeps valid, neutralizes invalid)', async () => {
    conversationRepo.findOne.mockResolvedValue(makeReadyConversation());
    const userMsg = makeMessage({
      id: 'user-plot',
      seq: 3,
      content: 'اگر فرکانس دو برابر شود نمودار را رسم کن',
    });
    const pendingAssistant = makeMessage({
      id: 'asst-plot',
      seq: 4,
      parentMessageId: 'user-plot',
      role: MessageRole.ASSISTANT,
      status: MessageStatus.PENDING,
      content: '',
    });

    dataSource.transaction.mockResolvedValueOnce({
      userMessage: userMsg,
      assistantMessage: pendingAssistant,
    });

    messageRepo.find.mockResolvedValueOnce([
      makeMessage({
        id: 'prev-asst',
        seq: 2,
        role: MessageRole.ASSISTANT,
        content: 'پاسخ اولیه با فرکانس f0',
      }),
      makeMessage({
        id: 'prev-user',
        seq: 1,
        role: MessageRole.USER,
        content: 'سیگنال سینوسی را رسم کن',
      }),
    ]);

    aiProvider.generateReply.mockResolvedValueOnce({
      content: [
        'نمودار صحیح:',
        '```signal-plot',
        '{"kind":"discrete","title":"x[n]","samples":[{"x":0,"y":1},{"x":1,"y":0.5}],"extra":"ignored"}',
        '```',
        'نمودار خراب:',
        '```signal-plot',
        '{"kind":"discrete","title":"bad","samples":[{"x":0.5,"y":1},{"x":1,"y":2}]}',
        '```',
      ].join('\n'),
      citations: [],
      model: 'mock',
      providerResponseId: 'resp-plot',
    });

    const res = await service.sendMessage('owner-1', 'conv-1', {
      content: 'اگر فرکانس دو برابر شود نمودار را رسم کن',
    });

    expect(aiProvider.generateReply).toHaveBeenCalledWith(
      expect.objectContaining({
        history: [
          { role: MessageRole.USER, content: 'سیگنال سینوسی را رسم کن' },
          { role: MessageRole.ASSISTANT, content: 'پاسخ اولیه با فرکانس f0' },
        ],
      }),
    );
    expect(res.assistantMessage.content).toContain(
      '{"kind":"discrete","title":"x[n]","samples":[{"x":0,"y":1},{"x":1,"y":0.5}]}',
    );
    expect(res.assistantMessage.content).not.toContain('"extra"');
    expect(res.assistantMessage.content).toContain(INVALID_SIGNAL_PLOT_NOTICE);
    expect(res.assistantMessage.content).not.toContain('"title":"bad"');
  });
});
