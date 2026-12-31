import {
  ArgumentsHost,
  BadRequestException,
  HttpStatus,
  PayloadTooLargeException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerException } from '@nestjs/throttler';
import { AppError } from '../errors/app.error';
import { ErrorCode } from '../errors/error-codes.enum';
import { HttpExceptionFilter } from './http-exception.filter';

function createMockHost(requestId = 'req-test-123') {
  const json = jest.fn<
    void,
    [{ error: { code: string; message: string; requestId: string } }]
  >();
  const status = jest.fn().mockReturnValue({ json });
  const setHeader = jest.fn();

  const host = {
    switchToHttp: () => ({
      getRequest: () => ({
        requestId,
        method: 'POST',
        url: '/api/v1/files',
      }),
      getResponse: () => ({
        status,
        setHeader,
      }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json, setHeader };
}

describe('HttpExceptionFilter', () => {
  const mockConfig = {
    get: jest.fn((key: string) =>
      key === 'files.maxFileSizeMb' ? 50 : undefined,
    ),
  } as unknown as ConfigService;

  const filter = new HttpExceptionFilter(mockConfig);

  it('formats AppError into standard error envelope', () => {
    const { host, status, json, setHeader } = createMockHost('req-1');
    filter.catch(
      new AppError(
        ErrorCode.FILE_NOT_READY,
        HttpStatus.CONFLICT,
        'فایل هنوز آماده نشده است.',
      ),
      host,
    );

    expect(setHeader).toHaveBeenCalledWith('X-Request-Id', 'req-1');
    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith({
      error: {
        code: ErrorCode.FILE_NOT_READY,
        message: 'فایل هنوز آماده نشده است.',
        requestId: 'req-1',
      },
    });
  });

  it('maps PayloadTooLargeException to FILE_TOO_LARGE with configured MB limit', () => {
    const { host, status, json } = createMockHost('req-2');
    filter.catch(new PayloadTooLargeException(), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.PAYLOAD_TOO_LARGE);
    const payload = json.mock.calls[0][0];
    expect(payload.error.code).toBe(ErrorCode.FILE_TOO_LARGE);
    expect(payload.error.message).toContain('50');
    expect(payload.error.requestId).toBe('req-2');
  });

  it('maps ThrottlerException to RATE_LIMITED', () => {
    const { host, status, json } = createMockHost('req-3');
    filter.catch(new ThrottlerException(), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.TOO_MANY_REQUESTS);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: ErrorCode.RATE_LIMITED,
          requestId: 'req-3',
        }) as unknown,
      }),
    );
  });

  it('maps BadRequestException to VALIDATION_ERROR', () => {
    const { host, status, json } = createMockHost('req-4');
    filter.catch(new BadRequestException('Validation failed'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: ErrorCode.VALIDATION_ERROR,
          requestId: 'req-4',
        }) as unknown,
      }),
    );
  });

  it('maps UnauthorizedException to UNAUTHORIZED', () => {
    const { host, status, json } = createMockHost('req-5');
    filter.catch(new UnauthorizedException(), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: ErrorCode.UNAUTHORIZED,
          requestId: 'req-5',
        }) as unknown,
      }),
    );
  });
});
