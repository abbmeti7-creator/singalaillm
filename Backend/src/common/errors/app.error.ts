import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from './error-codes.enum';

export class AppError extends HttpException {
  public readonly code: ErrorCode;
  public readonly httpStatus: HttpStatus;

  constructor(code: ErrorCode, httpStatus: HttpStatus, message: string) {
    super(message, httpStatus);
    this.code = code;
    this.httpStatus = httpStatus;
  }
}
