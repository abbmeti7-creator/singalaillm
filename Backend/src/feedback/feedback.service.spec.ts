import { HttpStatus } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ErrorCode } from '../common/errors/error-codes.enum';
import { ConversationEntity } from '../database/entities/conversation.entity';
import {
  FeedbackErrorCategory,
  FeedbackRating,
  MessageFeedbackEntity,
} from '../database/entities/message-feedback.entity';
import {
  MessageEntity,
  MessageRole,
} from '../database/entities/message.entity';
import { FeedbackService } from './feedback.service';

function makeOwnedMessage(role: MessageRole): MessageEntity {
  const conversation = Object.assign(new ConversationEntity(), {
    id: 'conv-1',
    ownerUserId: 'user-a',
  });
  return Object.assign(new MessageEntity(), {
    id: 'msg-1',
    conversationId: 'conv-1',
    role,
    conversation,
  });
}

describe('FeedbackService', () => {
  let service: FeedbackService;
  let feedbackRepo: {
    upsert: jest.Mock;
    findOneOrFail: jest.Mock;
  };
  let messageRepo: {
    findOne: jest.Mock;
  };

  beforeEach(() => {
    feedbackRepo = {
      upsert: jest.fn().mockResolvedValue(undefined),
      findOneOrFail: jest.fn(),
    };
    messageRepo = {
      findOne: jest.fn(),
    };

    service = new FeedbackService(
      feedbackRepo as unknown as Repository<MessageFeedbackEntity>,
      messageRepo as unknown as Repository<MessageEntity>,
    );
  });

  it('upserts feedback for an owned assistant message and trims comment', async () => {
    messageRepo.findOne.mockResolvedValueOnce(
      makeOwnedMessage(MessageRole.ASSISTANT),
    );
    feedbackRepo.findOneOrFail.mockResolvedValueOnce(
      Object.assign(new MessageFeedbackEntity(), {
        id: 'fb-1',
        userId: 'user-a',
        messageId: 'msg-1',
        rating: FeedbackRating.UNHELPFUL,
        errorCategory: FeedbackErrorCategory.MATH_ERROR,
        comment: 'علامت منفی جا افتاد',
        createdAt: new Date('2026-12-31T12:00:00.000Z'),
      }),
    );

    const res = await service.submitFeedback('user-a', 'msg-1', {
      rating: FeedbackRating.UNHELPFUL,
      errorCategory: FeedbackErrorCategory.MATH_ERROR,
      comment: '  علامت منفی جا افتاد  ',
    });

    expect(messageRepo.findOne).toHaveBeenCalledWith({
      where: {
        id: 'msg-1',
        conversation: { ownerUserId: 'user-a' },
      },
      relations: { conversation: true },
    });
    expect(feedbackRepo.upsert).toHaveBeenCalledWith(
      {
        userId: 'user-a',
        messageId: 'msg-1',
        rating: FeedbackRating.UNHELPFUL,
        errorCategory: FeedbackErrorCategory.MATH_ERROR,
        comment: 'علامت منفی جا افتاد',
      },
      ['userId', 'messageId'],
    );
    expect(res).toEqual({
      id: 'fb-1',
      messageId: 'msg-1',
      rating: FeedbackRating.UNHELPFUL,
      errorCategory: FeedbackErrorCategory.MATH_ERROR,
      comment: 'علامت منفی جا افتاد',
      createdAt: '2026-12-31T12:00:00.000Z',
    });
  });

  it('normalizes empty comment and omitted errorCategory to null', async () => {
    messageRepo.findOne.mockResolvedValueOnce(
      makeOwnedMessage(MessageRole.ASSISTANT),
    );
    feedbackRepo.findOneOrFail.mockResolvedValueOnce(
      Object.assign(new MessageFeedbackEntity(), {
        id: 'fb-1',
        userId: 'user-a',
        messageId: 'msg-1',
        rating: FeedbackRating.HELPFUL,
        errorCategory: null,
        comment: null,
        createdAt: new Date('2026-12-31T12:00:00.000Z'),
      }),
    );

    const res = await service.submitFeedback('user-a', 'msg-1', {
      rating: FeedbackRating.HELPFUL,
      comment: '   ',
    });

    expect(feedbackRepo.upsert).toHaveBeenCalledWith(
      {
        userId: 'user-a',
        messageId: 'msg-1',
        rating: FeedbackRating.HELPFUL,
        errorCategory: null,
        comment: null,
      },
      ['userId', 'messageId'],
    );
    expect(res.errorCategory).toBeNull();
    expect(res.comment).toBeNull();
  });

  it('throws 404 MESSAGE_NOT_FOUND when message does not exist or belongs to another user', async () => {
    messageRepo.findOne.mockResolvedValueOnce(null);

    await expect(
      service.submitFeedback('user-b', 'msg-1', {
        rating: FeedbackRating.HELPFUL,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.MESSAGE_NOT_FOUND,
      httpStatus: HttpStatus.NOT_FOUND,
    });
    expect(feedbackRepo.upsert).not.toHaveBeenCalled();
  });

  it('throws 400 VALIDATION_ERROR when attempting to submit feedback on a user message', async () => {
    messageRepo.findOne.mockResolvedValueOnce(
      makeOwnedMessage(MessageRole.USER),
    );

    await expect(
      service.submitFeedback('user-a', 'msg-1', {
        rating: FeedbackRating.HELPFUL,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_ERROR,
      httpStatus: HttpStatus.BAD_REQUEST,
    });
    expect(feedbackRepo.upsert).not.toHaveBeenCalled();
  });
});
