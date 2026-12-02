/**
 * Camera Director (Upgraded with Remotion Spring Physics & Shot Transitions)
 * Multi-shot timeline evaluation using real Remotion `spring()` and `interpolate()` curves,
 * Rick's Clips-style snappy push-ins, shot boundary transition states (`crossfade`, `dip_warm`, `whip_zoom`),
 * organic handheld drift, and 2.5D depth-based parallax projection.
 */

import { interpolate, spring } from 'remotion';
import { applyEasing, clamp, f, smoothNoise1D } from './math';
import type {
  CameraShot,
  RenderMode,
  ResolvedCameraState,
  ResolvedShotTransition,
  SceneDocument,
} from './types';

export function resolveCamera(
  scene: SceneDocument,
  timeSec: number,
  renderMode: RenderMode = 'hybrid_svg',
  enableTransitions = true
): ResolvedCameraState {
  const shots = [...scene.cameraShots].sort((a, b) => a.start - b.start);
  if (shots.length === 0) {
    return {
      shotId: 'default',
      shotLabel: 'Default Wide',
      x: scene.width / 2,
      y: scene.height / 2,
      zoom: 1,
      roll: 0,
      bgBlur: 0,
      shotProgress: 0,
      usedRemotionSpring: false,
    };
  }

  let activeIdx = 0;
  for (let i = 0; i < shots.length; i++) {
    if (timeSec >= shots[i].start) {
      activeIdx = i;
    }
  }
  const active: CameraShot = shots[activeIdx];
  const prevShot: CameraShot | undefined = activeIdx > 0 ? shots[activeIdx - 1] : undefined;

  const fps = scene.fps || 30;
  const dur = Math.max(0.001, active.end - active.start);
  const localTime = Math.max(0, timeSec - active.start);
  const rawProgress = clamp(localTime / dur, 0, 1);

  // Use real Remotion spring() physics when enabled in Hybrid SVG + Remotion mode
  const useSpring =
    renderMode === 'hybrid_svg' && (active.springCamera === true || active.easing === 'spring');

  let curveT: number;
  if (useSpring) {
    const localFrame = localTime * fps;
    const durationInFrames = Math.max(12, Math.round(dur * fps));
    // Rick's Clips style snappy spring push-in with clean settling
    const sp = spring({
      frame: localFrame,
      fps,
      durationInFrames: Math.min(durationInFrames, Math.round(fps * 1.15)),
      config: {
        damping: 17,
        stiffness: 115,
        mass: 0.92,
      },
    });
    // Blend snappy Remotion spring arrival (75%) with gentle continuous drift (25%) so long shots never feel frozen
    curveT = sp * 0.78 + applyEasing(rawProgress, 'easeInOutSine') * 0.22;
  } else {
    curveT = applyEasing(rawProgress, active.easing ?? 'easeInOutSine');
  }

  let baseX = interpolate(curveT, [0, 1], [active.from.x, active.to.x]);
  let baseY = interpolate(curveT, [0, 1], [active.from.y, active.to.y]);
  let zoom = interpolate(curveT, [0, 1], [active.from.zoom, active.to.zoom]);
  let baseRoll = interpolate(curveT, [0, 1], [active.from.roll ?? 0, active.to.roll ?? 0]);

  // Evaluate shot transition window at shot entry
  let transition: ResolvedShotTransition | undefined;
  const transType = active.transition ?? 'cut';
  const transDur = active.transitionDuration ?? (transType === 'whip_zoom' ? 0.34 : 0.42);
  if (
    enableTransitions &&
    renderMode === 'hybrid_svg' &&
    prevShot &&
    transType !== 'cut' &&
    localTime < transDur
  ) {
    const tProg = clamp(localTime / Math.max(0.05, transDur), 0, 1);
    transition = {
      active: true,
      type: transType,
      progress: tProg,
      prevShotEndTime: Math.max(0, prevShot.end - 0.002),
    };

    // Whip-zoom adds an energetic Remotion spring overshoot punch right on cut-in!
    if (transType === 'whip_zoom') {
      const punch = spring({
        frame: localTime * fps,
        fps,
        durationInFrames: Math.max(8, Math.round(transDur * fps)),
        config: { damping: 14, stiffness: 185, mass: 0.7 },
      });
      const overshootZoom = interpolate(punch, [0, 1], [0.88, 1.0]);
      const overshootRoll = interpolate(punch, [0, 1], [-1.8, 0]);
      zoom *= overshootZoom;
      baseRoll += overshootRoll;
    }
  }

  // Subtle deterministic organic handheld camera breathing
  const handheld = active.handheldAmount ?? 0.25;
  const driftX = smoothNoise1D(timeSec * 0.55, 17) * 5.5 * handheld;
  const driftY = smoothNoise1D(timeSec * 0.48, 43) * 4.5 * handheld;
  const driftRoll = smoothNoise1D(timeSec * 0.35, 89) * 0.22 * handheld;

  // Optional smooth fade-to-black at end of shot (e.g., emotional finale fade out)
  let fadeToBlackAlpha = 0;
  if (active.fadeToBlack && active.fadeToBlack > 0) {
    const remaining = active.end - timeSec;
    if (remaining <= active.fadeToBlack) {
      fadeToBlackAlpha = clamp(1 - remaining / active.fadeToBlack, 0, 1);
    }
  }

  return {
    shotId: active.id,
    shotLabel: active.label,
    x: baseX + driftX,
    y: baseY + driftY,
    zoom,
    roll: baseRoll + driftRoll,
    bgBlur: active.bgBlur ?? 0,
    shotProgress: rawProgress,
    usedRemotionSpring: useSpring,
    transition,
    environment: active.environment,
    grade: active.grade,
    rainIntensity: active.rainIntensity,
    splitScreen: active.splitScreen,
    fadeToBlackAlpha,
  };
}

/**
 * Compute SVG transform attribute for a 2.5D layer at depth `zDepth`.
 * - zDepth = 1.0: Hero action plane (1:1 camera movement and zoom)
 * - zDepth < 1.0: Background plane (moves slower & scales slightly less for true 2.5D parallax!)
 * - zDepth > 1.0: Foreground framing plane (moves faster & magnifies more for immersive depth!)
 */
export function getParallaxLayerTransform(
  camera: ResolvedCameraState,
  stageWidth: number,
  stageHeight: number,
  zDepth: number
): string {
  const cx = stageWidth / 2;
  const cy = stageHeight / 2;

  // Enhanced parallax separation across far/mid/hero/fore planes
  const layerZoom = 1 + (camera.zoom - 1) * (0.42 + 0.58 * zDepth);

  // Camera displacement from stage center scaled by depth
  const camOffsetX = (camera.x - cx) * zDepth;
  const camOffsetY = (camera.y - cy) * zDepth;

  const focusX = cx + camOffsetX;
  const focusY = cy + camOffsetY;

  return `translate(${f(cx)}, ${f(cy)}) rotate(${f(-camera.roll * (0.6 + 0.4 * zDepth))}) scale(${f(layerZoom)}) translate(${f(-focusX)}, ${f(-focusY)})`;
}
