import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { MessageEntity } from './message.entity';
import { UserEntity } from './user.entity';

export enum FeedbackRating {
  HELPFUL = 'helpful',
  UNHELPFUL = 'unhelpful',
}

export enum FeedbackErrorCategory {
  MATH_ERROR = 'math_error',
  SOURCE_ERROR = 'source_error',
  METHOD_ERROR = 'method_error',
  FORMAT_ERROR = 'format_error',
  PLOT_ERROR = 'plot_error',
  OTHER = 'other',
}

@Entity({ name: 'message_feedback' })
@Index('uq_message_feedback_user_message', ['userId', 'messageId'], {
  unique: true,
})
export class MessageFeedbackEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: UserEntity;

  @Column({ name: 'message_id', type: 'uuid' })
  messageId!: string;

  @ManyToOne(() => MessageEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_id' })
  message?: MessageEntity;

  @Column({
    name: 'rating',
    type: 'enum',
    enum: FeedbackRating,
    enumName: 'feedback_rating_enum',
  })
  rating!: FeedbackRating;

  @Column({
    name: 'error_category',
    type: 'enum',
    enum: FeedbackErrorCategory,
    enumName: 'feedback_error_category_enum',
    nullable: true,
  })
  errorCategory!: FeedbackErrorCategory | null;

  @Column({ name: 'comment', type: 'text', nullable: true })
  comment!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
