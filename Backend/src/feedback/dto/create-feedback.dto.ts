import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  FeedbackErrorCategory,
  FeedbackRating,
} from '../../database/entities/message-feedback.entity';

export class CreateFeedbackDto {
  @ApiProperty({
    enum: FeedbackRating,
    example: FeedbackRating.UNHELPFUL,
  })
  @IsEnum(FeedbackRating)
  rating!: FeedbackRating;

  @ApiPropertyOptional({
    enum: FeedbackErrorCategory,
    example: FeedbackErrorCategory.MATH_ERROR,
  })
  @IsOptional()
  @IsEnum(FeedbackErrorCategory)
  errorCategory?: FeedbackErrorCategory;

  @ApiPropertyOptional({
    maxLength: 1000,
    example: 'در مرحله دوم علامت منفی جا افتاده بود.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}
