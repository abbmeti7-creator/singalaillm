import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { FileEntity, FileStatus } from '../src/database/entities/file.entity';
import { configureApp } from '../src/main';

function createMinimalPdfBuffer(extraBytes = 0): Buffer {
  const header = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n';
  const padding = extraBytes > 0 ? '%'.repeat(extraBytes) + '\n' : '';
  const footer = 'trailer\n<<>>\n%%EOF\n';
  return Buffer.from(header + padding + footer, 'latin1');
}

async function pollUntilReady(
  agent: ReturnType<typeof request.agent>,
  fileId: string,
  timeoutMs = 10000,
): Promise<{ status: string; fileId: string; fileName: string }> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await agent.get(`/api/v1/files/${fileId}`).expect(200);
    const body = res.body as {
      status: string;
      fileId: string;
      fileName: string;
    };
    if (body.status === 'ready' || body.status === 'failed') {
      return body;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for file ${fileId} to finish processing`);
}

describe('US-001 Files & Health (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    process.env.AI_PROVIDER = 'mock';
    process.env.MAX_FILE_SIZE_MB = '1';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health reports db and redis up', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body).toEqual({
      status: 'ok',
      db: 'up',
      redis: 'up',
    });
  });

  it('uploads a valid PDF (202), processes to ready, enforces session isolation (404), and handles retry (409/202)', async () => {
    const agent = request.agent(app.getHttpServer());
    const pdfBuffer = createMinimalPdfBuffer();

    const uploadRes = await agent
      .post('/api/v1/files')
      .attach('file', pdfBuffer, {
        filename: 'signals-ch1.pdf',
        contentType: 'application/pdf',
      })
      .expect(202);

    const uploaded = uploadRes.body as {
      fileId: string;
      fileName: string;
      status: string;
    };
    expect(uploaded.fileId).toBeDefined();
    expect(uploaded.fileName).toBe('signals-ch1.pdf');
    expect(uploaded.status).toBe('processing');

    const readyStatus = await pollUntilReady(agent, uploaded.fileId);
    expect(readyStatus.status).toBe('ready');

    // Different session without cookie cannot see this file
    const foreignRes = await request(app.getHttpServer())
      .get(`/api/v1/files/${uploaded.fileId}`)
      .expect(404);
    expect((foreignRes.body as { error: { code: string } }).error.code).toBe(
      'FILE_NOT_FOUND',
    );

    // Retry on a ready file returns 409
    const retryConflict = await agent
      .post(`/api/v1/files/${uploaded.fileId}/retry`)
      .expect(409);
    expect((retryConflict.body as { error: { code: string } }).error.code).toBe(
      'FILE_NOT_READY',
    );

    // Simulate failed file and verify retry transitions it back to ready
    await dataSource
      .getRepository(FileEntity)
      .update(
        { id: uploaded.fileId },
        { status: FileStatus.FAILED, errorMessage: 'Simulated failure' },
      );

    const retryOk = await agent
      .post(`/api/v1/files/${uploaded.fileId}/retry`)
      .expect(202);
    expect((retryOk.body as { status: string }).status).toBe('processing');

    const retriedStatus = await pollUntilReady(agent, uploaded.fileId);
    expect(retriedStatus.status).toBe('ready');
  });

  it('rejects a .txt file with 400 INVALID_FILE', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/files')
      .attach('file', Buffer.from('plain text', 'utf8'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      })
      .expect(400);

    const body = res.body as {
      error: { code: string; message: string; requestId: string };
    };
    expect(body.error.code).toBe('INVALID_FILE');
    expect(body.error.requestId).toBeDefined();
  });

  it('rejects an oversized PDF with 413 FILE_TOO_LARGE', async () => {
    const bigPdf = createMinimalPdfBuffer(1024 * 1024 + 5000);
    const res = await request(app.getHttpServer())
      .post('/api/v1/files')
      .attach('file', bigPdf, {
        filename: 'huge.pdf',
        contentType: 'application/pdf',
      })
      .expect(413);

    const body = res.body as {
      error: { code: string; message: string; requestId: string };
    };
    expect(body.error.code).toBe('FILE_TOO_LARGE');
    expect(body.error.message).toContain('1');
  });
});
