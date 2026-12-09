import { ApiProperty } from '@nestjs/swagger';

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

  @ApiProperty({ example: '2026-12-06T12:00:00.000Z' })
  createdAt!: string;
}
