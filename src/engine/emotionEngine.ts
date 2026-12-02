/**
 * Emotion Engine
 * Maps high-level emotion presets + intensity + eye-gaze targets + automatic blinking
 * into parametric facial & body-language rig parameters.
 */

import { clamp, lerp, smoothstep } from './math';
import type {
  CharacterInstance,
  EmotionId,
  EmotionKeyframe,
  ResolvedEmotionState,
  SpeechBubbleSegment,
  Vec2,
  VisemeId,
} from './types';

interface EmotionPreset {
  eyelidTop: number;
  eyelidBottom: number;
  browLeftY: number;
  browRightY: number;
  browLeftAngle: number;
  browRightAngle: number;
  mouthCurve: number;
  mouthOpen: number;
  mouthWidth: number;
  blushOpacity: number;
  underEyeOpacity: number;
  postureSlump: number;
}

export const EMOTION_PRESETS: Record<EmotionId, EmotionPreset> = {
  neutral: {
    eyelidTop: 0.08,
    eyelidBottom: 0.0,
    browLeftY: 0,
    browRightY: 0,
    browLeftAngle: 0,
    browRightAngle: 0,
    mouthCurve: 0.08,
    mouthOpen: 0.0,
    mouthWidth: 0.82,
    blushOpacity: 0.12,
    underEyeOpacity: 0.0,
    postureSlump: 0.0,
  },
  exhausted: {
    eyelidTop: 0.48,
    eyelidBottom: 0.1,
    browLeftY: 3.5,
    browRightY: 3.5,
    browLeftAngle: -10,
    browRightAngle: 10,
    mouthCurve: -0.32,
    mouthOpen: 0.06,
    mouthWidth: 0.72,
    blushOpacity: 0.04,
    underEyeOpacity: 0.65,
    postureSlump: 0.9,
  },
  dejected: {
    eyelidTop: 0.36,
    eyelidBottom: 0.04,
    browLeftY: 2.0,
    browRightY: 2.0,
    browLeftAngle: -14,
    browRightAngle: 14,
    mouthCurve: -0.45,
    mouthOpen: 0.0,
    mouthWidth: 0.68,
    blushOpacity: 0.06,
    underEyeOpacity: 0.48,
    postureSlump: 0.78,
  },
  surprised: {
    eyelidTop: -0.1,
    eyelidBottom: 0.0,
    browLeftY: -8.5,
    browRightY: -8.5,
    browLeftAngle: -6,
    browRightAngle: 6,
    mouthCurve: -0.05,
    mouthOpen: 0.58,
    mouthWidth: 0.52,
    blushOpacity: 0.14,
    underEyeOpacity: 0.2,
    postureSlump: 0.15,
  },
  curious: {
    eyelidTop: 0.02,
    eyelidBottom: 0.05,
    browLeftY: -4.5,
    browRightY: -1.5,
    browLeftAngle: -5,
    browRightAngle: 8,
    mouthCurve: 0.14,
    mouthOpen: 0.08,
    mouthWidth: 0.74,
    blushOpacity: 0.16,
    underEyeOpacity: 0.1,
    postureSlump: 0.12,
  },
  warm_smile: {
    eyelidTop: 0.08,
    eyelidBottom: 0.32,
    browLeftY: -2.5,
    browRightY: -2.5,
    browLeftAngle: -5,
    browRightAngle: 5,
    mouthCurve: 0.72,
    mouthOpen: 0.12,
    mouthWidth: 0.96,
    blushOpacity: 0.36,
    underEyeOpacity: 0.0,
    postureSlump: 0.0,
  },
  touched: {
    eyelidTop: 0.14,
    eyelidBottom: 0.42,
    browLeftY: -3.0,
    browRightY: -3.0,
    browLeftAngle: -11,
    browRightAngle: 11,
    mouthCurve: 0.56,
    mouthOpen: 0.08,
    mouthWidth: 0.88,
    blushOpacity: 0.46,
    underEyeOpacity: 0.08,
    postureSlump: 0.08,
  },
  cheerful: {
    eyelidTop: 0.04,
    eyelidBottom: 0.54,
    browLeftY: -4.5,
    browRightY: -4.5,
    browLeftAngle: -4,
    browRightAngle: 4,
    mouthCurve: 0.95,
    mouthOpen: 0.46,
    mouthWidth: 1.08,
    blushOpacity: 0.44,
    underEyeOpacity: 0.0,
    postureSlump: 0.0,
  },
  determined: {
    eyelidTop: 0.22,
    eyelidBottom: 0.14,
    browLeftY: 2.5,
    browRightY: 2.5,
    browLeftAngle: 12,
    browRightAngle: -12,
    mouthCurve: 0.12,
    mouthOpen: 0.0,
    mouthWidth: 0.84,
    blushOpacity: 0.1,
    underEyeOpacity: 0.05,
    postureSlump: 0.0,
  },
  calm_stoic: {
    eyelidTop: 0.34,
    eyelidBottom: 0.0,
    browLeftY: 0,
    browRightY: 0,
    browLeftAngle: -2,
    browRightAngle: 2,
    mouthCurve: 0.38,
    mouthOpen: 0.0,
    mouthWidth: 0.84,
    blushOpacity: 0.08,
    underEyeOpacity: 0.0,
    postureSlump: 0.0,
  },
  happy_crescent: {
    eyelidTop: 0.0,
    eyelidBottom: 0.65,
    browLeftY: -2.0,
    browRightY: -2.0,
    browLeftAngle: -4,
    browRightAngle: 4,
    mouthCurve: 0.68,
    mouthOpen: 0.0,
    mouthWidth: 0.88,
    blushOpacity: 0.32,
    underEyeOpacity: 0.0,
    postureSlump: 0.0,
  },
  wide_laugh: {
    eyelidTop: 0.0,
    eyelidBottom: 0.72,
    browLeftY: -4.0,
    browRightY: -4.0,
    browLeftAngle: -5,
    browRightAngle: 5,
    mouthCurve: 0.96,
    mouthOpen: 0.82,
    mouthWidth: 1.15,
    blushOpacity: 0.36,
    underEyeOpacity: 0.0,
    postureSlump: 0.0,
  },
};

