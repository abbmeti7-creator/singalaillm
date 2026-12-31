import 'dotenv/config';
import { DataSource } from 'typeorm';
import { SessionEntity } from './entities/session.entity';
import { UserEntity } from './entities/user.entity';
import { FileEntity } from './entities/file.entity';
import { ConversationEntity } from './entities/conversation.entity';
import { MessageEntity } from './entities/message.entity';
import { MessageFeedbackEntity } from './entities/message-feedback.entity';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5434),
  username: process.env.DB_USER ?? 'signals',
  password: process.env.DB_PASSWORD ?? 'signals',
  database: process.env.DB_NAME ?? 'signals',
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  entities: [
    UserEntity,
    SessionEntity,
    FileEntity,
    ConversationEntity,
    MessageEntity,
    MessageFeedbackEntity,
  ],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
});
