import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateConversationResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '660e8400-e29b-41d4-a716-446655440001',
  })
  conversationId!: string;

  @ApiProperty({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  fileId!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: null,
  })
  title!: string | null;
}

export class ConversationDetailResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '660e8400-e29b-41d4-a716-446655440001',
  })
  conversationId!: string;

  @ApiProperty({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  fileId!: string;

  @ApiProperty({ example: 'signals-and-systems.pdf' })
  fileName!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'تفاوت کانولوشن گسسته و پیوسته چیست؟',
  })
  title!: string | null;

  @ApiProperty({ example: '2026-12-06T12:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-12-06T12:05:00.000Z' })
  updatedAt!: string;
}
