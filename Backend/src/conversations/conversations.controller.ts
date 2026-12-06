import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentSession } from '../common/decorators/current-session.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { ConversationsService } from './conversations.service';
import {
  ConversationDetailResponseDto,
  CreateConversationResponseDto,
} from './dto/conversation-response.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';

@ApiTags('Conversations')
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new conversation bound to a ready PDF' })
  @ApiCreatedResponse({ type: CreateConversationResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 409, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  create(
    @CurrentSession() sessionId: string,
    @Body() dto: CreateConversationDto,
  ): Promise<CreateConversationResponseDto> {
    return this.conversationsService.createConversation(sessionId, dto.fileId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get conversation metadata and attached file info' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ConversationDetailResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  getOne(
    @CurrentSession() sessionId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) conversationId: string,
  ): Promise<ConversationDetailResponseDto> {
    return this.conversationsService.getConversation(sessionId, conversationId);
  }
}
