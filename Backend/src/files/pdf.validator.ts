import { HttpStatus, Injectable } from '@nestjs/common';
import { AppError } from '../common/errors/app.error';
import { ErrorCode } from '../common/errors/error-codes.enum';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/octet-stream',
]);

@Injectable()
export class PdfValidator {
  validate(file: Express.Multer.File | undefined): void {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new AppError(
        ErrorCode.INVALID_FILE,
        HttpStatus.BAD_REQUEST,
        'فایل PDF انتخاب نشده یا خالی است. لطفاً یک فایل PDF معتبر انتخاب کنید.',
      );
    }

    const mimeType = (file.mimetype ?? '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new AppError(
        ErrorCode.INVALID_FILE,
        HttpStatus.BAD_REQUEST,
        'نوع فایل نامعتبر است. فقط فایل PDF پذیرفته می‌شود.',
      );
    }

    const header = file.buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      throw new AppError(
        ErrorCode.INVALID_FILE,
        HttpStatus.BAD_REQUEST,
        'ساختار فایل معتبر نیست. لطفاً یک فایل PDF سالم انتخاب کنید.',
      );
    }

    const tailStart = Math.max(0, file.buffer.length - 1024);
    const tail = file.buffer.subarray(tailStart).toString('latin1');
    if (!tail.includes('%%EOF')) {
      throw new AppError(
        ErrorCode.INVALID_FILE,
        HttpStatus.BAD_REQUEST,
        'ساختار پایانی فایل PDF ناقص یا خراب است. لطفاً فایل دیگری انتخاب کنید.',
      );
    }
  }
}
