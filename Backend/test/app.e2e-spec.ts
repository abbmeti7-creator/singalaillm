import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as fs from 'fs';
import * as path from 'path';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { FileEntity, FileStatus } from '../src/database/entities/file.entity';
import { SessionEntity } from '../src/database/entities/session.entity';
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

describe('Sprint 2 Backend — Auth, Isolation, Library, PDF Streaming & Feedback (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const runStamp = Date.now();
  const createdStorageKeys: string[] = [];
  const createdLegacySessionIds: string[] = [];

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
    await dataSource.query(`DELETE FROM users WHERE email_normalized LIKE $1`, [
      `e2e-${runStamp}-%@example.com`,
    ]);
    if (createdLegacySessionIds.length > 0) {
      await dataSource.query(
        `DELETE FROM sessions WHERE id = ANY($1::uuid[])`,
        [createdLegacySessionIds],
      );
    }
    for (const key of createdStorageKeys) {
      const fullPath = path.resolve('./storage', key);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
    await app.close();
  });

  it('GET /api/v1/health is public and reports db and redis up', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body).toEqual({
      status: 'ok',
      db: 'up',
      redis: 'up',
    });
  });

  it('rejects unauthenticated requests to protected routes with 401 UNAUTHORIZED', async () => {
    const endpoints = [
      request(app.getHttpServer()).get('/api/v1/auth/me'),
      request(app.getHttpServer()).get('/api/v1/files'),
      request(app.getHttpServer()).get('/api/v1/conversations'),
      request(app.getHttpServer())
        .post('/api/v1/messages/550e8400-e29b-41d4-a716-446655440000/feedback')
        .send({ rating: 'helpful' }),
    ];

    for (const req of endpoints) {
      const res = await req.expect(401);
      const body = res.body as {
        error: { code: string; message: string; requestId: string };
      };
      expect(body.error.code).toBe('UNAUTHORIZED');
      expect(body.error.requestId).toBeDefined();
    }
  });

  it('enforces full auth lifecycle: register, duplicate 409, me, logout revocation, bad login 401, login', async () => {
    const agent = request.agent(app.getHttpServer());
    const email = `e2e-${runStamp}-auth@example.com`;
    const password = 'Password123!';

    const regRes = await agent
      .post('/api/v1/auth/register')
      .send({ email: `  ${email.toUpperCase()}  `, password })
      .expect(201);
    const regBody = regRes.body as { user: { id: string; email: string } };
    expect(regBody.user.email).toBe(email);

    // Duplicate email -> 409 EMAIL_ALREADY_EXISTS
    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(409);
    expect((dupRes.body as { error: { code: string } }).error.code).toBe(
      'EMAIL_ALREADY_EXISTS',
    );

    // Authenticated /auth/me -> 200
    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    expect((meRes.body as { user: { id: string } }).user.id).toBe(
      regBody.user.id,
    );

    // Logout -> 204 and cookie revoked
    await agent.post('/api/v1/auth/logout').expect(204);
    await agent.get('/api/v1/auth/me').expect(401);

    // Wrong password -> 401 INVALID_CREDENTIALS
    const badLogin = await agent
      .post('/api/v1/auth/login')
      .send({ email, password: 'WrongPassword!' })
      .expect(401);
    expect((badLogin.body as { error: { code: string } }).error.code).toBe(
      'INVALID_CREDENTIALS',
    );

    // Valid login -> 200 and /auth/me works again
    await agent
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    await agent.get('/api/v1/auth/me').expect(200);
  });

  it('runs full Sprint 2 flow: User A/B isolation, legacy unowned isolation, library, PDF streaming, parameter follow-up, feedback & relogin recovery', async () => {
    const agentA = request.agent(app.getHttpServer());
    const agentB = request.agent(app.getHttpServer());
    const emailA = `e2e-${runStamp}-a@example.com`;
    const emailB = `e2e-${runStamp}-b@example.com`;
    const password = 'Password123!';

    await agentA
      .post('/api/v1/auth/register')
      .send({ email: emailA, password })
      .expect(201);
    await agentB
      .post('/api/v1/auth/register')
      .send({ email: emailB, password })
      .expect(201);

    // Create a legacy Sprint 1 unowned file row (owner_user_id IS NULL)
    const legacySession = await dataSource.getRepository(SessionEntity).save(
      dataSource.getRepository(SessionEntity).create({
        userId: null,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
      }),
    );
    createdLegacySessionIds.push(legacySession.id);

    const legacyFile = await dataSource.getRepository(FileEntity).save(
      dataSource.getRepository(FileEntity).create({
        ownerUserId: null,
        sessionId: legacySession.id,
        originalName: 'legacy-anon.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 128,
        sha256: 'a'.repeat(64),
        storageKey: 'legacy-missing.pdf',
        status: FileStatus.READY,
        providerFileId: 'mock_file_legacy',
        providerVectorStoreId: 'mock_vs_legacy',
      }),
    );

    // Legacy file must be hidden from authenticated users
    await agentA.get(`/api/v1/files/${legacyFile.id}`).expect(404);
    const initialListA = await agentA.get('/api/v1/files').expect(200);
    expect((initialListA.body as { total: number }).total).toBe(0);

    // 1. User A uploads a PDF with Persian filename (202)
    const pdfBuffer = createMinimalPdfBuffer();
    const uploadRes = await agentA
      .post('/api/v1/files')
      .attach('file', pdfBuffer, {
        filename: 'جزوه سیگنال.pdf',
        contentType: 'application/pdf',
      })
      .expect(202);

    const uploaded = uploadRes.body as {
      fileId: string;
      fileName: string;
      status: string;
    };
    expect(uploaded.fileId).toBeDefined();
    expect(uploaded.status).toBe('processing');

    const storedRow = await dataSource
      .getRepository(FileEntity)
      .findOneByOrFail({ id: uploaded.fileId });
    createdStorageKeys.push(storedRow.storageKey);

    // 2. Poll until ready
    const readyStatus = await pollUntilReady(agentA, uploaded.fileId);
    expect(readyStatus.status).toBe('ready');

    // 3. Personal file library pagination & User B isolation
    const listA = await agentA
      .get('/api/v1/files?limit=20&offset=0')
      .expect(200);
    const listABody = listA.body as {
      items: Array<{ fileId: string }>;
      total: number;
      limit: number;
      offset: number;
    };
    expect(listABody.total).toBe(1);
    expect(listABody.items[0].fileId).toBe(uploaded.fileId);

    const listB = await agentB.get('/api/v1/files').expect(200);
    expect((listB.body as { total: number; items: unknown[] }).total).toBe(0);

    const foreignFileRes = await agentB
      .get(`/api/v1/files/${uploaded.fileId}`)
      .expect(404);
    expect(
      (foreignFileRes.body as { error: { code: string } }).error.code,
    ).toBe('FILE_NOT_FOUND');

    // 4. Secure inline PDF content streaming (US-008)
    await agentB.get(`/api/v1/files/${uploaded.fileId}/content`).expect(404);
    const contentRes = await agentA
      .get(`/api/v1/files/${uploaded.fileId}/content`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(contentRes.headers['content-type']).toMatch(/^application\/pdf/);
    expect(contentRes.headers['content-disposition']).toContain('inline;');
    expect(contentRes.headers['content-disposition']).toContain(
      "filename*=UTF-8''",
    );
    expect(contentRes.headers['x-content-type-options']).toBe('nosniff');
    expect(contentRes.headers['cache-control']).toBe('private, no-store');
    expect(Buffer.compare(contentRes.body as Buffer, pdfBuffer)).toBe(0);

    // 5. Retry conflict on ready file -> 409; simulated failed -> retry 202 -> ready
    await agentA.post(`/api/v1/files/${uploaded.fileId}/retry`).expect(409);

    await dataSource
      .getRepository(FileEntity)
      .update(
        { id: uploaded.fileId },
        { status: FileStatus.FAILED, errorMessage: 'Simulated failure' },
      );

    await agentA
      .post('/api/v1/conversations')
      .send({ fileId: uploaded.fileId })
      .expect(409);

    await agentB.post(`/api/v1/files/${uploaded.fileId}/retry`).expect(404);
    await agentA.post(`/api/v1/files/${uploaded.fileId}/retry`).expect(202);
    const retried = await pollUntilReady(agentA, uploaded.fileId);
    expect(retried.status).toBe('ready');

    // 6. User B cannot create conversation on User A's file (404)
    await agentB
      .post('/api/v1/conversations')
      .send({ fileId: uploaded.fileId })
      .expect(404);

    // 7. User A creates conversation & runs 2-turn parameter-change chat + idempotency
    const convRes = await agentA
      .post('/api/v1/conversations')
      .send({ fileId: uploaded.fileId })
      .expect(201);
    const conv = convRes.body as {
      conversationId: string;
      fileId: string;
      title: string | null;
    };
    expect(conv.title).toBeNull();

    const turn1Res = await agentA
      .post(`/api/v1/conversations/${conv.conversationId}/messages`)
      .send({
        content: 'پاسخ ضربه سیستم با پارامتر a=1 را حساب کن',
        clientMessageId: 'e2e_turn_1',
      })
      .expect(201);
    const turn1 = turn1Res.body as {
      userMessageId: string;
      assistantMessage: { id: string; status: string; content: string };
    };
    expect(turn1.assistantMessage.status).toBe('completed');
    expect(turn1.assistantMessage.content).toContain(
      'تعداد پیام‌های پیشین در زمینه گفتگو: 0',
    );

    const turn2Res = await agentA
      .post(`/api/v1/conversations/${conv.conversationId}/messages`)
      .send({
        content: 'اگر a=2 شود نمودار و پاسخ جدید چه تغییری می‌کند؟',
        clientMessageId: 'e2e_turn_2',
      })
      .expect(201);
    const turn2 = turn2Res.body as {
      assistantMessage: { id: string; content: string };
    };
    expect(turn2.assistantMessage.content).toContain(
      'تعداد پیام‌های پیشین در زمینه گفتگو: 2',
    );

    // Idempotency check
    const dupTurn1 = await agentA
      .post(`/api/v1/conversations/${conv.conversationId}/messages`)
      .send({
        content: 'پاسخ ضربه سیستم با پارامتر a=1 را حساب کن',
        clientMessageId: 'e2e_turn_1',
      })
      .expect(201);
    expect(
      (dupTurn1.body as { assistantMessage: { id: string } }).assistantMessage
        .id,
    ).toBe(turn1.assistantMessage.id);

    // 8. Conversation history list, auto-title, fileId filter & User B isolation
    const convListA = await agentA
      .get(`/api/v1/conversations?limit=20&offset=0&fileId=${uploaded.fileId}`)
      .expect(200);
    const convListABody = convListA.body as {
      total: number;
      items: Array<{ conversationId: string; title: string | null }>;
    };
    expect(convListABody.total).toBe(1);
    expect(convListABody.items[0].title).toBe(
      'پاسخ ضربه سیستم با پارامتر a=1 را حساب کن',
    );

    const convListB = await agentB.get('/api/v1/conversations').expect(200);
    expect((convListB.body as { total: number }).total).toBe(0);
    await agentB
      .get(`/api/v1/conversations/${conv.conversationId}`)
      .expect(404);
    await agentB
      .get(`/api/v1/conversations/${conv.conversationId}/messages`)
      .expect(404);
    await agentB
      .post(`/api/v1/conversations/${conv.conversationId}/messages`)
      .send({ content: 'forbidden' })
      .expect(404);

    // 9. Cursor pagination on messages
    const page1 = await agentA
      .get(`/api/v1/conversations/${conv.conversationId}/messages?limit=2`)
      .expect(200);
    const p1Body = page1.body as {
      messages: Array<{ id: string }>;
      nextCursor: number | null;
    };
    expect(p1Body.messages).toHaveLength(2);
    expect(p1Body.nextCursor).not.toBeNull();

    const page2 = await agentA
      .get(
        `/api/v1/conversations/${conv.conversationId}/messages?limit=2&afterSeq=${p1Body.nextCursor}`,
      )
      .expect(200);
    expect(
      (page2.body as { messages: unknown[]; nextCursor: number | null })
        .nextCursor,
    ).toBeNull();

    // 10. Per-message feedback (US-010): User B 404, user-role 400, owner upsert 201
    const fbForeign = await agentB
      .post(`/api/v1/messages/${turn1.assistantMessage.id}/feedback`)
      .send({ rating: 'helpful' })
      .expect(404);
    expect((fbForeign.body as { error: { code: string } }).error.code).toBe(
      'MESSAGE_NOT_FOUND',
    );

    const fbOnUserMsg = await agentA
      .post(`/api/v1/messages/${turn1.userMessageId}/feedback`)
      .send({ rating: 'helpful' })
      .expect(400);
    expect((fbOnUserMsg.body as { error: { code: string } }).error.code).toBe(
      'VALIDATION_ERROR',
    );

    const fbCreate = await agentA
      .post(`/api/v1/messages/${turn1.assistantMessage.id}/feedback`)
      .send({
        rating: 'unhelpful',
        errorCategory: 'math_error',
        comment: 'نیاز به بررسی بیشتر',
      })
      .expect(201);
    const fb1 = fbCreate.body as {
      id: string;
      rating: string;
      errorCategory: string | null;
    };
    expect(fb1.rating).toBe('unhelpful');
    expect(fb1.errorCategory).toBe('math_error');

    const fbUpdate = await agentA
      .post(`/api/v1/messages/${turn1.assistantMessage.id}/feedback`)
      .send({ rating: 'helpful' })
      .expect(201);
    const fb2 = fbUpdate.body as {
      id: string;
      rating: string;
      errorCategory: string | null;
      comment: string | null;
    };
    expect(fb2.id).toBe(fb1.id);
    expect(fb2.rating).toBe('helpful');
    expect(fb2.errorCategory).toBeNull();
    expect(fb2.comment).toBeNull();

    // 11. Logout & re-login restores files, conversations, and messages
    await agentA.post('/api/v1/auth/logout').expect(204);
    await agentA.get('/api/v1/files').expect(401);
    await agentA
      .post('/api/v1/auth/login')
      .send({ email: emailA, password })
      .expect(200);

    const recoveredFiles = await agentA.get('/api/v1/files').expect(200);
    expect((recoveredFiles.body as { total: number }).total).toBe(1);
    const recoveredConvs = await agentA
      .get('/api/v1/conversations')
      .expect(200);
    expect((recoveredConvs.body as { total: number }).total).toBe(1);
    const recoveredMsgs = await agentA
      .get(`/api/v1/conversations/${conv.conversationId}/messages`)
      .expect(200);
    expect(
      (recoveredMsgs.body as { messages: unknown[] }).messages,
    ).toHaveLength(4);
  });

  it('validates file errors for authenticated users (404 unknown, 400 .txt, 413 oversized)', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/v1/auth/register')
      .send({
        email: `e2e-${runStamp}-val@example.com`,
        password: 'Password123!',
      })
      .expect(201);

    const unknownConv = await agent
      .post('/api/v1/conversations')
      .send({ fileId: '550e8400-e29b-41d4-a716-446655440000' })
      .expect(404);
    expect((unknownConv.body as { error: { code: string } }).error.code).toBe(
      'FILE_NOT_FOUND',
    );

    const invalidTxt = await agent
      .post('/api/v1/files')
      .attach('file', Buffer.from('plain text', 'utf8'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      })
      .expect(400);
    expect((invalidTxt.body as { error: { code: string } }).error.code).toBe(
      'INVALID_FILE',
    );

    const bigPdf = createMinimalPdfBuffer(1024 * 1024 + 5000);
    const oversized = await agent
      .post('/api/v1/files')
      .attach('file', bigPdf, {
        filename: 'huge.pdf',
        contentType: 'application/pdf',
      })
      .expect(413);
    expect((oversized.body as { error: { code: string } }).error.code).toBe(
      'FILE_TOO_LARGE',
    );
  });

  it('rate-limits repeated login attempts with 429 RATE_LIMITED', async () => {
    let hitRateLimit = false;
    for (let i = 0; i < 12; i += 1) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: `e2e-${runStamp}-brute@example.com`,
          password: 'WrongPassword!',
        });
      if (res.status === 429) {
        expect((res.body as { error: { code: string } }).error.code).toBe(
          'RATE_LIMITED',
        );
        hitRateLimit = true;
        break;
      }
      expect(res.status).toBe(401);
    }
    expect(hitRateLimit).toBe(true);
  });
});
