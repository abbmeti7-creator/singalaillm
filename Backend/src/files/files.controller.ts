import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiAcceptedResponse,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentSession } from '../common/decorators/current-session.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { FileStatusResponseDto } from './dto/file-status-response.dto';
import { ListFilesQueryDto } from './dto/list-files-query.dto';
import { ListFilesResponseDto } from './dto/list-files-response.dto';
import { UploadFileResponseDto } from './dto/upload-file-response.dto';
import { FilesService } from './files.service';

@ApiTags('Files')
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Get()
  @ApiOperation({ summary: 'List uploaded PDF files owned by current user' })
  @ApiOkResponse({ type: ListFilesResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  list(
    @CurrentUser() userId: string,
    @Query() query: ListFilesQueryDto,
  ): Promise<ListFilesResponseDto> {
    return this.filesService.listFiles(userId, query);
  }

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload a PDF textbook or handout (US-001)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiAcceptedResponse({ type: UploadFileResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 413, type: ErrorResponseDto })
  @ApiResponse({ status: 429, type: ErrorResponseDto })
  upload(
    @CurrentUser() userId: string,
    @CurrentSession() sessionId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<UploadFileResponseDto> {
    return this.filesService.uploadFile(userId, sessionId, file);
  }

  @Get(':fileId')
  @ApiOperation({ summary: 'Get uploaded file processing status' })
  @ApiParam({ name: 'fileId', format: 'uuid' })
  @ApiOkResponse({ type: FileStatusResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  getStatus(
    @CurrentUser() userId: string,
    @Param('fileId', new ParseUUIDPipe({ version: '4' })) fileId: string,
  ): Promise<FileStatusResponseDto> {
    return this.filesService.getFileStatus(userId, fileId);
  }

  @Get(':fileId/content')
  @ApiOperation({
    summary: 'Stream private PDF bytes inline for the authenticated file owner',
  })
  @ApiParam({ name: 'fileId', format: 'uuid' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description: 'Raw PDF binary streamed inline',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  async getContent(
    @CurrentUser() userId: string,
    @Param('fileId', new ParseUUIDPipe({ version: '4' })) fileId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { buffer, fileName } = await this.filesService.getFileContent(
      userId,
      fileId,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      this.buildInlineContentDisposition(fileName),
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');

    return new StreamableFile(buffer);
  }

  @Post(':fileId/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Retry processing a failed or mismatched PDF file' })
  @ApiParam({ name: 'fileId', format: 'uuid' })
  @ApiAcceptedResponse({ type: UploadFileResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 409, type: ErrorResponseDto })
  retry(
    @CurrentUser() userId: string,
    @Param('fileId', new ParseUUIDPipe({ version: '4' })) fileId: string,
  ): Promise<UploadFileResponseDto> {
    return this.filesService.retryFile(userId, fileId);
  }

  private buildInlineContentDisposition(fileName: string): string {
    const asciiBase =
      fileName
        .replace(/[^\x20-\x7E]/g, '_')
        .replace(/["\\;\r\n]/g, '_')
        .trim() || 'document.pdf';
    const asciiName = asciiBase.toLowerCase().endsWith('.pdf')
      ? asciiBase
      : `${asciiBase}.pdf`;
    const encodedUtf8 = encodeURIComponent(fileName).replace(
      /['()*]/g,
      (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return `inline; filename="${asciiName}"; filename*=UTF-8''${encodedUtf8}`;
  }
}
