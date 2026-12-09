import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MessageItemDto } from './send-message-response.dto';

export class ListMessagesResponseDto {
  @ApiProperty({ type: [MessageItemDto] })
  messages!: MessageItemDto[];

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 42,
    description: 'Sequence cursor for fetching the next page, or null if end',
  })
  nextCursor!: number | null;
}
