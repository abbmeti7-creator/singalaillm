import { ApiProperty } from '@nestjs/swagger';
import { FileStatus } from '../../database/entities/file.entity';

export class UploadFileResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  fileId!: string;

  @ApiProperty({ example: 'signals-and-systems.pdf' })
  fileName!: string;

  @ApiProperty({ enum: FileStatus, example: FileStatus.PROCESSING })
  status!: FileStatus;
}
