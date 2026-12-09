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
import { CurrentSession } from '../common/decorators/current-session.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { ConversationsService } from './conversations.service';
import {
  ConversationDetailResponseDto,
  CreateConversationResponseDto,
} from './dto/conversation-response.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ListMessagesQueryDto } from './dto/list-messages-query.dto';
import { ListMessagesResponseDto } from './dto/list-messages-response.dto';
import { SendMessageResponseDto } from './dto/send-message-response.dto';
import { SendMessageDto } from './dto/send-message.dto';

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
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 409, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  @ApiResponse({ status: 502, type: ErrorResponseDto })
  @ApiResponse({ status: 504, type: ErrorResponseDto })
  sendMessage(
    @CurrentSession() sessionId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Body() dto: SendMessageDto,
  ): Promise<SendMessageResponseDto> {
    return this.conversationsService.sendMessage(
      sessionId,
      conversationId,
      dto,
    );
  }

  @Get(':id/messages')
  @ApiOperation({
    summary: 'List conversation messages ordered by sequence cursor',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ListMessagesResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  listMessages(
    @CurrentSession() sessionId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) conversationId: string,
    @Query() query: ListMessagesQueryDto,
  ): Promise<ListMessagesResponseDto> {
    return this.conversationsService.listMessages(
      sessionId,
      conversationId,
      query,
    );
  }
}
