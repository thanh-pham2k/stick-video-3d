/**
 * Kinetica Director — Full-Stack Dev & Production Server
 * Serves the interactive Animation Studio UI, static renders/QA frames,
 * and exposes POST /api/render to deterministically render any Scene JSON into a real MP4.
 */

import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { renderSceneToMp4AndKeyframes } from './scripts/render-video';
import { validateSceneDocument } from './src/scenes/goldenDemo';

const PORT = 3000;
let activeRenderInProgress = false;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const publicDir = path.resolve(process.cwd(), 'public');
  const rendersDir = path.join(publicDir, 'renders');
  const qaDir = path.join(publicDir, 'qa-frames');

  // Serve rendered MP4s and QA keyframes directly
  app.use('/renders', express.static(rendersDir));
  app.use('/qa-frames', express.static(qaDir));

  // Health & current artifact metadata endpoint
  app.get('/api/render-status', (_req, res) => {
    const mp4Path = path.join(rendersDir, 'golden-demo.mp4');
    const manifestPath = path.join(qaDir, 'manifest.json');
    const benchmarkPath = path.join(qaDir, 'benchmark.json');
    const mp4Exists = fs.existsSync(mp4Path);
    const mp4Stat = mp4Exists ? fs.statSync(mp4Path) : null;
    const manifest = fs.existsSync(manifestPath)
      ? JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
      : { keyframes: [] };
    const benchmark = fs.existsSync(benchmarkPath)
      ? JSON.parse(fs.readFileSync(benchmarkPath, 'utf-8'))
      : null;

    res.json({
      rendering: activeRenderInProgress,
      mp4Available: mp4Exists,
      mp4Url: mp4Exists ? `/renders/golden-demo.mp4?v=${mp4Stat?.mtimeMs ?? 0}` : null,
      mp4SizeBytes: mp4Stat?.size ?? 0,
      updatedAt: mp4Stat ? new Date(mp4Stat.mtimeMs).toISOString() : null,
      keyframes: manifest.keyframes ?? [],
      contactSheetUrl: fs.existsSync(path.join(qaDir, 'contact_sheet.png'))
        ? `/qa-frames/contact_sheet.png?v=${mp4Stat?.mtimeMs ?? 0}`
        : null,
      beforeAfterUrl: fs.existsSync(path.join(qaDir, 'before_after_compare.png'))
        ? `/qa-frames/before_after_compare.png?v=${Date.now()}`
        : null,
      benchmark,
    });
  });

  // Trigger a fresh deterministic MP4 + Visual QA keyframe render from posted Scene JSON
  app.post('/api/render', async (req, res) => {
    if (activeRenderInProgress) {
      res.status(409).json({ error: 'A render job is already in progress.' });
      return;
    }

    const validation = validateSceneDocument(req.body?.scene);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const renderWidth = req.body?.width === 1080 ? 1080 : 720;
    const renderMode = req.body?.renderMode === 'procedural_legacy' ? 'procedural_legacy' : 'hybrid_svg';
    const outPath = path.join(rendersDir, 'golden-demo.mp4');

    activeRenderInProgress = true;
    try {
      const result = await renderSceneToMp4AndKeyframes({
        scene: validation.scene,
        outputMp4Path: outPath,
        qaDir,
        renderWidth,
        renderMode,
        keyframesOnly: false,
      });

      res.json({
        ok: true,
        mp4Url: `/renders/golden-demo.mp4?v=${Date.now()}`,
        mp4SizeBytes: result.mp4SizeBytes,
        durationMs: result.durationMs,
        keyframes: result.keyframes,
        contactSheetUrl: `/qa-frames/contact_sheet.png?v=${Date.now()}`,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to render MP4.',
      });
    } finally {
      activeRenderInProgress = false;
    }
  });

  // Mount Vite middleware in dev or serve built dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Kinetica Director] Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Kinetica Director] Server startup error:', err);
  process.exit(1);
});