export const EMOTION_LIST: Array<{ id: EmotionId; label: string; description: string }> = [
  { id: 'calm_stoic', label: 'Calm Stoic', description: 'Half-lidded composed gaze with gentle quiet smile' },
  { id: 'happy_crescent', label: 'Happy Crescent', description: 'Warm curved ^ ^ eyes and affectionate smile' },
  { id: 'wide_laugh', label: 'Wide Laugh', description: 'Joyful open laugh with bright ^ ^ eyes' },
  { id: 'neutral', label: 'Neutral', description: 'Calm resting expression' },
  { id: 'exhausted', label: 'Exhausted', description: 'Heavy lids, slumped shoulders, weary sigh' },
  { id: 'dejected', label: 'Dejected', description: 'Downcast gaze, angled inner brows' },
  { id: 'surprised', label: 'Surprised', description: 'Wide eyes, raised brows, soft gasp' },
  { id: 'curious', label: 'Curious', description: 'Asymmetric lifted brow, focused gaze' },
  { id: 'warm_smile', label: 'Warm Smile', description: 'Soft lower-lid crinkle, gentle blush' },
  { id: 'touched', label: 'Touched', description: 'Softly arched brows, genuine heartfelt warmth' },
  { id: 'cheerful', label: 'Cheerful', description: 'Bright laughing eyes, open warm smile' },
  { id: 'determined', label: 'Determined', description: 'Focused furrowed brow, steady posture' },
];

/** Deterministic natural blinking (approx every 3.4s with brief 0.16s blink) */
function computeBlink(timeSec: number, seedOffset: number): number {
  const period = 3.45;
  const localT = (timeSec + seedOffset) % period;
  const blinkStart = 2.85;
  const blinkDur = 0.17;
  if (localT < blinkStart || localT > blinkStart + blinkDur) return 0;
  const p = (localT - blinkStart) / blinkDur;
  return p < 0.45 ? smoothstep(0, 0.45, p) : 1 - smoothstep(0.45, 1, p);
}

