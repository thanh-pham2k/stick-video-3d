/**
 * Deterministic Headless MP4 & Visual QA Keyframe Renderer (Hybrid SVG + Remotion Physics)
 * Preloads standalone external .svg assets from src/assets/svg/, composes frames via the exact
 * same Scene Composer + Remotion Spring Director as the browser Remotion <Player>,
 * rasterizes with @resvg/resvg-js, and streams RGBA frames to ffmpeg (libx264, yuv420p).
 *
 * Usage:
 *   npx tsx scripts/render-video.ts [--keyframes-only] [--width=720] [--mode=hybrid_svg|procedural_legacy] [--scene=src/scenes/hybrid-poc.scene.json]
 */

import { Resvg } from '@resvg/resvg-js';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { resolveCamera } from '../src/engine/cameraDirector';
import { clamp, smoothstep } from '../src/engine/math';
import { composeSceneFrame } from '../src/engine/sceneComposer';
import type { RenderMode, SceneDocument } from '../src/engine/types';
import { preloadNodeSvgAssets } from './nodeSvgLoader';

export interface RenderPipelineOptions {
  scene: SceneDocument;
  outputMp4Path: string;
  qaDir: string;
  renderWidth?: number; // 720x1280 or 1080x1920 (exact 9:16)
  renderMode?: RenderMode;
  keyframesOnly?: boolean;
  onProgress?: (current: number, total: number) => void;
}

interface FrameCache {
  key: string;
  pixels: Uint8Array;
}

function rasterizeSingleSvgRgba(svg: string, renderWidth: number): {
  pixels: Uint8Array;
  width: number;
  height: number;
  png?: Buffer;
} {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: renderWidth },
    font: { loadSystemFonts: true },
  });
  const rendered = resvg.render();
  return {
    pixels: rendered.pixels,
    width: rendered.width,
    height: rendered.height,
  };
}

/**
 * Composites crossfade / dip_warm shot transitions in RGBA pixel space during headless
 * Resvg rendering (with 1-slot caching of the outgoing shot's freeze-frame).
 * Avoids upstream @resvg/resvg-js geom.rs isolated opacity-group panics on scaled offscreen geometry
 * while matching the browser SVG / Remotion <Player> transition math identically.
 */
