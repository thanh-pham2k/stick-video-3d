/**
 * Scene Composer (Hybrid SVG + Remotion Physics + Smooth Shot Transitions)
 * Deterministic pure frame renderer: composeSceneFrame(scene, timeSec, options) -> { svg, telemetry }
 * Drives BOTH the live Remotion <Player> / Vector browser preview AND the headless Node.js MP4 renderer identically.
 */

import { buildCharacterRigPose, evaluateCharacterMotion } from './animationEngine';
import { renderBeanCharacterSvg, renderSpeechBubbleSvg } from './beanCharacterFactory';
import { getParallaxLayerTransform, resolveCamera } from './cameraDirector';
import { renderCharacterSvg } from './characterFactory';
import { resolveEmotion } from './emotionEngine';
import {
  isVietnamEnvironment,
  renderCounterForeground,
  renderEnvironmentFar,
  renderEnvironmentFloorAndStool,
  renderEnvironmentForeground,
  renderEnvironmentMid,
  renderHospitalBlanketForeground,
  renderPropSvg,
} from './environmentFactory';
import { computePreIKOverrides, resolvePropsPostIK } from './interactionEngine';
import {
  renderLightingDefs,
  renderPendantLightCones,
  renderPostProcessOverlay,
  renderRainLayer,
  renderVolumetricLighting,
} from './lightingVfx';
import { clamp, f, smoothstep } from './math';
import type {
  CharacterInstance,
  CharacterRigPose,
  CharacterSvgOverrides,
  ComposedFrameTelemetry,
  RenderMode,
  RenderOptions,
  SceneDocument,
  Vec2,
} from './types';

function renderQAOverlays(
  poses: CharacterRigPose[],
  width: number,
  height: number,
  options: RenderOptions
): string {
  const parts: string[] = [];

  if (options.showGrid) {
    parts.push(`
      <g id="qa_grid" opacity="0.55">
        <line x1="${f(width / 3)}" y1="0" x2="${f(width / 3)}" y2="${height}" stroke="#38BDF8" stroke-width="1.5" stroke-dasharray="10 8" />
        <line x1="${f((width * 2) / 3)}" y1="0" x2="${f((width * 2) / 3)}" y2="${height}" stroke="#38BDF8" stroke-width="1.5" stroke-dasharray="10 8" />
        <line x1="0" y1="${f(height / 3)}" x2="${width}" y2="${f(height / 3)}" stroke="#38BDF8" stroke-width="1.5" stroke-dasharray="10 8" />
        <line x1="0" y1="${f((height * 2) / 3)}" x2="${width}" y2="${f((height * 2) / 3)}" stroke="#38BDF8" stroke-width="1.5" stroke-dasharray="10 8" />
        <rect x="70" y="210" width="${width - 140}" height="${height - 540}" fill="none" stroke="#F59E0B" stroke-width="2" stroke-dasharray="14 10" />
      </g>
    `);
  }

  if (options.showSkeleton) {
    const bones: string[] = [];
    for (const p of poses) {
      if (p.hidden) continue;
      const j = p.joints;
      const segs: Array<[Vec2, Vec2, string]> = [
        [j.pelvis, j.chest, '#F59E0B'],
        [j.chest, j.neck, '#F59E0B'],
        [j.neck, j.headCenter, '#F59E0B'],
        [j.shoulderFront, j.elbowFront, '#34D399'],
        [j.elbowFront, j.handFront, '#34D399'],
        [j.shoulderBack, j.elbowBack, '#10B981'],
        [j.elbowBack, j.handBack, '#10B981'],
        [j.hipFront, j.kneeFront, '#60A5FA'],
        [j.kneeFront, j.footFront, '#60A5FA'],
        [j.hipBack, j.kneeBack, '#3B82F6'],
        [j.kneeBack, j.footBack, '#3B82F6'],
      ];
      for (const [a, b, color] of segs) {
        bones.push(
          `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" stroke="${color}" stroke-width="4" stroke-linecap="round" />`
        );
      }
      for (const pt of [
        j.pelvis,
        j.chest,
        j.headCenter,
        j.shoulderFront,
        j.elbowFront,
        j.handFront,
        j.kneeFront,
        j.footFront,
      ]) {
        bones.push(`<circle cx="${f(pt.x)}" cy="${f(pt.y)}" r="6" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.5" />`);
      }
    }
    parts.push(`<g id="qa_skeleton">${bones.join('')}</g>`);
  }

  return parts.join('');
}

