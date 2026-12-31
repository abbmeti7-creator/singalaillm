import { HttpStatus } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ErrorCode } from '../common/errors/error-codes.enum';
import { SessionEntity } from '../database/entities/session.entity';
import { UserEntity } from '../database/entities/user.entity';
import { SessionsService } from '../sessions/sessions.service';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';

function makeUser(partial: Partial<UserEntity> = {}): UserEntity {
  return Object.assign(new UserEntity(), {
    id: 'user-1',
    emailNormalized: 'student@example.com',
    passwordHash: '$2b$10$mockhash',
    createdAt: new Date('2026-12-31T10:00:00.000Z'),
    updatedAt: new Date('2026-12-31T10:00:00.000Z'),
    ...partial,
  });
}

describe('PasswordService', () => {
  const passwordService = new PasswordService();

  it('hashes password with bcryptjs and verifies matching vs non-matching secrets', async () => {
    const hash = await passwordService.hash('MySecretPass123!');
    expect(hash).not.toBe('MySecretPass123!');
    expect(hash.startsWith('$2')).toBe(true);

    await expect(
      passwordService.compare('MySecretPass123!', hash),
    ).resolves.toBe(true);
    await expect(passwordService.compare('WrongPass!', hash)).resolves.toBe(
      false,
    );
  });
});

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
  };
  let passwordService: {
    hash: jest.Mock;
    compare: jest.Mock;
  };
  let sessionsService: {
    createAuthenticatedSession: jest.Mock;
    revokeSession: jest.Mock;
  };

  beforeEach(() => {
    userRepo = {
      create: jest.fn((data: Partial<UserEntity>) => makeUser(data)),
      save: jest.fn((entity: UserEntity) => Promise.resolve(entity)),
      findOne: jest.fn(),
    };
    passwordService = {
      hash: jest.fn().mockResolvedValue('$2b$10$hashed'),
      compare: jest.fn(),
    };
    sessionsService = {
      createAuthenticatedSession: jest.fn().mockResolvedValue(
        Object.assign(new SessionEntity(), {
          id: 'sess-1',
          userId: 'user-1',
        }),
      ),
      revokeSession: jest.fn().mockResolvedValue(undefined),
    };

    service = new AuthService(
      userRepo as unknown as Repository<UserEntity>,
      passwordService,
      sessionsService as unknown as SessionsService,
    );
  });

  it('registers a user with normalized email, hashed password, and authenticated session', async () => {
    const result = await service.register({
      email: '  Student@Example.COM  ',
      password: 'Password123!',
    });

    expect(passwordService.hash).toHaveBeenCalledWith('Password123!');
    expect(userRepo.create).toHaveBeenCalledWith({
      emailNormalized: 'student@example.com',
      passwordHash: '$2b$10$hashed',
    });
    expect(sessionsService.createAuthenticatedSession).toHaveBeenCalledWith(
      'user-1',
    );
    expect(result).toEqual({
      user: {
        id: 'user-1',
        email: 'student@example.com',
        createdAt: '2026-12-31T10:00:00.000Z',
      },
      sessionId: 'sess-1',
    });
  });

  it('throws 409 EMAIL_ALREADY_EXISTS on duplicate email unique violation', async () => {
    userRepo.save.mockRejectedValueOnce({ driverError: { code: '23505' } });

    await expect(
      service.register({
        email: 'dup@example.com',
        password: 'Password123!',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.EMAIL_ALREADY_EXISTS,
      httpStatus: HttpStatus.CONFLICT,
    });
    expect(sessionsService.createAuthenticatedSession).not.toHaveBeenCalled();
  });

  it('logs in with valid credentials and creates a fresh authenticated session', async () => {
    userRepo.findOne.mockResolvedValueOnce(makeUser());
    passwordService.compare.mockResolvedValueOnce(true);

    const result = await service.login({
      email: '  STUDENT@example.com ',
      password: 'Password123!',
    });

    expect(userRepo.findOne).toHaveBeenCalledWith({
      where: { emailNormalized: 'student@example.com' },
    });
    expect(passwordService.compare).toHaveBeenCalledWith(
      'Password123!',
      '$2b$10$mockhash',
    );
    expect(result.sessionId).toBe('sess-1');
    expect(result.user.email).toBe('student@example.com');
  });

  it('throws 401 INVALID_CREDENTIALS when password does not match', async () => {
    userRepo.findOne.mockResolvedValueOnce(makeUser());
    passwordService.compare.mockResolvedValueOnce(false);

    await expect(
      service.login({
        email: 'student@example.com',
        password: 'WrongPassword!',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.INVALID_CREDENTIALS,
      httpStatus: HttpStatus.UNAUTHORIZED,
    });
    expect(sessionsService.createAuthenticatedSession).not.toHaveBeenCalled();
  });

  it('runs timing-equalized compare and throws 401 INVALID_CREDENTIALS for unknown email', async () => {
    userRepo.findOne.mockResolvedValueOnce(null);
    passwordService.compare.mockResolvedValueOnce(false);

    await expect(
      service.login({
        email: 'missing@example.com',
        password: 'Password123!',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.INVALID_CREDENTIALS,
      httpStatus: HttpStatus.UNAUTHORIZED,
    });
    expect(passwordService.compare).toHaveBeenCalledTimes(1);
    expect(sessionsService.createAuthenticatedSession).not.toHaveBeenCalled();
  });

  it('revokes active session on logout', async () => {
    await service.logout('sess-1');
    expect(sessionsService.revokeSession).toHaveBeenCalledWith('sess-1');
  });

  it('returns profile on me() and throws 401 UNAUTHORIZED when user is missing', async () => {
    userRepo.findOne.mockResolvedValueOnce(makeUser());
    const profile = await service.me('user-1');
    expect(profile.user.id).toBe('user-1');

    userRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.me('deleted-user')).rejects.toMatchObject({
      code: ErrorCode.UNAUTHORIZED,
      httpStatus: HttpStatus.UNAUTHORIZED,
    });
  });
});