function renderFrameRgbaSafe(
  scene: SceneDocument,
  timeSec: number,
  renderWidth: number,
  renderMode: RenderMode,
  prevCache: FrameCache
): { pixels: Buffer; width: number; height: number; isBlended: boolean; singleSvg?: string } {
  const cam = resolveCamera(scene, timeSec, renderMode, true);
  const tr = cam.transition;

  // Handle cinematic horizontal Split-Screen in RGBA space (100% Resvg-safe + cached across static split frames)
  if (cam.splitScreen) {
    const sp = cam.splitScreen;
    const activeCap = scene.narrationCaptions?.find((c) => timeSec >= c.start && timeSec <= c.end);
    const splitKey = `split:${sp.topTime}:${sp.bottomTime}:${sp.topOffsetY ?? -480}:${sp.bottomOffsetY ?? 380}:${activeCap?.id ?? 'none'}:${renderWidth}:${renderMode}`;
    if (prevCache.key === splitKey && prevCache.pixels.length > 0) {
      const H = Math.round((renderWidth * scene.height) / scene.width);
      return { pixels: Buffer.from(prevCache.pixels), width: renderWidth, height: H, isBlended: true };
    }

    const scaleY = renderWidth / scene.width;
    const topSrcOffset = Math.round((-(sp.topOffsetY ?? -480)) * scaleY);
    const botSrcOffset = Math.round((-(sp.bottomOffsetY ?? 380)) * scaleY);

    const noCaptionScene: SceneDocument = { ...scene, narrationCaptions: undefined };
    const topSvg = composeSceneFrame(noCaptionScene, sp.topTime, { renderMode, enableTransitions: false }).svg;
    const botSvg = composeSceneFrame(noCaptionScene, sp.bottomTime, { renderMode, enableTransitions: false }).svg;
    const topR = rasterizeSingleSvgRgba(topSvg, renderWidth);
    const botR = rasterizeSingleSvgRgba(botSvg, renderWidth);
    const W = topR.width;
    const H = topR.height;
    const halfH = Math.floor(H / 2);
    const rowBytes = W * 4;
    const out = Buffer.allocUnsafe(W * H * 4);

    // Copy centered top panel slice into rows 0..halfH-4
    for (let y = 0; y < halfH - 4; y++) {
      const sy = Math.max(0, Math.min(H - 1, y + topSrcOffset));
      out.set(topR.pixels.subarray(sy * rowBytes, (sy + 1) * rowBytes), y * rowBytes);
    }
    // Crisp dark+gold cinematic split divider bar
    for (let y = halfH - 4; y < halfH + 4; y++) {
      const isGold = y === halfH || y === halfH - 1;
      for (let x = 0; x < W; x++) {
        const idx = y * rowBytes + x * 4;
        out[idx] = isGold ? 225 : 11;
        out[idx + 1] = isGold ? 186 : 12;
        out[idx + 2] = isGold ? 116 : 18;
        out[idx + 3] = 255;
      }
    }
    // Copy centered bottom panel slice into rows halfH+4..H-1
    for (let y = halfH + 4; y < H; y++) {
      const sy = Math.max(0, Math.min(H - 1, y + botSrcOffset));
      out.set(botR.pixels.subarray(sy * rowBytes, (sy + 1) * rowBytes), y * rowBytes);
    }

    // Composite active narration caption cleanly over the bottom panel if present
    if (activeCap) {
      const overlayScene: SceneDocument = {
        ...scene,
        characters: [],
        props: [],
        speechBubbles: [],
      };
      const capFull = composeSceneFrame(overlayScene, timeSec, { renderMode, enableTransitions: false }).svg;
      const capMatch = capFull.match(/<g id="narration_caption"[\s\S]*?<\/g>/);
      if (capMatch) {
        const capOnlySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.width} ${scene.height}" width="${scene.width}" height="${scene.height}">${capMatch[0]}</svg>`;
        const capPx = rasterizeSingleSvgRgba(capOnlySvg, renderWidth).pixels;
        for (let i = 0; i < out.length; i += 4) {
          const a = capPx[i + 3] / 255;
          if (a > 0.01) {
            const inv = 1 - a;
            out[i] = Math.round(out[i] * inv + capPx[i] * a);
            out[i + 1] = Math.round(out[i + 1] * inv + capPx[i + 1] * a);
            out[i + 2] = Math.round(out[i + 2] * inv + capPx[i + 2] * a);
          }
        }
      }
    }

    prevCache.key = splitKey;
    prevCache.pixels = new Uint8Array(out);
    return { pixels: out, width: W, height: H, isBlended: true };
  }

  const needsPixelTransition =
    Boolean(tr?.active) &&
    renderMode === 'hybrid_svg' &&
    (tr?.type === 'crossfade' || tr?.type === 'dip_warm');

  if (!needsPixelTransition || !tr) {
    const { svg } = composeSceneFrame(scene, timeSec, { renderMode, enableTransitions: true });
    const curr = rasterizeSingleSvgRgba(svg, renderWidth);
    return {
      pixels: Buffer.from(curr.pixels),
      width: curr.width,
      height: curr.height,
      isBlended: false,
      singleSvg: svg,
    };
  }

  const { svg: currSvg } = composeSceneFrame(scene, timeSec, { renderMode, enableTransitions: false });
  const curr = rasterizeSingleSvgRgba(currSvg, renderWidth);
  const t = smoothstep(0, 1, clamp(tr.progress, 0, 1));

  const out = Buffer.allocUnsafe(curr.pixels.length);

  const loadPrevPixels = (): Uint8Array => {
    const cacheKey = `${tr.prevShotEndTime.toFixed(4)}:${renderWidth}:${renderMode}`;
    if (prevCache.key === cacheKey && prevCache.pixels.length === curr.pixels.length) {
      return prevCache.pixels;
    }
    const { svg: prevSvg } = composeSceneFrame(scene, tr.prevShotEndTime, {
      renderMode,
      enableTransitions: false,
    });
    const prev = rasterizeSingleSvgRgba(prevSvg, renderWidth);
    prevCache.key = cacheKey;
    prevCache.pixels = prev.pixels;
    return prev.pixels;
  };

  if (tr.type === 'crossfade') {
    const prev = loadPrevPixels();
    const inv = 1 - t;
    for (let i = 0; i < out.length; i += 4) {
      out[i] = Math.round(prev[i] * inv + curr.pixels[i] * t);
      out[i + 1] = Math.round(prev[i + 1] * inv + curr.pixels[i + 1] * t);
      out[i + 2] = Math.round(prev[i + 2] * inv + curr.pixels[i + 2] * t);
      out[i + 3] = 255;
    }
  } else {
    // dip_warm: warm sepia-amber veil (#2E1D0E -> RGB 46, 29, 14) matching sceneComposer.ts
    const veilAlpha = Math.sin((1 - t) * Math.PI * 0.5) * 0.62;
    const invVeil = 1 - veilAlpha;
    if (t < 0.45) {
      const prev = loadPrevPixels();
      const blendIn = smoothstep(0.15, 0.45, t);
      const invBlend = 1 - blendIn;
      for (let i = 0; i < out.length; i += 4) {
        const r = prev[i] * invBlend + curr.pixels[i] * blendIn;
        const g = prev[i + 1] * invBlend + curr.pixels[i + 1] * blendIn;
        const b = prev[i + 2] * invBlend + curr.pixels[i + 2] * blendIn;
        out[i] = Math.round(r * invVeil + 46 * veilAlpha);
        out[i + 1] = Math.round(g * invVeil + 29 * veilAlpha);
        out[i + 2] = Math.round(b * invVeil + 14 * veilAlpha);
        out[i + 3] = 255;
      }
    } else {
      for (let i = 0; i < out.length; i += 4) {
        out[i] = Math.round(curr.pixels[i] * invVeil + 46 * veilAlpha);
        out[i + 1] = Math.round(curr.pixels[i + 1] * invVeil + 29 * veilAlpha);
        out[i + 2] = Math.round(curr.pixels[i + 2] * invVeil + 14 * veilAlpha);
        out[i + 3] = 255;
      }
    }
  }

  return { pixels: out, width: curr.width, height: curr.height, isBlended: true };
}