function renderActorSvg(
  char: CharacterInstance,
  pose: CharacterRigPose,
  rimLightColor: string,
  renderMode: RenderMode,
  skinOverride?: CharacterInstance['skin'],
  customSvgOverrides?: CharacterSvgOverrides,
  assetCounter?: { count: number }
): string {
  if (pose.hidden) return '';
  if ((char.rigStyle ?? 'editorial_stylized') === 'vinnobrain_bean') {
    return renderBeanCharacterSvg(char, pose, skinOverride, renderMode, customSvgOverrides, assetCounter);
  }
  return renderCharacterSvg(char, pose, rimLightColor, skinOverride);
}

/** Safely prefix all internal ids/url(#...) on an outgoing crossfade frame so zero gradients/clipPaths collide */
function namespaceTransitionLayer(markup: string, prefix: string): string {
  const ids = new Set<string>();
  const rx = /\bid=(["'])([^"']+)\1/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(markup)) !== null) {
    if (m[2]) ids.add(m[2]);
  }
  let out = markup;
  for (const rawId of ids) {
    const esc = rawId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nextId = `${prefix}${rawId}`;
    out = out.replace(new RegExp(`\\bid=(["'])${esc}\\1`, 'g'), `id=$1${nextId}$1`);
    out = out.replace(new RegExp(`url\\(\\s*#${esc}\\s*\\)`, 'g'), `url(#${nextId})`);
    out = out.replace(new RegExp(`((?:xlink:)?href=)(["'])#${esc}\\2`, 'g'), `$1$2#${nextId}$2`);
  }
  return out;
}

/** Word-wrap Vietnamese voice-over narration caption into 1-3 balanced lines for crisp 9:16 Shorts readability */
function wrapCaptionLines(text: string, maxCharsPerLine = 40): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxCharsPerLine) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);

  // Prevent awkward single-word orphan lines (e.g., "ổ." or "nhân.") by pulling one word down
  if (lines.length >= 2) {
    const last = lines[lines.length - 1];
    const prevWords = lines[lines.length - 2].split(' ');
    if (last.length <= 10 && prevWords.length >= 3) {
      const moved = prevWords.pop()!;
      lines[lines.length - 2] = prevWords.join(' ');
      lines[lines.length - 1] = `${moved} ${last}`;
    }
  }
  return lines;
}

function renderNarrationCaptionOverlay(
  scene: SceneDocument,
  timeSec: number,
  width: number,
  height: number
): string {
  const captions = scene.narrationCaptions;
  if (!captions || captions.length === 0) return '';
  const active = captions.find((c) => timeSec >= c.start && timeSec <= c.end);
  if (!active) return '';

  const dur = Math.max(0.1, active.end - active.start);
  const prog = (timeSec - active.start) / dur;
  const fadeIn = smoothstep(0, Math.min(0.12, 0.25 / dur), prog);
  const fadeOut = 1 - smoothstep(1 - Math.min(0.12, 0.25 / dur), 1, prog);
  const opacity = clamp(fadeIn * fadeOut, 0, 1);

  const lines = wrapCaptionLines(active.text, 40);
  const lineH = 44;
  const padY = 24;
  const boxH = lines.length * lineH + padY * 2;
  const boxW = Math.min(width - 92, 960);
  const boxX = (width - boxW) / 2;
  const boxY = height - 245 - boxH / 2;

  const textNodes = lines
    .map(
      (line, idx) =>
        `<text x="${f(width / 2)}" y="${f(boxY + padY + 32 + idx * lineH)}" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, Noto Sans, sans-serif" font-weight="700" font-size="31" fill="#FAF6ED">${line}</text>`
    )
    .join('');

  return `
    <g id="narration_caption" opacity="${f(opacity)}">
      <rect x="${f(boxX)}" y="${f(boxY)}" width="${f(boxW)}" height="${f(boxH)}" rx="22"
            fill="#0B0D14" opacity="0.76" stroke="#E5C07B" stroke-width="2" stroke-opacity="0.38" />
      ${textNodes}
    </g>
  `;
}

export interface ComposedFrameResult {
  svg: string;
  telemetry: ComposedFrameTelemetry;
}

interface SingleLayerBuild {
  bodyMarkup: string;
  telemetry: ComposedFrameTelemetry;
  poses: CharacterRigPose[];
}

