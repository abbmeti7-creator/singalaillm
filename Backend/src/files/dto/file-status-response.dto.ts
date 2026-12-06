import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FileStatus } from '../../database/entities/file.entity';

export class FileStatusResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  fileId!: string;

  @ApiProperty({ example: 'signals-and-systems.pdf' })
  fileName!: string;

  @ApiProperty({ enum: FileStatus, example: FileStatus.READY })
  status!: FileStatus;

  @ApiPropertyOptional({ type: String, nullable: true, example: null })
  errorMessage!: string | null;

  @ApiProperty({ example: 1048576 })
  sizeBytes!: number;

  @ApiProperty({ example: '2026-12-06T00:00:00.000Z' })
  createdAt!: string;
}
