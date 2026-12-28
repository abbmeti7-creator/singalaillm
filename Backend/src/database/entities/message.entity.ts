import {
  Column,
  CreateDateColumn,
  Entity,
  Generated,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ConversationEntity } from './conversation.entity';

export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
}

export enum MessageStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export interface StoredCitation {
  fileId: string | null;
  fileName: string;
  quote: string | null;
  page: number | null;
}

@Entity({ name: 'messages' })
@Index('idx_messages_conversation_seq', ['conversationId', 'seq'])
@Index(
  'uq_messages_conversation_client_msg_user',
  ['conversationId', 'clientMessageId'],
  {
    unique: true,
    where: `"client_message_id" IS NOT NULL AND "role" = 'user'`,
  },
)
export class MessageEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Generated('increment')
  @Column({ name: 'seq', type: 'int' })
  seq!: number;

  @Column({ name: 'conversation_id', type: 'uuid' })
  conversationId!: string;

  @ManyToOne(() => ConversationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversation_id' })
  conversation?: ConversationEntity;

  @Column({
    name: 'client_message_id',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  clientMessageId!: string | null;

  @Column({ name: 'parent_message_id', type: 'uuid', nullable: true })
  parentMessageId!: string | null;

  @Column({
    name: 'role',
    type: 'enum',
    enum: MessageRole,
    enumName: 'message_role_enum',
  })
  role!: MessageRole;

  @Column({ name: 'content', type: 'text' })
  content!: string;

  @Column({
    name: 'status',
    type: 'enum',
    enum: MessageStatus,
    enumName: 'message_status_enum',
  })
  status!: MessageStatus;

  @Column({
    name: 'citations_json',
    type: 'jsonb',
    default: () => `'[]'::jsonb`,
  })
  citationsJson!: StoredCitation[];

  @Column({ name: 'error_code', type: 'varchar', length: 64, nullable: true })
  errorCode!: string | null;

  @Column({ name: 'model', type: 'varchar', length: 100, nullable: true })
  model!: string | null;

  @Column({
    name: 'prompt_version',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  promptVersion!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
