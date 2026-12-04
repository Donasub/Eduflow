import express, { type ErrorRequestHandler } from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { loadUser } from './auth.ts';
import { HttpError } from './access.ts';
import { accounts } from './routes/accounts.ts';
import { workspaces, join } from './routes/workspaces.ts';
import { submissions } from './routes/submissions.ts';

export function createApp(opts: { demoMode: boolean }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(loadUser);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const api = express.Router();
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.get('/config', (_req, res) => res.json({ demoMode: opts.demoMode }));
  api.use(accounts);
  api.use(join);
  api.use(workspaces);
  api.use(submissions);
  api.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use('/api', api);
  return app;
}

export const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'That file is too large.' : 'The upload could not be processed.';
    return res.status(413).json({ error: msg });
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed request.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
};