function blendPreset(a: EmotionPreset, b: EmotionPreset, t: number): EmotionPreset {
  return {
    eyelidTop: lerp(a.eyelidTop, b.eyelidTop, t),
    eyelidBottom: lerp(a.eyelidBottom, b.eyelidBottom, t),
    browLeftY: lerp(a.browLeftY, b.browLeftY, t),
    browRightY: lerp(a.browRightY, b.browRightY, t),
    browLeftAngle: lerp(a.browLeftAngle, b.browLeftAngle, t),
    browRightAngle: lerp(a.browRightAngle, b.browRightAngle, t),
    mouthCurve: lerp(a.mouthCurve, b.mouthCurve, t),
    mouthOpen: lerp(a.mouthOpen, b.mouthOpen, t),
    mouthWidth: lerp(a.mouthWidth, b.mouthWidth, t),
    blushOpacity: lerp(a.blushOpacity, b.blushOpacity, t),
    underEyeOpacity: lerp(a.underEyeOpacity, b.underEyeOpacity, t),
    postureSlump: lerp(a.postureSlump, b.postureSlump, t),
  };
}

/**
 * Procedural Lip-Sync Viseme Solver
 * Deterministically maps active Vietnamese speech bubble text & timing into expressive mouth visemes
 * ('closed' | 'ah' | 'oh' | 'ee' | 'fv') at natural speech cadence (~10.5 syllables/sec).
 */
export function resolveLipSyncViseme(
  speechBubbles: SpeechBubbleSegment[] | undefined,
  characterId: string,
  timeSec: number
): VisemeId {
  if (!speechBubbles || speechBubbles.length === 0) return 'rest';

  const active = speechBubbles.find(
    (b) => b.speakerId === characterId && timeSec >= b.start + 0.04 && timeSec <= b.end - 0.08
  );
  if (!active) return 'rest';

  const dur = Math.max(0.15, active.end - active.start - 0.12);
  const progress = clamp((timeSec - (active.start + 0.04)) / dur, 0, 0.999);

  // Strip punctuation, normalize diacritics cleanly for vowel-viseme classification
  const normalized = active.text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

  // Map each character index across speaking duration
  const charIdx = Math.min(normalized.length - 1, Math.floor(progress * normalized.length));
  const ch = normalized[charIdx] ?? ' ';

  // Brief micro-close between words for crisp cartoon lip-sync rhythm
  if (ch === ' ' || ch === ',' || ch === '.' || ch === '!' || ch === '?') {
    return 'closed';
  }

  // Open/close syllable oscillation so sustained vowels still articulate naturally
  const beatPhase = ((timeSec - active.start) * 10.5) % 1;
  if (beatPhase > 0.82) return 'closed';

  if (ch === 'o' || ch === 'u') return 'oh';
  if (ch === 'a') return 'ah';
  if (ch === 'e' || ch === 'i' || ch === 'y') return 'ee';
  if (ch === 'f' || ch === 'v' || ch === 'p' || ch === 'b' || ch === 'm') return 'fv';

  // Consonants peek at nearest vowel in the same word for realistic co-articulation
  const nextCh = normalized[charIdx + 1] ?? '';
  if (nextCh === 'o' || nextCh === 'u') return 'oh';
  if (nextCh === 'a') return 'ah';
  if (nextCh === 'e' || nextCh === 'i' || nextCh === 'y') return 'ee';

  return beatPhase < 0.45 ? 'ah' : 'ee';
}