async function writeRgbaToPng(rgba: Buffer, width: number, height: number, outPngPath: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const proc = spawn('ffmpeg', [
      '-y',
      '-f',
      'rawvideo',
      '-pixel_format',
      'rgba',
      '-video_size',
      `${width}x${height}`,
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      outPngPath,
    ]);
    proc.on('error', reject);
    proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`PNG encode failed (${code})`))));
    proc.stdin.end(rgba);
  });
}

export function getSceneKeyframeTimestamps(
  scene: SceneDocument
): Array<{ id: string; time: number; label: string }> {
  if (scene.id === 'bread_man_story') {
    return [
      { id: 'kf_01', time: 2.9, label: '00–06s · Tiệm Bánh 8:00 PM · Đặt Tiền Lấy Bánh' },
      { id: 'kf_02', time: 9.7, label: '06–11s · Montage Đêm Mưa · Đạp Xe Chở Bánh' },
      { id: 'kf_03', time: 12.5, label: '11–14s · Chủ Tiệm Bí Mật Bám Theo Trong Hẻm' },
      { id: 'kf_04', time: 16.8, label: '14–19s · Chia Bánh Trước Khu Nhà Tập Thể Cũ' },
      { id: 'kf_05', time: 22.0, label: '19–24s · Từ Chối Bánh Miễn Phí · Trả Đủ Tiền' },
      { id: 'kf_06', time: 25.6, label: '24–27s · 8:00 PM · Tiệm Vắng Lặng Không Thấy Ông' },
      { id: 'kf_07', time: 30.8, label: '27–33s · Ba Ngày Sau · Cô Bé Trao Phong Bì Thư' },
      { id: 'kf_08', time: 36.6, label: '33–40s · Flashback · Mẹ Chủ Tiệm Cứu Đói Đứa Trẻ' },
      { id: 'kf_09', time: 42.6, label: '40–45s · Flashback · Tiệm Vắng & Hóa Đơn Chưa Trả' },
      { id: 'kf_10', time: 46.5, label: '45–50s · Split Screen · Cứu Tiệm & Giúp Người Nghèo' },
      { id: 'kf_11', time: 52.0, label: '50–54s · Phòng Bệnh · Nhìn Chiếc Xe Đạp Qua Cửa Sổ' },
      { id: 'kf_12', time: 58.3, label: '57–60s · 8:00 PM · Chuyến Xe Bánh Mì Tiếp Tục' },
    ];
  }

  if (scene.id === 'hybrid_poc_chen_tra') {
    return [
      { id: 'kf_01', time: 0.9, label: 'Shot 1 · Hybrid SVG Cottage, Backpack, Helmet & Folded Letter' },
      { id: 'kf_02', time: 3.35, label: 'Shot 2 · Remotion Whip-Zoom MCU + Lip-Sync Viseme ("Sắp về...")' },
      { id: 'kf_03', time: 5.05, label: 'Shot 3 · Remotion Dip-Warm Transition Into Golden Dusk' },
      { id: 'kf_04', time: 6.15, label: 'Shot 3 · Golden-Hour Comrade Laugh + Optical Sun Bloom' },
      { id: 'kf_05', time: 7.82, label: 'Shot 4 · Smooth Crossfade Transition Into Old House Courtyard' },
      { id: 'kf_06', time: 9.0, label: 'Shot 4 · Mother External SVG Headscarf, Bà Ba & Steaming Enamel Cup' },
      { id: 'kf_07', time: 11.45, label: 'Shot 5 · Spring Punch-In Reunion + Cup Handoff + Lip-Sync' },
      { id: 'kf_08', time: 14.4, label: 'Shot 6 · Full-Body Courtyard Tableau (SVG Window, Bench & Film Grain)' },
    ];
  }

  if (scene.id === 'vinnobrain_duong_ve_nha') {
    return [
      { id: 'kf_01', time: 0.7, label: 'Shot 1 · Wide Tracking Side-Profile (Marching Past Cottage)' },
      { id: 'kf_02', time: 2.1, label: 'Shot 1 · Side-Profile Stride (Bamboo Grove & Clouds)' },
      { id: 'kf_03', time: 3.9, label: 'Shot 2 · MCU Profile Pause (Helmet, Scars & Stoic Gaze)' },
      { id: 'kf_04', time: 6.4, label: 'Shot 3 · Golden-Hour Two-Shot (Shoulder-Drape Laugh & Bubble)' },
      { id: 'kf_05', time: 8.6, label: 'Shot 4 · Old House Courtyard Establish (Son Arriving Home)' },
      { id: 'kf_06', time: 9.7, label: 'Shot 4 · Mother Greeting ("Con trai về rồi!")' },
      { id: 'kf_07', time: 11.7, label: 'Shot 5 · Intimate Close-Up (Head-Lean Reunion & Bubble)' },
      { id: 'kf_08', time: 14.5, label: 'Shot 6 · Iconic Pull-Back Tableau (Window, Bench & Terracotta)' },
    ];
  }

  if (scene.id === 'golden_demo_last_cup') {
    return [
      { id: 'kf_01', time: 0.6, label: 'Shot 1 · Establish (Mina Entering, Leo Exhausted)' },
      { id: 'kf_02', time: 2.5, label: 'Shot 1 · Push-In (Mina Reaches Counter)' },
      { id: 'kf_03', time: 3.6, label: 'Shot 2 · MCU Leo (Weary Gaze Before Mug)' },
      { id: 'kf_04', time: 5.2, label: 'Shot 2 · Mug Arrives & Leo Surprised' },
      { id: 'kf_05', time: 6.8, label: 'Shot 3 · Two-Shot (Mina Leaning Warmly)' },
      { id: 'kf_06', time: 9.6, label: 'Shot 4 · Close-Up (Leo Gripping & Lifting Mug)' },
      { id: 'kf_07', time: 10.9, label: 'Shot 4 · Emotional Shift (Warm Smile & Relief)' },
      { id: 'kf_08', time: 13.0, label: 'Shot 5 · Finale Pull-Back (Toast & Wave)' },
    ];
  }

  const frames: Array<{ id: string; time: number; label: string }> = [];
  for (let i = 0; i < 8; i++) {
    const t = Number((((i + 0.5) / 8) * scene.duration).toFixed(2));
    const shot = scene.cameraShots.find((s) => t >= s.start && t <= s.end) ?? scene.cameraShots[0];
    frames.push({
      id: `kf_0${i + 1}`,
      time: t,
      label: `${shot?.label ?? 'Shot'} · ${t.toFixed(1)}s`,
    });
  }
  return frames;
}

