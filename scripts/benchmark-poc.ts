/**
 * Before (Procedural Legacy) vs After (Hybrid SVG + Remotion) Benchmark & Visual Diff Generator
 * Measures real compose time, Resvg rasterization time, SVG string size, mounted external SVG asset count,
 * saves structured JSON metrics to public/qa-frames/benchmark.json,
 * and creates a crisp 2-row Before/After side-by-side comparison sheet at public/qa-frames/before_after_compare.png.
 */

import { Resvg } from '@resvg/resvg-js';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { getSvgRegistryStats } from '../src/engine/assetRegistry';
import { composeSceneFrame } from '../src/engine/sceneComposer';
import type { RenderMode, SceneDocument } from '../src/engine/types';
import { preloadNodeSvgAssets } from './nodeSvgLoader';

interface ModeBenchmark {
  mode: RenderMode;
  avgComposeMs: number;
  avgRasterMs: number;
  avgTotalMs: number;
  avgSvgKb: number;
  avgMountedSvgAssets: number;
  estimatedFpsHeadless: number;
}

function benchmarkMode(scene: SceneDocument, mode: RenderMode, sampleTimes: number[]): ModeBenchmark {
  let composeTotal = 0;
  let rasterTotal = 0;
  let svgBytesTotal = 0;
  let mountedAssetsTotal = 0;

  for (const t of sampleTimes) {
    const t0 = performance.now();
    const { svg, telemetry } = composeSceneFrame(scene, t, { renderMode: mode });
    const t1 = performance.now();
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: 720 },
      font: { loadSystemFonts: true },
    });
    resvg.render();
    const t2 = performance.now();

    composeTotal += t1 - t0;
    rasterTotal += t2 - t1;
    svgBytesTotal += Buffer.byteLength(svg, 'utf-8');
    mountedAssetsTotal += telemetry.mountedSvgAssets;
  }

  const n = sampleTimes.length;
  const avgComposeMs = Number((composeTotal / n).toFixed(2));
  const avgRasterMs = Number((rasterTotal / n).toFixed(2));
  const avgTotalMs = Number((avgComposeMs + avgRasterMs).toFixed(2));
  return {
    mode,
    avgComposeMs,
    avgRasterMs,
    avgTotalMs,
    avgSvgKb: Number((svgBytesTotal / n / 1024).toFixed(1)),
    avgMountedSvgAssets: Number((mountedAssetsTotal / n).toFixed(1)),
    estimatedFpsHeadless: Number((1000 / Math.max(0.1, avgTotalMs)).toFixed(1)),
  };
}

function renderComparisonFrame(scene: SceneDocument, timeSec: number, mode: RenderMode, outPath: string): void {
  const { svg } = composeSceneFrame(scene, timeSec, { renderMode: mode });
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 540 },
    font: { loadSystemFonts: true },
  });
  fs.writeFileSync(outPath, resvg.render().asPng());
}

async function main(): Promise<void> {
  const loaded = preloadNodeSvgAssets();
  const scenePath = path.resolve('src/scenes/hybrid-poc.scene.json');
  const scene = JSON.parse(fs.readFileSync(scenePath, 'utf-8')) as SceneDocument;
  const qaDir = path.resolve('public/qa-frames');
  fs.mkdirSync(qaDir, { recursive: true });

  // 1. Sample 15 evenly spaced frames across all 6 shots for honest performance benchmarks
  const sampleTimes = Array.from({ length: 15 }, (_, i) => Number(((i + 0.5) * (scene.duration / 15)).toFixed(2)));

  // Warm up Resvg font cache
  const warm = composeSceneFrame(scene, 1.0, { renderMode: 'hybrid_svg' });
  new Resvg(warm.svg, { fitTo: { mode: 'width', value: 720 }, font: { loadSystemFonts: true } }).render();

  const before = benchmarkMode(scene, 'procedural_legacy', sampleTimes);
  const after = benchmarkMode(scene, 'hybrid_svg', sampleTimes);

  // 2. Render 3 key comparison pairs (Village Cottage/Soldier/Letter, Old House/Mother/Enamel Cup, Close-Up Lip-Sync Reunion)
  const pairs = [
    { id: 'pair1', time: 0.9, label: 'Shot 1 · Village & Soldier' },
    { id: 'pair2', time: 9.0, label: 'Shot 4 · Old House & Enamel Tea Cup' },
    { id: 'pair3', time: 11.45, label: 'Shot 5 · Reunion Lip-Sync & Handoff' },
  ];

  const tmpFiles: string[] = [];
  for (const p of pairs) {
    const bPath = path.join(qaDir, `cmp_${p.id}_before.png`);
    const aPath = path.join(qaDir, `cmp_${p.id}_after.png`);
    renderComparisonFrame(scene, p.time, 'procedural_legacy', bPath);
    renderComparisonFrame(scene, p.time, 'hybrid_svg', aPath);
    tmpFiles.push(bPath, aPath);
  }

  // Combine into 3x2 grid: Top Row = BEFORE (Procedural Legacy), Bottom Row = AFTER (Hybrid SVG + Remotion)
  const outCompare = path.join(qaDir, 'before_after_compare.png');
  const ff = spawnSync('ffmpeg', [
    '-y',
    '-i',
    path.join(qaDir, 'cmp_pair1_before.png'),
    '-i',
    path.join(qaDir, 'cmp_pair2_before.png'),
    '-i',
    path.join(qaDir, 'cmp_pair3_before.png'),
    '-i',
    path.join(qaDir, 'cmp_pair1_after.png'),
    '-i',
    path.join(qaDir, 'cmp_pair2_after.png'),
    '-i',
    path.join(qaDir, 'cmp_pair3_after.png'),
    '-filter_complex',
    '[0:v][1:v][2:v]hstack=inputs=3[top];[3:v][4:v][5:v]hstack=inputs=3[bot];[top][bot]vstack=inputs=2[out]',
    '-map',
    '[out]',
    outCompare,
  ]);

  if (ff.status !== 0) {
    console.error('ffmpeg comparison grid failed:', ff.stderr?.toString());
  }

  // Clean temp pair files (keep final before_after_compare.png)
  for (const fPath of tmpFiles) {
    if (fs.existsSync(fPath)) fs.unlinkSync(fPath);
  }

  const regStats = getSvgRegistryStats();
  const report = {
    generatedAt: new Date().toISOString(),
    sceneId: scene.id,
    externalAssetsLoaded: loaded,
    registryBytes: regStats.totalBytes,
    before,
    after,
    comparisonImage: '/qa-frames/before_after_compare.png',
  };

  fs.writeFileSync(path.join(qaDir, 'benchmark.json'), JSON.stringify(report, null, 2));
  console.log('[Benchmark POC] Complete:\n', JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
