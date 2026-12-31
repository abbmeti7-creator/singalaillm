import {
  createParamDecorator,
  ExecutionContext,
  HttpStatus,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from '../../common/errors/app.error';
import { ErrorCode } from '../../common/errors/error-codes.enum';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest<Request>();
    if (!request.userId) {
      throw new AppError(
        ErrorCode.UNAUTHORIZED,
        HttpStatus.UNAUTHORIZED,
        'برای انجام این عملیات باید وارد حساب کاربری خود شوید.',
      );
    }
    return request.userId;
  },
);
