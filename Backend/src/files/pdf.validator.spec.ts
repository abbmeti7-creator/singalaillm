import { HttpStatus } from '@nestjs/common';
import { AppError } from '../common/errors/app.error';
import { ErrorCode } from '../common/errors/error-codes.enum';
import { PdfValidator } from './pdf.validator';

function makeFile(
  buffer: Buffer,
  mimetype = 'application/pdf',
): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname: 'signals.pdf',
    encoding: '7bit',
    mimetype,
    size: buffer.length,
    buffer,
    stream: undefined as unknown as Express.Multer.File['stream'],
    destination: '',
    filename: '',
    path: '',
  };
}

describe('PdfValidator', () => {
  const validator = new PdfValidator();
  const validPdfBuffer = Buffer.from(
    '%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n',
    'latin1',
  );

  it('accepts a valid PDF with application/pdf mime type', () => {
    expect(() => validator.validate(makeFile(validPdfBuffer))).not.toThrow();
  });

  it('accepts a valid PDF with application/octet-stream when magic bytes match', () => {
    expect(() =>
      validator.validate(makeFile(validPdfBuffer, 'application/octet-stream')),
    ).not.toThrow();
  });

  it('rejects missing or empty files with INVALID_FILE', () => {
    expect(() => validator.validate(undefined)).toThrow(AppError);
    try {
      validator.validate(makeFile(Buffer.alloc(0)));
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe(ErrorCode.INVALID_FILE);
      expect((err as AppError).httpStatus).toBe(HttpStatus.BAD_REQUEST);
    }
  });

  it('rejects non-PDF magic bytes', () => {
    const textBuf = Buffer.from('hello world %%EOF', 'utf8');
    expect(() => validator.validate(makeFile(textBuf))).toThrow(AppError);
  });

  it('rejects PDF missing %%EOF trailer', () => {
    const truncatedBuf = Buffer.from(
      '%PDF-1.4\n1 0 obj\n<<>>\nendobj\n',
      'utf8',
    );
    expect(() => validator.validate(makeFile(truncatedBuf))).toThrow(AppError);
  });

  it('rejects disallowed mime type even with valid bytes', () => {
    expect(() =>
      validator.validate(makeFile(validPdfBuffer, 'text/plain')),
    ).toThrow(AppError);
  });
});
