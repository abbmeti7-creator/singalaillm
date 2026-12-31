import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { ConversationEntity } from '../database/entities/conversation.entity';
import { FileEntity } from '../database/entities/file.entity';
import { MessageEntity } from '../database/entities/message.entity';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { SignalPlotValidator } from './signal-plot.validator';

@Module({
  imports: [
    TypeOrmModule.forFeature([ConversationEntity, FileEntity, MessageEntity]),
    AiModule,
  ],
  controllers: [ConversationsController],
  providers: [ConversationsService, SignalPlotValidator],
  exports: [ConversationsService, SignalPlotValidator],
})
export class ConversationsModule {}
