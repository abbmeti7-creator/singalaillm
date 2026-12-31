import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppError } from '../common/errors/app.error';
import { ErrorCode } from '../common/errors/error-codes.enum';
import { UserEntity } from '../database/entities/user.entity';
import { SessionsService } from '../sessions/sessions.service';
import { AuthResponseDto, AuthUserDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { PasswordService } from './password.service';

// Pre-computed dummy bcrypt hash to equalize timing when email does not exist.
const DUMMY_BCRYPT_HASH =
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    private readonly passwordService: PasswordService,
    private readonly sessionsService: SessionsService,
  ) {}

  async register(
    dto: RegisterDto,
  ): Promise<{ user: AuthUserDto; sessionId: string }> {
    const emailNormalized = dto.email.trim().toLowerCase();
    const passwordHash = await this.passwordService.hash(dto.password);

    let savedUser: UserEntity;
    try {
      const entity = this.userRepo.create({
        emailNormalized,
        passwordHash,
      });
      savedUser = await this.userRepo.save(entity);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new AppError(
          ErrorCode.EMAIL_ALREADY_EXISTS,
          HttpStatus.CONFLICT,
          'این ایمیل قبلاً ثبت شده است.',
        );
      }
      throw error;
    }

    const session = await this.sessionsService.createAuthenticatedSession(
      savedUser.id,
    );

    return {
      user: this.toAuthUserDto(savedUser),
      sessionId: session.id,
    };
  }

  async login(
    dto: LoginDto,
  ): Promise<{ user: AuthUserDto; sessionId: string }> {
    const emailNormalized = dto.email.trim().toLowerCase();
    const user = await this.userRepo.findOne({
      where: { emailNormalized },
    });

    const hashToCompare = user ? user.passwordHash : DUMMY_BCRYPT_HASH;
    const isValid = await this.passwordService.compare(
      dto.password,
      hashToCompare,
    );

    if (!user || !isValid) {
      throw new AppError(
        ErrorCode.INVALID_CREDENTIALS,
        HttpStatus.UNAUTHORIZED,
        'ایمیل یا رمز عبور اشتباه است.',
      );
    }

    const session = await this.sessionsService.createAuthenticatedSession(
      user.id,
    );

    return {
      user: this.toAuthUserDto(user),
      sessionId: session.id,
    };
  }

  async logout(sessionId: string): Promise<void> {
    await this.sessionsService.revokeSession(sessionId);
  }

  async me(userId: string): Promise<AuthResponseDto> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new AppError(
        ErrorCode.UNAUTHORIZED,
        HttpStatus.UNAUTHORIZED,
        'حساب کاربری معتبر یافت نشد.',
      );
    }
    return {
      user: this.toAuthUserDto(user),
    };
  }

  private toAuthUserDto(user: UserEntity): AuthUserDto {
    return {
      id: user.id,
      email: user.emailNormalized,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }
    const err = error as {
      code?: unknown;
      driverError?: { code?: unknown };
    };
    return err.code === '23505' || err.driverError?.code === '23505';
  }
}
