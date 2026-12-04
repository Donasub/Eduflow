import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { createApp, onError } from './app.ts';
import { one } from './db.ts';
import { seedDemo } from './seed.ts';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';
const DEMO_MODE = process.env.DEMO_MODE !== 'false';

async function start() {
  const app = createApp({ demoMode: DEMO_MODE });
  const server = http.createServer(app);

  if (DEMO_MODE && !one('SELECT 1 FROM users LIMIT 1')) {
    await seedDemo();
    console.log('Seeded demo data (lecturer@demo.eduflow.africa / student@demo.eduflow.africa, password: demo1234)');
  }

  if (isProd) {
    const dist = path.resolve('dist');
    if (!fs.existsSync(path.join(dist, 'index.html'))) {
      console.error('Missing dist/. Run "npm run build" before "npm start".');
      process.exit(1);
    }
    app.use(
      express.static(dist, {
        index: false,
        setHeaders(res, file) {
          if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          else res.setHeader('Cache-Control', 'no-cache');
        },
      }),
    );
    app.get('/{*splat}', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(dist, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR === 'true' ? false : { server } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.use(onError);
  server.listen(PORT, '0.0.0.0', () => console.log(`EduFlow running on http://localhost:${PORT}`));
}

start();
