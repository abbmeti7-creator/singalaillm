import {
  createParamDecorator,
  ExecutionContext,
  HttpStatus,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from '../errors/app.error';
import { ErrorCode } from '../errors/error-codes.enum';

export const CurrentSession = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest<Request>();
    if (!request.sessionId) {
      throw new AppError(
        ErrorCode.INTERNAL_ERROR,
        HttpStatus.INTERNAL_SERVER_ERROR,
        'نشست کاربری در دسترس نیست.',
      );
    }
    return request.sessionId;
  },
);