async function buildContactSheet(qaDir: string, count = 8): Promise<void> {
  const tileSpec = count > 8 ? 'scale=320:568,tile=4x3:margin=10:padding=8:color=0x0D0F14' : 'scale=360:640,tile=4x2:margin=10:padding=8:color=0x0D0F14';
  await new Promise<void>((resolve) => {
    const tileProc = spawn('ffmpeg', [
      '-y',
      '-i',
      path.join(qaDir, 'kf_%02d.png'),
      '-vf',
      tileSpec,
      path.join(qaDir, 'contact_sheet.png'),
    ]);
    tileProc.on('close', () => resolve());
    tileProc.on('error', () => resolve());
  });
}

export async function renderSceneToMp4AndKeyframes(opts: RenderPipelineOptions): Promise<{
  mp4Path: string;
  mp4SizeBytes: number;
  keyframes: Array<{ id: string; time: number; label: string; file: string }>;
  durationMs: number;
}> {
  preloadNodeSvgAssets();

  const startMs = Date.now();
  const { scene, outputMp4Path, qaDir, keyframesOnly = false, renderMode = 'hybrid_svg' } = opts;
  const renderWidth = opts.renderWidth ?? 720;
  const renderHeight = Math.round((renderWidth * scene.height) / scene.width);

  fs.mkdirSync(path.dirname(outputMp4Path), { recursive: true });
  fs.mkdirSync(qaDir, { recursive: true });

  const prevCache: FrameCache = { key: '', pixels: new Uint8Array(0) };

  // 1. Always render crisp PNG Visual QA keyframes first
  const keyframeSpecs = getSceneKeyframeTimestamps(scene);
  const keyframeManifest: Array<{ id: string; time: number; label: string; file: string }> = [];
  for (const kf of keyframeSpecs) {
    const t = Math.min(kf.time, scene.duration - 0.05);
    const frame = renderFrameRgbaSafe(scene, t, 720, renderMode, prevCache);
    const outPng = path.join(qaDir, `${kf.id}.png`);
    if (!frame.isBlended && frame.singleSvg) {
      const resvg = new Resvg(frame.singleSvg, {
        fitTo: { mode: 'width', value: 720 },
        font: { loadSystemFonts: true },
      });
      fs.writeFileSync(outPng, resvg.render().asPng());
    } else {
      await writeRgbaToPng(frame.pixels, frame.width, frame.height, outPng);
    }
    keyframeManifest.push({
      id: kf.id,
      time: t,
      label: kf.label,
      file: `/qa-frames/${kf.id}.png`,
    });
  }

  fs.writeFileSync(
    path.join(qaDir, 'manifest.json'),
    JSON.stringify({ sceneId: scene.id, title: scene.title, renderMode, keyframes: keyframeManifest }, null, 2)
  );

  await buildContactSheet(qaDir, keyframeManifest.length);

  if (keyframesOnly) {
    return {
      mp4Path: outputMp4Path,
      mp4SizeBytes: fs.existsSync(outputMp4Path) ? fs.statSync(outputMp4Path).size : 0,
      keyframes: keyframeManifest,
      durationMs: Date.now() - startMs,
    };
  }

  // 2. Render full deterministic MP4 by streaming raw RGBA buffers directly into ffmpeg
  // Write to a sibling .tmp.mp4 and atomically rename on clean exit so interrupted renders never leave a corrupt MP4
  const totalFrames = Math.round(scene.duration * scene.fps);
  const tmpMp4Path = `${outputMp4Path}.tmp.mp4`;

  await new Promise<void>((resolve, reject) => {
    const ffmpeg = spawn('ffmpeg', [
      '-y',
      '-f',
      'rawvideo',
      '-pixel_format',
      'rgba',
      '-video_size',
      `${renderWidth}x${renderHeight}`,
      '-framerate',
      String(scene.fps),
      '-i',
      'pipe:0',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'fast',
      '-crf',
      '18',
      '-movflags',
      '+faststart',
      tmpMp4Path,
    ]);

    let stderrLog = '';
    ffmpeg.stderr.on('data', (chunk) => {
      stderrLog += chunk.toString();
    });

    ffmpeg.on('error', reject);
    ffmpeg.on('close', (code) => {
      if (code === 0) {
        fs.renameSync(tmpMp4Path, outputMp4Path);
        resolve();
      } else {
        try {
          if (fs.existsSync(tmpMp4Path)) fs.unlinkSync(tmpMp4Path);
        } catch {}
        reject(new Error(`ffmpeg exited with code ${code}:\n${stderrLog.slice(-600)}`));
      }
    });

    const writeFrames = async () => {
      for (let i = 0; i < totalFrames; i++) {
        const timeSec = i / scene.fps;
        const frame = renderFrameRgbaSafe(scene, timeSec, renderWidth, renderMode, prevCache);

        if (!ffmpeg.stdin.write(frame.pixels)) {
          await new Promise<void>((r) => ffmpeg.stdin.once('drain', r));
        }

        if (opts.onProgress && (i % 15 === 0 || i === totalFrames - 1)) {
          opts.onProgress(i + 1, totalFrames);
        }
      }
      ffmpeg.stdin.end();
    };

    writeFrames().catch((err) => {
      ffmpeg.kill('SIGKILL');
      reject(err);
    });
  });

  const mp4SizeBytes = fs.statSync(outputMp4Path).size;
  return {
    mp4Path: outputMp4Path,
    mp4SizeBytes,
    keyframes: keyframeManifest,
    durationMs: Date.now() - startMs,
  };
}

