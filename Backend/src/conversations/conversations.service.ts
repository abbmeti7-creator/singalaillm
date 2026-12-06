import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppError } from '../common/errors/app.error';
import { ErrorCode } from '../common/errors/error-codes.enum';
import { ConversationEntity } from '../database/entities/conversation.entity';
import { FileEntity, FileStatus } from '../database/entities/file.entity';
import {
  ConversationDetailResponseDto,
  CreateConversationResponseDto,
} from './dto/conversation-response.dto';

@Injectable()
export class ConversationsService {
  constructor(
    @InjectRepository(ConversationEntity)
    private readonly conversationRepo: Repository<ConversationEntity>,
    @InjectRepository(FileEntity)
    private readonly fileRepo: Repository<FileEntity>,
  ) {}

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
      fileName: conversation.file.originalName,
      createdAt: conversation.createdAt.toISOString(),
    };
  }
}
