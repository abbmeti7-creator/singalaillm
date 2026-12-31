import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AppError } from '../../common/errors/app.error';
import { ErrorCode } from '../../common/errors/error-codes.enum';
import { SESSION_COOKIE_NAME } from '../../sessions/session.middleware';
import { SessionsService } from '../../sessions/sessions.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessionsService: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const signedCookies = request.signedCookies as
      Record<string, unknown> | undefined;
    const rawSid = signedCookies?.[SESSION_COOKIE_NAME];
    const sid = typeof rawSid === 'string' ? rawSid : undefined;

    if (!sid) {
      throw new AppError(
        ErrorCode.UNAUTHORIZED,
        HttpStatus.UNAUTHORIZED,
        'برای انجام این عملیات باید وارد حساب کاربری خود شوید.',
      );
    }

    const session =
      await this.sessionsService.findValidAuthenticatedSession(sid);
    if (!session || !session.userId) {
      throw new AppError(
        ErrorCode.UNAUTHORIZED,
        HttpStatus.UNAUTHORIZED,
        'نشست شما معتبر نیست یا منقضی شده است. لطفاً دوباره وارد شوید.',
      );
    }

    request.sessionId = session.id;
    request.userId = session.userId;
    return true;
  }
}
