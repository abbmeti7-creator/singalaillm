import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppError } from '../common/errors/app.error';
import { ErrorCode } from '../common/errors/error-codes.enum';
import { MessageFeedbackEntity } from '../database/entities/message-feedback.entity';
import {
  MessageEntity,
  MessageRole,
} from '../database/entities/message.entity';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { FeedbackResponseDto } from './dto/feedback-response.dto';

@Injectable()
export class FeedbackService {
  constructor(
    @InjectRepository(MessageFeedbackEntity)
    private readonly feedbackRepo: Repository<MessageFeedbackEntity>,
    @InjectRepository(MessageEntity)
    private readonly messageRepo: Repository<MessageEntity>,
  ) {}

  async submitFeedback(
    userId: string,
    messageId: string,
    dto: CreateFeedbackDto,
  ): Promise<FeedbackResponseDto> {
    const message = await this.messageRepo.findOne({
      where: {
        id: messageId,
        conversation: { ownerUserId: userId },
      },
      relations: { conversation: true },
    });

    if (!message || !message.conversation) {
      throw new AppError(
        ErrorCode.MESSAGE_NOT_FOUND,
        HttpStatus.NOT_FOUND,
        'پیام درخواستی یافت نشد.',
      );
    }

    if (message.role !== MessageRole.ASSISTANT) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
        'ثبت بازخورد فقط برای پاسخ‌های دستیار امکان‌پذیر است.',
      );
    }

    const normalizedComment =
      dto.comment !== undefined && dto.comment.trim().length > 0
        ? dto.comment.trim()
        : null;

    await this.feedbackRepo.upsert(
      {
        userId,
        messageId: message.id,
        rating: dto.rating,
        errorCategory: dto.errorCategory ?? null,
        comment: normalizedComment,
      },
      ['userId', 'messageId'],
    );

    const saved = await this.feedbackRepo.findOneOrFail({
      where: { userId, messageId: message.id },
    });

    return {
      id: saved.id,
      messageId: saved.messageId,
      rating: saved.rating,
      errorCategory: saved.errorCategory,
      comment: saved.comment,
      createdAt: saved.createdAt.toISOString(),
    };
  }
}
