import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SessionEntity } from '../database/entities/session.entity';
import { SessionMiddleware } from './session.middleware';
import { SessionThrottlerGuard } from './session-throttler.guard';
import { SessionsService } from './sessions.service';

@Module({
  imports: [TypeOrmModule.forFeature([SessionEntity])],
  providers: [SessionsService, SessionMiddleware, SessionThrottlerGuard],
  exports: [SessionsService, SessionMiddleware, SessionThrottlerGuard],
})
export class SessionsModule {}
