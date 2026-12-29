import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, LessThan, MoreThan, Repository } from 'typeorm';
import {
  AI_PROVIDER,
  type AiProvider,
  type AiProviderType,
  isVectorStoreCompatibleWithProvider,
} from '../ai/ai-provider.interface';
import { PROMPT_VERSION } from '../ai/prompts/tutor.prompt';
import { restorePdfFilename } from '../files/pdf-filename';
import { AppError } from '../common/errors/app.error';
import { ErrorCode } from '../common/errors/error-codes.enum';
import { ConversationEntity } from '../database/entities/conversation.entity';
import { FileEntity, FileStatus } from '../database/entities/file.entity';
import {
  MessageEntity,
  MessageRole,
  MessageStatus,
} from '../database/entities/message.entity';
import {
  ConversationDetailResponseDto,
  CreateConversationResponseDto,
} from './dto/conversation-response.dto';
import { ListMessagesQueryDto } from './dto/list-messages-query.dto';
import { ListMessagesResponseDto } from './dto/list-messages-response.dto';
import {
  MessageItemDto,
  SendMessageResponseDto,
} from './dto/send-message-response.dto';
import { SendMessageDto } from './dto/send-message.dto';

type IdempotentResolution =
  | { kind: 'not_found' }
  | { kind: 'completed'; response: SendMessageResponseDto }
  | {
      kind: 'generate';
      userMessage: MessageEntity;
      assistantMessage: MessageEntity;
    };

@Injectable()
export class ConversationsService {
  private readonly historyLimit: number;
  private readonly aiProviderType: AiProviderType;

  constructor(
    @InjectRepository(ConversationEntity)
    private readonly conversationRepo: Repository<ConversationEntity>,
    @InjectRepository(FileEntity)
    private readonly fileRepo: Repository<FileEntity>,
    @InjectRepository(MessageEntity)
    private readonly messageRepo: Repository<MessageEntity>,
    private readonly dataSource: DataSource,
    @Inject(AI_PROVIDER)
    private readonly aiProvider: AiProvider,
    private readonly configService: ConfigService,
  ) {
    this.historyLimit = this.configService.get<number>('ai.historyLimit') ?? 20;
    this.aiProviderType =
      this.configService.get<AiProviderType>('ai.provider') ?? 'mock';
  }

  async createConversation(
    sessionId: string,
    fileId: string,
  ): Promise<CreateConversationResponseDto> {
    const file = await this.fileRepo.findOne({
      where: { id: fileId, sessionId },
    });

    if (!file) {
      throw new AppError(
        ErrorCode.FILE_NOT_FOUND,
        HttpStatus.NOT_FOUND,
        'فایل درخواستی یافت نشد.',
      );
    }

    if (file.status !== FileStatus.READY) {
      throw new AppError(
        ErrorCode.FILE_NOT_READY,
        HttpStatus.CONFLICT,
        'فایل هنوز آماده نشده است.',
      );
    }

    if (
      !isVectorStoreCompatibleWithProvider(
        this.aiProviderType,
        file.providerVectorStoreId,
      )
    ) {
      throw new AppError(
        ErrorCode.FILE_PROVIDER_MISMATCH,
        HttpStatus.CONFLICT,
        'این فایل با ارائه‌دهندهٔ هوش مصنوعی دیگری پردازش شده است. لطفاً فایل را دوباره پردازش (retry) کنید.',
      );
    }

    const conversation = this.conversationRepo.create({
      sessionId,
      fileId: file.id,
    });
    const saved = await this.conversationRepo.save(conversation);

    return {
      conversationId: saved.id,
      fileId: saved.fileId,
    };
  }

  async getConversation(
    sessionId: string,
    conversationId: string,
  ): Promise<ConversationDetailResponseDto> {
    const conversation = await this.conversationRepo.findOne({
      where: { id: conversationId, sessionId },
      relations: { file: true },
    });

    if (!conversation || !conversation.file) {
      throw new AppError(
        ErrorCode.CONVERSATION_NOT_FOUND,
        HttpStatus.NOT_FOUND,
        'گفتگوی درخواستی یافت نشد.',
      );
    }

    return {
      conversationId: conversation.id,
      fileId: conversation.fileId,
      fileName: restorePdfFilename(conversation.file.originalName),
      createdAt: conversation.createdAt.toISOString(),
    };
  }

