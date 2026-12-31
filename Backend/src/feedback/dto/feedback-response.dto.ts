import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  FeedbackErrorCategory,
  FeedbackRating,
} from '../../database/entities/message-feedback.entity';

export class FeedbackResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '770e8400-e29b-41d4-a716-446655440001',
  })
  id!: string;

  @ApiProperty({
    format: 'uuid',
    example: '770e8400-e29b-41d4-a716-446655440002',
  })
  messageId!: string;

  @ApiProperty({
    enum: FeedbackRating,
    example: FeedbackRating.HELPFUL,
  })
  rating!: FeedbackRating;

  @ApiPropertyOptional({
    enum: FeedbackErrorCategory,
    nullable: true,
    example: null,
  })
  errorCategory!: FeedbackErrorCategory | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'توضیح بسیار دقیق و واضح بود.',
  })
  comment!: string | null;

  @ApiProperty({ example: '2026-12-31T12:00:00.000Z' })
  createdAt!: string;
}
