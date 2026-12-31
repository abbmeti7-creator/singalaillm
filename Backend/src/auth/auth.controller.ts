import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentSession } from '../common/decorators/current-session.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { SESSION_COOKIE_NAME } from '../sessions/session.middleware';
import { SessionsService } from '../sessions/sessions.service';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { AuthResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly cookieSecure: boolean;

  constructor(
    private readonly authService: AuthService,
    private readonly sessionsService: SessionsService,
    private readonly configService: ConfigService,
  ) {
    this.cookieSecure =
      this.configService.get<boolean>('session.cookieSecure') ?? false;
  }

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a new user account and start a session' })
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 409, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const { user, sessionId } = await this.authService.register(dto);
    this.setSessionCookie(res, sessionId);
    return { user };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Log in with email and password' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const { user, sessionId } = await this.authService.login(dto);
    this.setSessionCookie(res, sessionId);
    return { user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke current session and clear auth cookie' })
  @ApiNoContentResponse()
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  async logout(
    @CurrentSession() sessionId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.logout(sessionId);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      signed: true,
      sameSite: 'lax',
      secure: this.cookieSecure,
      path: '/',
    });
  }

  @Get('me')
  @ApiOperation({ summary: 'Get currently authenticated user profile' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  me(@CurrentUser() userId: string): Promise<AuthResponseDto> {
    return this.authService.me(userId);
  }

  private setSessionCookie(res: Response, sessionId: string): void {
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      httpOnly: true,
      signed: true,
      sameSite: 'lax',
      secure: this.cookieSecure,
      maxAge: this.sessionsService.getTtlMs(),
      path: '/',
    });
  }
}
