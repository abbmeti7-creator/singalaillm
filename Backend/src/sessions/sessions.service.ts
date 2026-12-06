import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { SessionEntity } from '../database/entities/session.entity';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class SessionsService {
  private readonly ttlMs: number;

  constructor(
    @InjectRepository(SessionEntity)
    private readonly sessionRepo: Repository<SessionEntity>,
    private readonly configService: ConfigService,
  ) {
    const ttlDays = this.configService.get<number>('session.ttlDays') ?? 7;
    this.ttlMs = ttlDays * 24 * 60 * 60 * 1000;
  }

  getTtlMs(): number {
    return this.ttlMs;
  }

  async findValidSession(sessionId: string): Promise<SessionEntity | null> {
    if (!UUID_REGEX.test(sessionId)) {
      return null;
    }
    return this.sessionRepo.findOne({
      where: {
        id: sessionId,
        expiresAt: MoreThan(new Date()),
      },
    });
  }

  async createSession(): Promise<SessionEntity> {
    const expiresAt = new Date(Date.now() + this.ttlMs);
    const session = this.sessionRepo.create({ expiresAt });
    return this.sessionRepo.save(session);
  }
}
