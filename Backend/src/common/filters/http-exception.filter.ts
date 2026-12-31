import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  PayloadTooLargeException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerException } from '@nestjs/throttler';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';
import { AppError } from '../errors/app.error';
import { ErrorCode } from '../errors/error-codes.enum';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(private readonly configService?: ConfigService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const requestId = request.requestId ?? randomUUID();
    const maxFileSizeMb =
      this.configService?.get<number>('files.maxFileSizeMb') ?? 50;

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = ErrorCode.INTERNAL_ERROR;
    let message = 'خطای داخلی سرور رخ داد. لطفاً دوباره تلاش کنید.';

    if (exception instanceof AppError) {
      status = exception.httpStatus;
      code = exception.code;
      message = exception.message;
    } else if (exception instanceof ThrottlerException) {
      status = HttpStatus.TOO_MANY_REQUESTS;
      code = ErrorCode.RATE_LIMITED;
      message =
        'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.';
    } else if (
      exception instanceof PayloadTooLargeException ||
      this.isMulterFileSizeError(exception)
    ) {
      status = HttpStatus.PAYLOAD_TOO_LARGE;
      code = ErrorCode.FILE_TOO_LARGE;
      message = `حجم فایل بیش از سقف مجاز (${maxFileSizeMb} مگابایت) است.`;
    } else if (exception instanceof UnauthorizedException) {
      status = HttpStatus.UNAUTHORIZED;
      code = ErrorCode.UNAUTHORIZED;
      message = 'برای انجام این عملیات باید وارد حساب کاربری خود شوید.';
    } else if (exception instanceof BadRequestException) {
      status = HttpStatus.BAD_REQUEST;
      code = ErrorCode.VALIDATION_ERROR;
      message = 'ورودی ارسال‌شده معتبر نیست.';
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      code =
        status === Number(HttpStatus.UNAUTHORIZED)
          ? ErrorCode.UNAUTHORIZED
          : status === Number(HttpStatus.BAD_REQUEST)
            ? ErrorCode.VALIDATION_ERROR
            : status === Number(HttpStatus.TOO_MANY_REQUESTS)
              ? ErrorCode.RATE_LIMITED
              : status === Number(HttpStatus.PAYLOAD_TOO_LARGE)
                ? ErrorCode.FILE_TOO_LARGE
                : ErrorCode.INTERNAL_ERROR;
      if (code === ErrorCode.UNAUTHORIZED) {
        message = 'برای انجام این عملیات باید وارد حساب کاربری خود شوید.';
      } else if (code === ErrorCode.FILE_TOO_LARGE) {
        message = `حجم فایل بیش از سقف مجاز (${maxFileSizeMb} مگابایت) است.`;
      } else if (code === ErrorCode.VALIDATION_ERROR) {
        message = 'ورودی ارسال‌شده معتبر نیست.';
      } else if (status === Number(HttpStatus.NOT_FOUND)) {
        message = 'منبع درخواستی یافت نشد.';
      }
    }

    if (status >= Number(HttpStatus.INTERNAL_SERVER_ERROR)) {
      this.logger.error(
        `[${requestId}] ${request.method} ${request.url} -> ${status} (${code})`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(
        `[${requestId}] ${request.method} ${request.url} -> ${status} (${code})`,
      );
    }

    response.setHeader('X-Request-Id', requestId);
    response.status(status).json({
      error: {
        code,
        message,
        requestId,
      },
    });
  }

  private isMulterFileSizeError(exception: unknown): boolean {
    if (!exception || typeof exception !== 'object') {
      return false;
    }
    const maybeErr = exception as { code?: unknown; message?: unknown };
    return (
      maybeErr.code === 'LIMIT_FILE_SIZE' ||
      (typeof maybeErr.message === 'string' &&
        maybeErr.message.includes('File too large'))
    );
  }
}