function buildSingleFrameLayers(
  scene: SceneDocument,
  timeSec: number,
  options: RenderOptions,
  renderMode: RenderMode,
  allowTransitionCheck: boolean
): SingleLayerBuild {
  const width = scene.width;
  const height = scene.height;
  const enableTransitions = allowTransitionCheck && (options.enableTransitions ?? true);
  const enableCinematicPass =
    renderMode === 'hybrid_svg' && (options.enableFilmGrain ?? true);
  const assetCounter = { count: 0 };

  // 1. Resolve virtual camera (Remotion spring + per-shot env/grade/rain overrides)
  const camera = resolveCamera(scene, timeSec, renderMode, enableTransitions);

  const envId = options.environmentOverride ?? camera.environment ?? scene.environment;
  const lighting = {
    ...scene.lighting,
    grade: options.gradeOverride ?? camera.grade ?? scene.lighting.grade,
    rainIntensity: camera.rainIntensity ?? scene.lighting.rainIntensity,
  };

  // 2. Pass 1: Evaluate character root, active clip & view/outfit overrides
  const motionEvalMap: Record<string, ReturnType<typeof evaluateCharacterMotion>> = {};
  const approxHeadMap: Record<string, Vec2> = {};
  for (const char of scene.characters) {
    const evalRes = evaluateCharacterMotion(char, timeSec);
    motionEvalMap[char.id] = evalRes;
    const s = char.scale ?? 1;
    const isBean = (char.rigStyle ?? 'editorial_stylized') === 'vinnobrain_bean';
    approxHeadMap[char.id] = {
      x: evalRes.root.x + (isBean ? 0 : evalRes.facing * 20 * s),
      y: evalRes.root.y - (isBean ? 448 : char.seated ? 560 : 665) * s,
    };
  }

  // 3. Pass 1: Interaction IK overrides (for props sliding or being reached)
  const preIKOverrides = computePreIKOverrides(scene.props, timeSec);

  // Approximate prop positions for eye-gaze lookAt tracking
  const approxProps = resolvePropsPostIK(scene.props, {}, timeSec);
  const propLookupMap: Record<string, Vec2> = {};
  for (const p of approxProps) {
    propLookupMap[p.id] = p.pos;
  }

  // 4 & 5. Resolve Emotion Engine (with Procedural Lip-Sync Visemes) + Final 2-Bone IK Rig Poses
  const poseMap: Record<string, CharacterRigPose> = {};
  const poseList: CharacterRigPose[] = [];
  for (const char of scene.characters) {
    const m = motionEvalMap[char.id];
    const { state: emotionState, headTiltOffset } = resolveEmotion(
      char,
      timeSec,
      approxHeadMap[char.id],
      m.facing,
      {
        getCharacterHead: (id) => approxHeadMap[id],
        getPropPos: (id) => propLookupMap[id],
      },
      options.emotionOverrides?.[char.id],
      scene.speechBubbles
    );

    const rigPose = buildCharacterRigPose(
      char,
      m,
      emotionState,
      headTiltOffset,
      preIKOverrides[char.id]
    );
    poseMap[char.id] = rigPose;
    poseList.push(rigPose);
  }

  // 6. Pass 2: Final prop positions anchored tightly to solved hand sockets
  const resolvedProps = resolvePropsPostIK(scene.props, poseMap, timeSec);

  // Depth-separated parallax transforms
  const tfFar = getParallaxLayerTransform(camera, width, height, 0.34);
  const tfMid = getParallaxLayerTransform(camera, width, height, 0.72);
  const tfHero = getParallaxLayerTransform(camera, width, height, 1.0);
  const tfFore = getParallaxLayerTransform(camera, width, height, 1.24);

  // Depth-of-field atmospheric separation veil on close-up shots
  const bgVeilColor = isVietnamEnvironment(envId) ? '#261C12' : '#0C101B';
  const bgVeilOpacity = camera.bgBlur > 0.25 ? f(camera.bgBlur * (isVietnamEnvironment(envId) ? 0.14 : 0.22)) : '0';

  // Sort characters by zDepth
  const sortedChars = [...scene.characters].sort((a, b) => a.zDepth - b.zDepth);
  const charsBehindCounter = sortedChars.filter((c) => c.zDepth <= 1.0);
  const charsInFront = sortedChars.filter((c) => c.zDepth > 1.0);

  // Stool anchor (Café scenes only)
  const seatedChar = scene.characters.find((c) => c.seated);
  const stoolX = seatedChar ? poseMap[seatedChar.id].root.x : 335;
  const stoolFloorY = seatedChar ? poseMap[seatedChar.id].root.y : 1485;

  // Active speech bubbles in Hero coordinate space
  const speechBubblesSvg = (scene.speechBubbles ?? [])
    .filter((b) => timeSec >= b.start && timeSec <= b.end)
    .map((b) => {
      const speakerPose = poseMap[b.speakerId];
      if (!speakerPose || speakerPose.hidden) return '';
      const progress = (timeSec - b.start) / Math.max(0.001, b.end - b.start);
      return renderSpeechBubbleSvg(b, speakerPose.joints.headCenter, speakerPose.scale, progress);
    })
    .join('');

  const bodyMarkup = `
    ${renderLightingDefs(envId, lighting)}

    <!-- Layer 0: Far 2.5D Sky / Skyline & Rain -->
    <g transform="${tfFar}">
      ${renderEnvironmentFar(envId, timeSec, lighting.grade)}
      ${renderRainLayer(timeSec, lighting.rainIntensity)}
    </g>

    <!-- Layer 1: Midground Architecture, Village / Old House / Café + Pendant Light Cones -->
    <g transform="${tfMid}">
      ${renderEnvironmentMid(envId, timeSec, lighting.grade, renderMode, assetCounter)}
      ${renderPendantLightCones(envId, timeSec, lighting)}
    </g>

    ${
      camera.bgBlur > 0.25
        ? `<rect x="0" y="0" width="${width}" height="${height}" fill="${bgVeilColor}" opacity="${bgVeilOpacity}" />`
        : ''
    }

    <!-- Layer 2: Hero Action Plane (Floor, Furniture, Characters, Props & Speech Bubbles) -->
    <g transform="${tfHero}">
      ${renderEnvironmentFloorAndStool(envId, stoolX, stoolFloorY, lighting.grade, renderMode, assetCounter)}

      <!-- Café Counter (auto-omitted in Vietnamese environments) -->
      ${renderCounterForeground(envId)}

      <!-- Characters on hero plane -->
      ${charsBehindCounter
        .map((c) =>
          renderActorSvg(
            c,
            poseMap[c.id],
            lighting.rimLightColor,
            renderMode,
            options.skinOverrides?.[c.id],
            options.customSvgOverrides?.[c.id],
            assetCounter
          )
        )
        .join('')}

      <!-- Mid-plane Interactive Props (zDepth <= 1.0) -->
      ${resolvedProps
        .filter((p) => p.zDepth <= 1.0)
        .map((p) => renderPropSvg(p, timeSec, lighting.rimLightColor, renderMode, assetCounter))
        .join('')}

      <!-- Foreground actors (zDepth > 1.0) -->
      ${charsInFront
        .map((c) =>
          renderActorSvg(
            c,
            poseMap[c.id],
            lighting.rimLightColor,
            renderMode,
            options.skinOverrides?.[c.id],
            options.customSvgOverrides?.[c.id],
            assetCounter
          )
        )
        .join('')}

      <!-- Foreground Interactive Props (zDepth > 1.0, e.g., held cups/letters/bread in foreground hands) -->
      ${resolvedProps
        .filter((p) => p.zDepth > 1.0)
        .map((p) => renderPropSvg(p, timeSec, lighting.rimLightColor, renderMode, assetCounter))
        .join('')}

      <!-- Hospital Bed Foreground Blanket (tucks naturally over resting patient's lower torso) -->
      ${renderHospitalBlanketForeground(envId)}

      <!-- Comic/Storytelling Speech Bubbles -->
      ${speechBubblesSvg}

      <!-- Volumetric Dust Motes / Sunlit Pollen -->
      ${renderVolumetricLighting(timeSec, lighting)}

      <!-- Optional Skeleton QA Overlay in Hero Space -->
      ${options.showSkeleton ? renderQAOverlays(poseList, width, height, { showSkeleton: true }) : ''}
    </g>

    <!-- Layer 3: Foreground 2.5D Framing Elements -->
    <g transform="${tfFore}">
      ${renderEnvironmentForeground(envId, timeSec)}
    </g>

    <!-- Layer 4: Screen-Space Filmic Color Grade, Optical Bloom, Grain & Vignette -->
    ${renderPostProcessOverlay(lighting, width, height, timeSec, enableCinematicPass)}
  `;

  const telemetry: ComposedFrameTelemetry = {
    timeSec,
    frameIndex: Math.round(timeSec * scene.fps),
    renderMode,
    mountedSvgAssets: assetCounter.count,
    camera,
    characters: scene.characters.map((c) => {
      const p = poseMap[c.id];
      return {
        id: c.id,
        name: c.name,
        emotion: p.emotion.primary,
        viseme: p.emotion.viseme ?? 'rest',
        clip: p.activeClip,
        root: p.root,
        handFront: p.joints.handFront,
      };
    }),
    props: resolvedProps.map((p) => ({
      id: p.id,
      type: p.type,
      pos: p.pos,
      holderId: p.holderId,
    })),
  };

  return { bodyMarkup, telemetry, poses: poseList };
}

