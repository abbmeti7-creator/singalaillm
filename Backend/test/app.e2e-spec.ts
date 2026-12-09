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

describe('Sprint 1 Backend — Files, Conversations & Health (e2e)', () => {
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

  it('runs full US-001..US-005 flow: upload, process, conversation, 2-turn chat, idempotency, pagination, and session isolation', async () => {
    const agent = request.agent(app.getHttpServer());
    const pdfBuffer = createMinimalPdfBuffer();

    // 1. Upload PDF (202)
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

    // 2. Poll until ready
    const readyStatus = await pollUntilReady(agent, uploaded.fileId);
    expect(readyStatus.status).toBe('ready');

    // 3. Foreign session cannot access file (404)
    const foreignFileRes = await request(app.getHttpServer())
      .get(`/api/v1/files/${uploaded.fileId}`)
      .expect(404);
    expect(
      (foreignFileRes.body as { error: { code: string } }).error.code,
    ).toBe('FILE_NOT_FOUND');

    // 4. Retry on ready file -> 409; simulated failed file -> retry 202 -> ready
    const retryConflict = await agent
      .post(`/api/v1/files/${uploaded.fileId}/retry`)
      .expect(409);
    expect((retryConflict.body as { error: { code: string } }).error.code).toBe(
      'FILE_NOT_READY',
    );

    await dataSource
      .getRepository(FileEntity)
      .update(
        { id: uploaded.fileId },
        { status: FileStatus.FAILED, errorMessage: 'Simulated failure' },
      );

    // Conversation on non-ready file -> 409 FILE_NOT_READY
    const convNotReady = await agent
      .post('/api/v1/conversations')
      .send({ fileId: uploaded.fileId })
      .expect(409);
    expect((convNotReady.body as { error: { code: string } }).error.code).toBe(
      'FILE_NOT_READY',
    );

    // Retry and wait until ready again
    await agent.post(`/api/v1/files/${uploaded.fileId}/retry`).expect(202);
    const retriedStatus = await pollUntilReady(agent, uploaded.fileId);
    expect(retriedStatus.status).toBe('ready');

    // 5. Create conversation (201) & fetch metadata (200)
    const convRes = await agent
      .post('/api/v1/conversations')
      .send({ fileId: uploaded.fileId })
      .expect(201);
    const conv = convRes.body as { conversationId: string; fileId: string };
    expect(conv.conversationId).toBeDefined();
    expect(conv.fileId).toBe(uploaded.fileId);

    const convDetailRes = await agent
      .get(`/api/v1/conversations/${conv.conversationId}`)
      .expect(200);
    expect((convDetailRes.body as { fileName: string }).fileName).toBe(
      'signals-ch1.pdf',
    );

    // 6. Send 2 messages -> second reply reflects history count of 2
    const msg1Res = await agent
      .post(`/api/v1/conversations/${conv.conversationId}/messages`)
      .send({
        content: 'تفاوت کانولوشن گسسته و پیوسته چیست؟',
        clientMessageId: 'e2e_msg_1',
      })
      .expect(201);
    const msg1 = msg1Res.body as {
      conversationId: string;
      userMessageId: string;
      assistantMessage: {
        id: string;
        role: string;
        status: string;
        content: string;
        citations: unknown[];
      };
    };
    expect(msg1.assistantMessage.status).toBe('completed');
    expect(msg1.assistantMessage.content).toContain(
      'تعداد پیام‌های پیشین در زمینه گفتگو: 0',
    );

    const msg2Res = await agent
      .post(`/api/v1/conversations/${conv.conversationId}/messages`)
      .send({
        content: 'مرحله دوم را بیشتر توضیح بده',
        clientMessageId: 'e2e_msg_2',
      })
      .expect(201);
    const msg2 = msg2Res.body as {
      assistantMessage: { id: string; content: string };
    };
    expect(msg2.assistantMessage.content).toContain(
      'تعداد پیام‌های پیشین در زمینه گفتگو: 2',
    );

    // 7. Resend with same clientMessageId -> exact same assistantMessage.id
    const dupRes = await agent
      .post(`/api/v1/conversations/${conv.conversationId}/messages`)
      .send({
        content: 'تفاوت کانولوشن گسسته و پیوسته چیست؟',
        clientMessageId: 'e2e_msg_1',
      })
      .expect(201);
    const dup = dupRes.body as { assistantMessage: { id: string } };
    expect(dup.assistantMessage.id).toBe(msg1.assistantMessage.id);

    // 8. List messages ordered with cursor pagination
    const page1Res = await agent
      .get(`/api/v1/conversations/${conv.conversationId}/messages?limit=2`)
      .expect(200);
    const page1 = page1Res.body as {
      messages: Array<{ id: string; role: string }>;
      nextCursor: number | null;
    };
    expect(page1.messages).toHaveLength(2);
    expect(page1.messages[0].role).toBe('user');
    expect(page1.messages[1].role).toBe('assistant');
    expect(page1.nextCursor).not.toBeNull();

    const page2Res = await agent
      .get(
        `/api/v1/conversations/${conv.conversationId}/messages?limit=2&afterSeq=${page1.nextCursor}`,
      )
      .expect(200);
    const page2 = page2Res.body as {
      messages: Array<{ id: string; role: string }>;
      nextCursor: number | null;
    };
    expect(page2.messages).toHaveLength(2);
    expect(page2.nextCursor).toBeNull();

    // 9. Foreign session cannot access conversation or messages (404)
    await request(app.getHttpServer())
      .get(`/api/v1/conversations/${conv.conversationId}`)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/conversations/${conv.conversationId}/messages`)
      .expect(404);
  });

  it('rejects conversation creation on unknown file with 404 FILE_NOT_FOUND', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/conversations')
      .send({ fileId: '550e8400-e29b-41d4-a716-446655440000' })
      .expect(404);

    expect((res.body as { error: { code: string } }).error.code).toBe(
      'FILE_NOT_FOUND',
    );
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
