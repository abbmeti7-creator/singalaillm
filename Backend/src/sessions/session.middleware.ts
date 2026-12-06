import { Injectable, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import { SessionsService } from './sessions.service';

export const SESSION_COOKIE_NAME = 'sid';

@Injectable()
export class SessionMiddleware implements NestMiddleware {
  private readonly cookieSecure: boolean;

  constructor(
    private readonly sessionsService: SessionsService,
    private readonly configService: ConfigService,
  ) {
    this.cookieSecure =
      this.configService.get<boolean>('session.cookieSecure') ?? false;
  }

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const signedCookies = req.signedCookies as
        Record<string, unknown> | undefined;
      const rawSid = signedCookies?.[SESSION_COOKIE_NAME];
      const existingSid = typeof rawSid === 'string' ? rawSid : undefined;

      if (existingSid) {
        const session =
          await this.sessionsService.findValidSession(existingSid);
        if (session) {
          req.sessionId = session.id;
          next();
          return;
        }
      }

      const newSession = await this.sessionsService.createSession();
      req.sessionId = newSession.id;
      res.cookie(SESSION_COOKIE_NAME, newSession.id, {
        httpOnly: true,
        signed: true,
        sameSite: 'lax',
        secure: this.cookieSecure,
        maxAge: this.sessionsService.getTtlMs(),
        path: '/',
      });
      next();
    } catch (error) {
      next(error);
    }
  }
}
