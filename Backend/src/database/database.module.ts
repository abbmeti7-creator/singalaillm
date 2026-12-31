import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SessionEntity } from './entities/session.entity';
import { UserEntity } from './entities/user.entity';
import { FileEntity } from './entities/file.entity';
import { ConversationEntity } from './entities/conversation.entity';
import { MessageEntity } from './entities/message.entity';
import { MessageFeedbackEntity } from './entities/message-feedback.entity';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.getOrThrow<string>('db.host'),
        port: configService.getOrThrow<number>('db.port'),
        username: configService.getOrThrow<string>('db.user'),
        password: configService.getOrThrow<string>('db.password'),
        database: configService.getOrThrow<string>('db.name'),
        synchronize: false,
        entities: [
          UserEntity,
          SessionEntity,
          FileEntity,
          ConversationEntity,
          MessageEntity,
          MessageFeedbackEntity,
        ],
        migrations: [__dirname + '/migrations/*{.ts,.js}'],
      }),
    }),
  ],
})
export class DatabaseModule {}