  async sendMessage(
    sessionId: string,
    conversationId: string,
    dto: SendMessageDto,
  ): Promise<SendMessageResponseDto> {
    const conversation = await this.conversationRepo.findOne({
      where: { id: conversationId, sessionId },
      relations: { file: true },
    });

    if (!conversation || !conversation.file) {
      throw new AppError(
        ErrorCode.CONVERSATION_NOT_FOUND,
        HttpStatus.NOT_FOUND,
        'گفتگوی درخواستی یافت نشد.',
      );
    }

    if (
      conversation.file.status !== FileStatus.READY ||
      !conversation.file.providerVectorStoreId
    ) {
      throw new AppError(
        ErrorCode.FILE_NOT_READY,
        HttpStatus.CONFLICT,
        'فایل هنوز آماده نشده است.',
      );
    }

    if (
      !isVectorStoreCompatibleWithProvider(
        this.aiProviderType,
        conversation.file.providerVectorStoreId,
      )
    ) {
      throw new AppError(
        ErrorCode.FILE_PROVIDER_MISMATCH,
        HttpStatus.CONFLICT,
        'این فایل با ارائه‌دهندهٔ هوش مصنوعی دیگری پردازش شده است. لطفاً فایل را دوباره پردازش (retry) کنید.',
      );
    }

    let userMessage: MessageEntity;
    let assistantMessage: MessageEntity;

    if (dto.clientMessageId) {
      const resolved = await this.resolveIdempotentTurn(
        conversation.id,
        dto.clientMessageId,
      );
      if (resolved.kind === 'completed') {
        return resolved.response;
      }
      if (resolved.kind === 'generate') {
        userMessage = resolved.userMessage;
        assistantMessage = resolved.assistantMessage;
      } else {
        const created = await this.createTurnWithRaceRecovery(
          conversation.id,
          dto,
        );
        if (created.kind === 'completed') {
          return created.response;
        }
        userMessage = created.userMessage;
        assistantMessage = created.assistantMessage;
      }
    } else {
      const created = await this.createTurnTransaction(conversation.id, dto);
      userMessage = created.userMessage;
      assistantMessage = created.assistantMessage;
    }

    const recentCompleted = await this.messageRepo.find({
      where: {
        conversationId: conversation.id,
        status: MessageStatus.COMPLETED,
        seq: LessThan(userMessage.seq),
      },
      order: { seq: 'DESC' },
      take: this.historyLimit,
    });

    const history = recentCompleted.reverse().map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    try {
      const reply = await this.aiProvider.generateReply({
        vectorStoreId: conversation.file.providerVectorStoreId,
        fileName: restorePdfFilename(conversation.file.originalName),
        history,
        userMessage: userMessage.content,
      });

      assistantMessage.status = MessageStatus.COMPLETED;
      assistantMessage.content = reply.content;
      assistantMessage.citationsJson = reply.citations;
      assistantMessage.model = reply.model;
      assistantMessage.promptVersion = PROMPT_VERSION;
      assistantMessage.errorCode = null;
      const savedAssistant = await this.messageRepo.save(assistantMessage);

      await this.conversationRepo.update(
        { id: conversation.id },
        { providerConversationRef: reply.providerResponseId },
      );

      return {
        conversationId: conversation.id,
        userMessageId: userMessage.id,
        assistantMessage: this.toMessageItemDto(savedAssistant),
      };
    } catch (error) {
      const errorCode =
        error instanceof AppError ? error.code : ErrorCode.AI_PROVIDER_ERROR;

      assistantMessage.status = MessageStatus.FAILED;
      assistantMessage.errorCode = errorCode;
      await this.messageRepo.save(assistantMessage);

      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        ErrorCode.AI_PROVIDER_ERROR,
        HttpStatus.BAD_GATEWAY,
        'ارتباط با سرویس هوش مصنوعی با خطا مواجه شد. لطفاً دوباره تلاش کنید.',
      );
    }
  }

  async listMessages(
    sessionId: string,
    conversationId: string,
    query: ListMessagesQueryDto,
  ): Promise<ListMessagesResponseDto> {
    const conversation = await this.conversationRepo.findOne({
      where: { id: conversationId, sessionId },
    });

    if (!conversation) {
      throw new AppError(
        ErrorCode.CONVERSATION_NOT_FOUND,
        HttpStatus.NOT_FOUND,
        'گفتگوی درخواستی یافت نشد.',
      );
    }

    const limit = query.limit ?? 50;
    const where =
      query.afterSeq !== undefined
        ? { conversationId: conversation.id, seq: MoreThan(query.afterSeq) }
        : { conversationId: conversation.id };

    const rows = await this.messageRepo.find({
      where,
      order: { seq: 'ASC' },
      take: limit + 1,
    });

    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor =
      hasMore && items.length > 0 ? items[items.length - 1].seq : null;

    return {
      messages: items.map((msg) => this.toMessageItemDto(msg)),
      nextCursor,
    };
  }

  private async resolveIdempotentTurn(
    conversationId: string,
    clientMessageId: string,
  ): Promise<IdempotentResolution> {
    const existingUser = await this.messageRepo.findOne({
      where: {
        conversationId,
        clientMessageId,
        role: MessageRole.USER,
      },
    });

    if (!existingUser) {
      return { kind: 'not_found' };
    }

    let assistant = await this.messageRepo.findOne({
      where: {
        conversationId,
        parentMessageId: existingUser.id,
        role: MessageRole.ASSISTANT,
      },
    });

    if (assistant?.status === MessageStatus.COMPLETED) {
      return {
        kind: 'completed',
        response: {
          conversationId,
          userMessageId: existingUser.id,
          assistantMessage: this.toMessageItemDto(assistant),
        },
      };
    }

    if (assistant?.status === MessageStatus.PENDING) {
      throw new AppError(
        ErrorCode.MESSAGE_IN_PROGRESS,
        HttpStatus.CONFLICT,
        'پاسخ این پیام در حال پردازش است. لطفاً کمی صبر کنید.',
      );
    }

    if (assistant) {
      assistant.status = MessageStatus.PENDING;
      assistant.content = '';
      assistant.citationsJson = [];
      assistant.errorCode = null;
      assistant = await this.messageRepo.save(assistant);
    } else {
      assistant = await this.messageRepo.save(
        this.messageRepo.create({
          conversationId,
          parentMessageId: existingUser.id,
          role: MessageRole.ASSISTANT,
          content: '',
          status: MessageStatus.PENDING,
          citationsJson: [],
        }),
      );
    }

    return {
      kind: 'generate',
      userMessage: existingUser,
      assistantMessage: assistant,
    };
  }

  private async createTurnWithRaceRecovery(
    conversationId: string,
    dto: SendMessageDto,
  ): Promise<Exclude<IdempotentResolution, { kind: 'not_found' }>> {
    try {
      const created = await this.createTurnTransaction(conversationId, dto);
      return {
        kind: 'generate',
        userMessage: created.userMessage,
        assistantMessage: created.assistantMessage,
      };
    } catch (error) {
      if (this.isUniqueViolation(error) && dto.clientMessageId) {
        const resolved = await this.resolveIdempotentTurn(
          conversationId,
          dto.clientMessageId,
        );
        if (resolved.kind !== 'not_found') {
          return resolved;
        }
      }
      throw error;
    }
  }

  private async createTurnTransaction(
    conversationId: string,
    dto: SendMessageDto,
  ): Promise<{ userMessage: MessageEntity; assistantMessage: MessageEntity }> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(MessageEntity);

      const userMessage = await repo.save(
        repo.create({
          conversationId,
          clientMessageId: dto.clientMessageId ?? null,
          role: MessageRole.USER,
          content: dto.content,
          status: MessageStatus.COMPLETED,
          citationsJson: [],
        }),
      );

      const assistantMessage = await repo.save(
        repo.create({
          conversationId,
          parentMessageId: userMessage.id,
          role: MessageRole.ASSISTANT,
          content: '',
          status: MessageStatus.PENDING,
          citationsJson: [],
        }),
      );

      return { userMessage, assistantMessage };
    });
  }

  private isUniqueViolation(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }
    const err = error as {
      code?: unknown;
      driverError?: { code?: unknown };
    };
    return err.code === '23505' || err.driverError?.code === '23505';
  }

  private toMessageItemDto(message: MessageEntity): MessageItemDto {
    return {
      id: message.id,
      role: message.role,
      status: message.status,
      content: message.content,
      citations: message.citationsJson ?? [],
      createdAt: message.createdAt.toISOString(),
    };
  }
}
