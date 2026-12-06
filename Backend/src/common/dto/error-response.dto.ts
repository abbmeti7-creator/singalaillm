import { ApiProperty } from '@nestjs/swagger';
import { ErrorCode } from '../errors/error-codes.enum';

export class ErrorDetailDto {
  @ApiProperty({ enum: ErrorCode, example: ErrorCode.FILE_NOT_READY })
  code!: ErrorCode;

  @ApiProperty({ example: 'فایل هنوز آماده نشده است.' })
  message!: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  requestId!: string;
}

export class ErrorResponseDto {
  @ApiProperty({ type: ErrorDetailDto })
  error!: ErrorDetailDto;
}
