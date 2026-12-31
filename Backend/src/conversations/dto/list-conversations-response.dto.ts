import { ApiProperty } from '@nestjs/swagger';
import { ConversationDetailResponseDto } from './conversation-response.dto';

export class ListConversationsResponseDto {
  @ApiProperty({ type: [ConversationDetailResponseDto] })
  items!: ConversationDetailResponseDto[];

  @ApiProperty({ example: 5 })
  total!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 0 })
  offset!: number;
}
