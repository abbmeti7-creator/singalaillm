import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentSession } from '../common/decorators/current-session.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { ConversationsService } from './conversations.service';
import {
  ConversationDetailResponseDto,
  CreateConversationResponseDto,
} from './dto/conversation-response.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ListConversationsQueryDto } from './dto/list-conversations-query.dto';
import { ListConversationsResponseDto } from './dto/list-conversations-response.dto';
import { ListMessagesQueryDto } from './dto/list-messages-query.dto';
import { ListMessagesResponseDto } from './dto/list-messages-response.dto';
import { SendMessageResponseDto } from './dto/send-message-response.dto';
import { SendMessageDto } from './dto/send-message.dto';

@ApiTags('Conversations')
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  @ApiOperation({
    summary: 'List conversations owned by the currently authenticated user',
  })
  @ApiOkResponse({ type: ListConversationsResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  list(
    @CurrentUser() userId: string,
    @Query() query: ListConversationsQueryDto,
  ): Promise<ListConversationsResponseDto> {
    return this.conversationsService.listConversations(userId, query);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new conversation bound to a ready PDF' })
  @ApiCreatedResponse({ type: CreateConversationResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 409, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  create(
    @CurrentUser() userId: string,
    @CurrentSession() sessionId: string,
    @Body() dto: CreateConversationDto,
  ): Promise<CreateConversationResponseDto> {
    return this.conversationsService.createConversation(
      userId,
      sessionId,
      dto.fileId,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get conversation metadata and attached file info' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ConversationDetailResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  getOne(
    @CurrentUser() userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) conversationId: string,
  ): Promise<ConversationDetailResponseDto> {
    return this.conversationsService.getConversation(userId, conversationId);
  }

  @Post(':id/messages')
  @Throttle({
    default: {
      limit: Number(process.env.MESSAGE_THROTTLE_LIMIT ?? 20),
      ttl: Number(process.env.THROTTLE_TTL_MS ?? 60000),
    },
  })
  @ApiOperation({
    summary: 'Send a question or problem to the AI tutor in this conversation',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: SendMessageResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 409, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  @ApiResponse({ status: 502, type: ErrorResponseDto })
  @ApiResponse({ status: 504, type: ErrorResponseDto })
  sendMessage(
    @CurrentUser() userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Body() dto: SendMessageDto,
  ): Promise<SendMessageResponseDto> {
    return this.conversationsService.sendMessage(userId, conversationId, dto);
  }

  @Get(':id/messages')
  @ApiOperation({
    summary: 'List conversation messages ordered by sequence cursor',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ListMessagesResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  listMessages(
    @CurrentUser() userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Query() query: ListMessagesQueryDto,
  ): Promise<ListMessagesResponseDto> {
    return this.conversationsService.listMessages(
      userId,
      conversationId,
      query,
    );
  }
}
