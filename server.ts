import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const distDir = path.resolve(import.meta.dirname, 'dist');
const indexFile = path.join(distDir, 'index.html');

app.disable('x-powered-by');

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        const base = path.basename(filePath);
        if (base === 'sw.js' || base === 'index.html' || base === 'manifest.webmanifest') {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );

  app.get('*', (_req: Request, res: Response) => {
    if (fs.existsSync(indexFile)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(indexFile);
    } else {
      res.status(404).send('Build output not found.');
    }
  });
} else {
  app.get('*', (_req: Request, res: Response) => {
    res.status(503).send('Application has not been built yet. Run npm run build first.');
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
