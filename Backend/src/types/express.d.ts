import 'express';

declare module 'express-serve-static-core' {
  interface Request {
    sessionId?: string;
    userId?: string;
    requestId?: string;
  }
}
