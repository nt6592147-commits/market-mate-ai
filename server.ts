import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getAssistantHealthResult,
  processAssistantRequest,
} from './server/assistantService.ts';
import {
  processVisionExtractProduct,
  processVisionIdentifyProduct,
} from './server/visionService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createAppServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/assistant/health', (_req, res) => {
    const result = getAssistantHealthResult();
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.statusCode).json(result.body);
  });

  app.post('/api/assistant', async (req, res) => {
    const result = await processAssistantRequest(req.body);
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.statusCode).json(result.body);
  });

  app.post('/api/vision/extract-product', async (req, res) => {
    const result = await processVisionExtractProduct(req.body);
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.statusCode).json(result.body);
  });

  app.post('/api/vision/identify-product', async (req, res) => {
    const result = await processVisionIdentifyProduct(req.body);
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.statusCode).json(result.body);
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && fs.existsSync(distIndexPath));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MARKETMATE AI server listening on http://0.0.0.0:${port}`);
  });
}

createAppServer().catch((err) => {
  console.error('Failed to start MARKETMATE AI server:', err);
  process.exit(1);
});
