import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  MessageRole,
  MessageStatus,
} from '../../database/entities/message.entity';

export class CitationDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'file-abc123',
  })
  fileId!: string | null;

  @ApiProperty({ example: 'signals-and-systems.pdf' })
  fileName!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'کانولوشن گسسته به صورت مجموع تعریف می‌شود...',
  })
  quote!: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 5,
    description:
      'Verified 1-based PDF page number when available, or null when unverified',
  })
  page!: number | null;
}

export class MessageItemDto {
  @ApiProperty({
    format: 'uuid',
    example: '770e8400-e29b-41d4-a716-446655440002',
  })
  id!: string;

  @ApiProperty({ enum: MessageRole, example: MessageRole.ASSISTANT })
  role!: MessageRole;

  @ApiProperty({ enum: MessageStatus, example: MessageStatus.COMPLETED })
  status!: MessageStatus;

  @ApiProperty({ example: 'پاسخ فارسی همراه با فرمول‌های LaTeX...' })
  content!: string;

  @ApiProperty({ type: [CitationDto] })
  citations!: CitationDto[];

  @ApiProperty({ example: '2026-12-06T12:00:00.000Z' })
  createdAt!: string;
}

export class SendMessageResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '660e8400-e29b-41d4-a716-446655440001',
  })
  conversationId!: string;

  @ApiProperty({
    format: 'uuid',
    example: '770e8400-e29b-41d4-a716-446655440001',
  })
  userMessageId!: string;

  @ApiProperty({ type: MessageItemDto })
  assistantMessage!: MessageItemDto;
}