export function resolveEmotion(
  character: CharacterInstance,
  timeSec: number,
  headPos: Vec2,
  facing: 1 | -1,
  worldLookup: {
    getCharacterHead: (id: string) => Vec2 | undefined;
    getPropPos: (id: string) => Vec2 | undefined;
  },
  overrideEmotion?: EmotionId,
  speechBubbles?: SpeechBubbleSegment[]
): { state: ResolvedEmotionState; headTiltOffset: number } {
  const seed = character.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 0.13;
  const blinkAmount = computeBlink(timeSec, seed);
  const viseme = resolveLipSyncViseme(speechBubbles, character.id, timeSec);

  if (overrideEmotion) {
    const preset = EMOTION_PRESETS[overrideEmotion];
    return {
      state: {
        primary: overrideEmotion,
        intensity: 1,
        blinkAmount,
        ...preset,
        pupilOffset: { x: facing * 0.15, y: 0 },
        viseme,
      },
      headTiltOffset: 0,
    };
  }

  const keys = [...character.emotions].sort((a, b) => a.time - b.time);
  if (keys.length === 0) {
    return {
      state: {
        primary: 'neutral',
        intensity: 1,
        blinkAmount,
        ...EMOTION_PRESETS.neutral,
        pupilOffset: { x: facing * 0.15, y: 0 },
        viseme,
      },
      headTiltOffset: 0,
    };
  }

  // Locate surrounding keyframes
  let prev: EmotionKeyframe = keys[0];
  let next: EmotionKeyframe = keys[0];
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].time <= timeSec) {
      prev = keys[i];
      next = keys[Math.min(i + 1, keys.length - 1)];
    }
  }

  // Smooth transition window: crossfade over 0.45s leading into next keyframe (or full span if shorter)
  const transitionWindow = Math.min(0.45, Math.max(0.001, next.time - prev.time));
  let blendT = 0;
  if (next.time > prev.time) {
    const startFade = next.time - transitionWindow;
    if (timeSec >= startFade) {
      blendT = smoothstep(startFade, next.time, timeSec);
    }
  }

  const presetA = EMOTION_PRESETS[prev.emotion];
  const presetB = EMOTION_PRESETS[next.emotion];
  const intensityA = prev.intensity ?? 1;
  const intensityB = next.intensity ?? 1;
  const blendedIntensity = lerp(intensityA, intensityB, blendT);

  const rawBlended = blendPreset(presetA, presetB, blendT);
  const blended = blendPreset(EMOTION_PRESETS.neutral, rawBlended, blendedIntensity);

  // Resolve gaze lookAt vector
  const resolveLookTarget = (kf: EmotionKeyframe): Vec2 => {
    if (!kf.lookAt) return { x: facing * 0.18, y: 0.05 };
    let targetWorld: Vec2 | undefined;
    if (kf.lookAt.type === 'world') {
      targetWorld = { x: kf.lookAt.x, y: kf.lookAt.y };
    } else if (kf.lookAt.type === 'character') {
      targetWorld = worldLookup.getCharacterHead(kf.lookAt.id);
    } else if (kf.lookAt.type === 'prop') {
      targetWorld = worldLookup.getPropPos(kf.lookAt.id);
    }
    if (!targetWorld) return { x: facing * 0.18, y: 0.05 };
    const dx = targetWorld.x - headPos.x;
    const dy = targetWorld.y - headPos.y;
    const d = Math.hypot(dx, dy) || 1;
    return {
      x: clamp((dx / d) * 0.9, -0.85, 0.85),
      y: clamp((dy / d) * 0.75, -0.65, 0.72),
    };
  };

  const lookA = resolveLookTarget(prev);
  const lookB = resolveLookTarget(next);
  const pupilOffset: Vec2 = {
    x: lerp(lookA.x, lookB.x, blendT),
    y: lerp(lookA.y, lookB.y, blendT),
  };

  const headTiltOffset = lerp(prev.headTiltOffset ?? 0, next.headTiltOffset ?? 0, blendT);
  const activeEmotion = blendT > 0.5 ? next.emotion : prev.emotion;

  // Slightly suppress blink right at surprised peak so reaction reads sharply
  const effectiveBlink = activeEmotion === 'surprised' ? blinkAmount * 0.2 : blinkAmount;

  return {
    state: {
      primary: activeEmotion,
      intensity: blendedIntensity,
      blinkAmount: effectiveBlink,
      ...blended,
      pupilOffset,
      viseme,
    },
    headTiltOffset,
  };
}
