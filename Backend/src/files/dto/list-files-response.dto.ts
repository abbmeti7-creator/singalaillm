import { ApiProperty } from '@nestjs/swagger';
import { FileStatusResponseDto } from './file-status-response.dto';

export class ListFilesResponseDto {
  @ApiProperty({ type: [FileStatusResponseDto] })
  items!: FileStatusResponseDto[];

  @ApiProperty({ example: 3 })
  total!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 0 })
  offset!: number;
}