/**
 * Pure deterministic frame composition with Remotion-driven shot transitions.
 */
export function composeSceneFrame(
  scene: SceneDocument,
  timeSec: number,
  options: RenderOptions = {}
): ComposedFrameResult {
  const width = scene.width;
  const height = scene.height;
  const renderMode: RenderMode = options.renderMode ?? 'hybrid_svg';

  const current = buildSingleFrameLayers(scene, timeSec, options, renderMode, true);
  const cam = current.telemetry.camera;
  const tr = cam.transition;

  let compositeBody = current.bodyMarkup;

  // Optional Cinematic Horizontal Split-Screen (Browser SVG & Remotion Player; headless Resvg handles split-screen in RGBA space when enableTransitions=false)
  if (cam.splitScreen && (options.enableTransitions ?? true)) {
    const sp = cam.splitScreen;
    const topLayer = buildSingleFrameLayers(scene, sp.topTime, options, renderMode, false);
    const botLayer = buildSingleFrameLayers(scene, sp.bottomTime, options, renderMode, false);
    const topSafe = namespaceTransitionLayer(topLayer.bodyMarkup, 'sp_top_');
    const botSafe = namespaceTransitionLayer(botLayer.bodyMarkup, 'sp_bot_');
    const topDy = sp.topOffsetY ?? -500;
    const botDy = sp.bottomOffsetY ?? 460;
    compositeBody = `
      <defs>
        <clipPath id="split_clip_top"><rect x="0" y="0" width="${width}" height="${Math.floor(height / 2) - 5}" /></clipPath>
        <clipPath id="split_clip_bot"><rect x="0" y="${Math.floor(height / 2) + 5}" width="${width}" height="${Math.ceil(height / 2) - 5}" /></clipPath>
      </defs>
      <g clip-path="url(#split_clip_top)">
        <g transform="translate(0, ${f(topDy)})">${topSafe}</g>
      </g>
      <g clip-path="url(#split_clip_bot)">
        <g transform="translate(0, ${f(botDy)})">${botSafe}</g>
      </g>
      <rect x="0" y="${Math.floor(height / 2) - 6}" width="${width}" height="12" fill="#0B0C10" />
      <rect x="0" y="${Math.floor(height / 2) - 1}" width="${width}" height="2" fill="#E6C27D" opacity="0.55" />
    `;
  } else if (tr && tr.active && renderMode === 'hybrid_svg') {
    const t = smoothstep(0, 1, clamp(tr.progress, 0, 1));
    if (tr.type === 'crossfade') {
      const prev = buildSingleFrameLayers(scene, tr.prevShotEndTime, options, renderMode, false);
      const prevSafe = namespaceTransitionLayer(prev.bodyMarkup, 'prev_tr_');
      compositeBody = `
        <g id="shot_outgoing">${prevSafe}</g>
        <g id="shot_incoming" opacity="${f(t)}">${current.bodyMarkup}</g>
      `;
    } else if (tr.type === 'dip_warm') {
      const veilAlpha = Math.sin((1 - t) * Math.PI * 0.5) * 0.62;
      if (t < 0.45) {
        const prev = buildSingleFrameLayers(scene, tr.prevShotEndTime, options, renderMode, false);
        const prevSafe = namespaceTransitionLayer(prev.bodyMarkup, 'prev_tr_');
        const blendIn = smoothstep(0.15, 0.45, t);
        compositeBody = `
          <g id="shot_outgoing">${prevSafe}</g>
          <g id="shot_incoming" opacity="${f(blendIn)}">${current.bodyMarkup}</g>
          <rect x="0" y="0" width="${width}" height="${height}" fill="#2E1D0E" opacity="${f(veilAlpha)}" />
        `;
      } else {
        compositeBody = `
          ${current.bodyMarkup}
          <rect x="0" y="0" width="${width}" height="${height}" fill="#2E1D0E" opacity="${f(veilAlpha)}" />
        `;
      }
    }
  }

  const narrationSvg = renderNarrationCaptionOverlay(scene, timeSec, width, height);
  const fadeBlackSvg =
    cam.fadeToBlackAlpha && cam.fadeToBlackAlpha > 0.005
      ? `<rect x="0" y="0" width="${width}" height="${height}" fill="#050608" opacity="${f(cam.fadeToBlackAlpha)}" />`
      : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="geometricPrecision">
  ${compositeBody}
  ${narrationSvg}
  ${fadeBlackSvg}
  <!-- Optional Rule-of-Thirds & Shorts Safe-Zone QA Overlay -->
  ${options.showGrid ? renderQAOverlays(current.poses, width, height, { showGrid: true }) : ''}
</svg>`;

  return { svg, telemetry: current.telemetry };
}