// CLI Entrypoint
const isDirectRun = process.argv[1]?.endsWith('render-video.ts');
if (isDirectRun) {
  const loadedAssets = preloadNodeSvgAssets();
  const args = process.argv.slice(2);
  const keyframesOnly = args.includes('--keyframes-only');
  const widthArg = args.find((a) => a.startsWith('--width='));
  const renderWidth = widthArg ? Number(widthArg.split('=')[1]) : 720;
  const modeArg = args.find((a) => a.startsWith('--mode='));
  const renderMode = (modeArg ? modeArg.split('=')[1] : 'hybrid_svg') as RenderMode;
  const sceneArg = args.find((a) => a.startsWith('--scene='));
  const sceneFile = sceneArg ? sceneArg.split('=')[1] : 'src/scenes/hybrid-poc.scene.json';

  const scene = JSON.parse(fs.readFileSync(path.resolve(sceneFile), 'utf-8')) as SceneDocument;
  const outMp4 = path.resolve('public/renders/golden-demo.mp4');
  const qaDir = path.resolve('public/qa-frames');

  console.log(
    `[Kinetica Renderer] Loaded ${loadedAssets} external .svg assets | Mode: ${renderMode} | "${scene.title}" (${scene.duration}s @ ${scene.fps}fps, ${renderWidth}x${Math.round(
      (renderWidth * scene.height) / scene.width
    )})...`
  );

  renderSceneToMp4AndKeyframes({
    scene,
    outputMp4Path: outMp4,
    qaDir,
    renderWidth,
    renderMode,
    keyframesOnly,
    onProgress: (cur, tot) => {
      const pct = Math.round((cur / tot) * 100);
      process.stdout.write(`\r  Frame ${cur}/${tot} (${pct}%)`);
    },
  })
    .then((res) => {
      console.log(
        `\n[Kinetica Renderer] Done in ${(res.durationMs / 1000).toFixed(1)}s | Keyframes: ${res.keyframes.length} | MP4: ${(
          res.mp4SizeBytes /
          (1024 * 1024)
        ).toFixed(2)} MB`
      );
    })
    .catch((err) => {
      console.error('\n[Kinetica Renderer] Failed:', err);
      process.exit(1);
    });
}
