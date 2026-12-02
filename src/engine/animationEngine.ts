/**
 * Animation Engine
 * Reusable parametric Motion Clip Library + 2-Bone Analytical IK Solver + Secondary Spring Motion.
 * Supports both 'vinnobrain_bean' (zero-neck bean-stickman proportions, Front/3/4/Side views)
 * and 'editorial_stylized' articulated rigs.
 */

import { applyEasing, clamp, lerp, lerpVec2, rotateVec2, smoothstep, solveTwoBoneIK } from './math';
import type {
  CharacterInstance,
  CharacterRigPose,
  CharacterViewMode,
  HandPose,
  MotionClipId,
  MotionSegment,
  ResolvedEmotionState,
  RigStyleId,
  SkinId,
  Vec2,
} from './types';

export interface RigDimensions {
  torsoLen: number;
  neckLen: number;
  headOffsetY: number;
  upperArm: number;
  foreArm: number;
  thigh: number;
  shin: number;
}

export const STANDARD_RIG_DIMS: RigDimensions = {
  torsoLen: 202,
  neckLen: 16,
  headOffsetY: 54,
  upperArm: 130,
  foreArm: 124,
  thigh: 186,
  shin: 184,
};

/** Authentic Vin No Brain Bean-Stickman Proportions (large round head directly on bean torso + crisp stick limbs) */
export const BEAN_RIG_DIMS: RigDimensions = {
  torsoLen: 164,
  neckLen: 0,
  headOffsetY: 74,
  upperArm: 68,
  foreArm: 66,
  thigh: 96,
  shin: 96,
};

export interface ClipSample {
  hipOffsetY: number;
  torsoLean: number; // deg (+ forward in facing dir)
  headTilt: number; // deg
  headTurn: number; // -1..1
  headNodOffsetY: number;
  shoulderShrug: number;
  hairSway: number;
  coatSway: number;
  /** Hand targets expressed relative to shoulder root, in character facing space (+x = forward, +y = down) */
  handFrontLocal: Vec2;
  handBackLocal: Vec2;
  /** Foot targets relative to ground root in facing space */
  footFrontLocal: Vec2;
  footBackLocal: Vec2;
  handFrontPose: HandPose;
  handBackPose: HandPose;
}

export const MOTION_CLIP_CATALOG: Array<{
  id: MotionClipId;
  label: string;
  category: 'Idle' | 'Locomotion' | 'Interaction' | 'Expression';
  description: string;
}> = [
  { id: 'side_march_walk', label: 'Side March Walk', category: 'Locomotion', description: 'Side-profile march stride with rhythmic stick legs & arm swing' },
  { id: 'stand_calm_front', label: 'Stand Calm Front', category: 'Idle', description: 'Grounded front stance with bowed arms resting at sides' },
  { id: 'stand_pause_turn', label: 'Pause & Reflect', category: 'Expression', description: 'Slowing from walk into a quiet emotional breathing pause' },
  { id: 'shoulder_drape_laugh', label: 'Shoulder Drape Laugh', category: 'Interaction', description: 'Arm draped warmly around companion shoulder with laugh bounce' },
  { id: 'head_lean_reunion', label: 'Head Lean Reunion', category: 'Expression', description: 'Tenderly leaning round head onto loved one’s shoulder' },
  { id: 'stand_reunion_son', label: 'Reunion Stance', category: 'Expression', description: 'Gentle warm standing poise tilting slightly toward mother' },
  { id: 'walk_home_step', label: 'Walk Home Step', category: 'Locomotion', description: 'Gentle stepping onto courtyard porch with relaxed stride' },
  { id: 'idle_breathe', label: 'Idle Breathe', category: 'Idle', description: 'Relaxed standing posture with chest breath' },
  { id: 'slumped_sit', label: 'Slumped Sit', category: 'Idle', description: 'Weary seated posture with forearms on counter' },
  { id: 'seated_attentive', label: 'Seated Attentive', category: 'Idle', description: 'Upright attentive seated posture' },
  { id: 'walk_in', label: 'Walk In', category: 'Locomotion', description: 'Natural 2-bone IK stride cycle with arm swing' },
  { id: 'carry_walk', label: 'Carry Walk', category: 'Locomotion', description: 'Walking while cradling a warm cup steadily' },
  { id: 'reach_place', label: 'Reach & Place', category: 'Interaction', description: 'Leaning forward to place an item on counter' },
  { id: 'slide_push', label: 'Slide Push', category: 'Interaction', description: 'Smoothly sliding a prop across a surface' },
  { id: 'lean_counter', label: 'Lean Counter', category: 'Expression', description: 'Casual friendly lean with elbow resting on counter' },
  { id: 'nod_warm', label: 'Warm Nod', category: 'Expression', description: 'Gentle encouraging nod with subtle hand gesture' },
  { id: 'reach_pickup_hold', label: 'Reach & Hold Cup', category: 'Interaction', description: 'Reaching to pick up mug and holding near chest' },
  { id: 'toast_cheers', label: 'Grateful Toast', category: 'Expression', description: 'Raising warm cup in a quiet appreciative toast' },
  { id: 'wave_subtle', label: 'Subtle Wave', category: 'Expression', description: 'Friendly relaxed hand wave & laugh bounce' },
  { id: 'bicycle_ride', label: 'Bicycle Pedal Ride', category: 'Locomotion', description: 'Seated forward lean with hands gripping handlebars and circular IK pedaling legs' },
  { id: 'reach_offer', label: 'Reach & Offer Prop', category: 'Interaction', description: 'Warm forward gesture extending right hand to offer bread, cash, or a letter' },
  { id: 'head_shake_refuse', label: 'Gentle Refuse Shake', category: 'Expression', description: 'Kind, firm head shake while pressing payment into another hand' },
  { id: 'child_run_joy', label: 'Child Joyful Run', category: 'Locomotion', description: 'Energetic bouncy run cycle with raised arms for greeting children' },
  { id: 'hospital_rest', label: 'Hospital Bed Rest', category: 'Idle', description: 'Quiet propped resting posture gazing peacefully toward window' },
];

export function evaluateMotionClip(
  clip: MotionClipId,
  localTime: number,
  progress: number,
  seated: boolean,
  rigStyle: RigStyleId = 'editorial_stylized'
): ClipSample {
  const breath = Math.sin(localTime * 2.1);
  const slowWave = Math.sin(localTime * 1.35);

  const defaultFeet = seated
    ? { footFrontLocal: { x: 76, y: -90 }, footBackLocal: { x: 40, y: -88 } }
    : rigStyle === 'vinnobrain_bean'
      ? { footFrontLocal: { x: 32, y: 0 }, footBackLocal: { x: -32, y: 0 } }
      : { footFrontLocal: { x: 26, y: 0 }, footBackLocal: { x: -24, y: 0 } };

  switch (clip) {
    /* ---------- Vin No Brain Signature Poses & Motion Clips ---------- */
    case 'side_march_walk': {
      // Rhythmic side-profile soldier stride (matching hq1.jpg)
      const stride = localTime * 5.8;
      const sinS = Math.sin(stride);
      const cosS = Math.cos(stride);
      const bob = Math.abs(cosS) * -8.5;
      return {
        hipOffsetY: bob,
        torsoLean: 4 + sinS * 1.2,
        headTilt: sinS * 1.4,
        headTurn: 0.0,
        headNodOffsetY: bob * 0.25,
        shoulderShrug: 0,
        hairSway: -3,
        coatSway: -3,
        handFrontLocal: { x: sinS * 34, y: 122 - Math.abs(sinS) * 10 },
        handBackLocal: { x: -sinS * 34, y: 122 - Math.abs(sinS) * 10 },
        footFrontLocal: { x: sinS * 54, y: -Math.max(0, cosS) * 24 },
        footBackLocal: { x: -sinS * 54, y: -Math.max(0, -cosS) * 24 },
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    case 'walk_home_step': {
      // Gentle walk stepping onto porch and slowing to a stop
      const stride = localTime * 4.8;
      const damp = 1 - smoothstep(0.68, 1.0, progress);
      const sinS = Math.sin(stride) * damp;
      const cosS = Math.cos(stride) * damp;
      const bob = Math.abs(cosS) * -5.5 * damp;
      return {
        hipOffsetY: bob + breath * 1.2,
        torsoLean: 2.5 * damp,
        headTilt: sinS * 1.2,
        headTurn: lerp(0.15, 0.0, progress),
        headNodOffsetY: bob * 0.2,
        shoulderShrug: 0,
        hairSway: 0,
        coatSway: 0,
        handFrontLocal: { x: -8 + sinS * 16, y: 112 },
        handBackLocal: { x: 8 - sinS * 16, y: 112 },
        footFrontLocal: { x: 30 + sinS * 34, y: -Math.max(0, cosS) * 18 },
        footBackLocal: { x: -30 - sinS * 34, y: -Math.max(0, -cosS) * 18 },
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    case 'stand_calm_front': {
      // Iconic grounded front stance with both arms bowed gently along bean sides (ref_max.jpg!)
      return {
        hipOffsetY: breath * 1.4,
        torsoLean: slowWave * 0.6,
        headTilt: slowWave * 1.4,
        headTurn: 0.0,
        headNodOffsetY: breath * 0.6,
        shoulderShrug: breath * 0.5,
        hairSway: 0,
        coatSway: 0,
        handFrontLocal: { x: -12, y: 112 + breath * 1.2 },
        handBackLocal: { x: 12, y: 112 + breath * 1.2 },
        footFrontLocal: { x: 30, y: 0 },
        footBackLocal: { x: -30, y: 0 },
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    case 'stand_pause_turn': {
      // Stopping on village path, deep sigh, quiet anticipation looking ahead
      const settle = applyEasing(Math.min(1, progress * 1.5), 'easeOutCubic');
      const sigh = Math.sin(localTime * 1.7);
      return {
        hipOffsetY: sigh * 1.8,
        torsoLean: lerp(3.5, 0.8, settle),
        headTilt: lerp(3, -2.5, settle) + sigh * 1.3,
        headTurn: lerp(0.2, 0.04, settle),
        headNodOffsetY: sigh * 1.2,
        shoulderShrug: sigh * 1.0,
        hairSway: 0,
        coatSway: 0,
        handFrontLocal: { x: lerp(8, -10, settle), y: 114 + sigh * 1.2 },
        handBackLocal: { x: 10, y: 114 + sigh * 1.2 },
        footFrontLocal: { x: 28, y: 0 },
        footBackLocal: { x: -28, y: 0 },
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    case 'shoulder_drape_laugh': {
      // Comrade leaning slightly right, laughing merrily with right arm draped onto Soldier's shoulder (hq2.jpg!)
      const laughBounce = Math.abs(Math.sin(localTime * 6.2)) * -3.8;
      return {
        hipOffsetY: laughBounce,
        torsoLean: 2.8 + Math.sin(localTime * 3.1) * 1.2,
        headTilt: -4 + Math.sin(localTime * 5.2) * 2.8,
        headTurn: 0.12,
        headNodOffsetY: laughBounce * 0.45,
        shoulderShrug: laughBounce * 0.4,
        hairSway: 0,
        coatSway: 0,
        // Right arm reaches cleanly across onto companion's shoulder top!
        handFrontLocal: { x: 96, y: 14 + laughBounce * 0.3 },
        // Left arm hangs comfortably at side
        handBackLocal: { x: 10, y: 112 },
        footFrontLocal: { x: 30, y: 0 },
        footBackLocal: { x: -30, y: 0 },
        handFrontPose: 'open',
        handBackPose: 'relaxed',
      };
    }

    case 'head_lean_reunion': {
      // Mother standing right of Son, tenderly leaning her head left onto Son's cheek/shoulder (ref_max.jpg!)
      const leanEase = applyEasing(Math.min(1, progress * 1.6), 'easeInOutCubic');
      return {
        hipOffsetY: breath * 1.2,
        torsoLean: lerp(0, 6.5, leanEase) + slowWave * 0.6,
        headTilt: lerp(-2, 16, leanEase) + slowWave * 1.2,
        headTurn: lerp(0, -0.05, leanEase),
        headNodOffsetY: lerp(0, 5, leanEase) + breath * 0.6,
        shoulderShrug: 0,
        hairSway: 0,
        coatSway: 0,
        handFrontLocal: { x: -16, y: 108 + breath * 1.2 },
        handBackLocal: { x: 10, y: 108 + breath * 1.2 },
        footFrontLocal: { x: 28, y: 0 },
        footBackLocal: { x: -28, y: 0 },
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    case 'stand_reunion_son': {
      // Son standing warmly beside Mother, tilting head gently toward her in tender quiet relief (ref_max.jpg!)
      const ease = applyEasing(Math.min(1, progress * 1.5), 'easeInOutSine');
      return {
        hipOffsetY: breath * 1.2,
        torsoLean: lerp(0, 1.5, ease) + slowWave * 0.5,
        headTilt: lerp(0, 4.5, ease) + slowWave * 1.0,
        headTurn: 0.04,
        headNodOffsetY: breath * 0.6,
        shoulderShrug: 0,
        hairSway: 0,
        coatSway: 0,
        handFrontLocal: { x: -18, y: 112 + breath * 1.2 },
        handBackLocal: { x: 12, y: 112 + breath * 1.2 },
        footFrontLocal: { x: 30, y: 0 },
        footBackLocal: { x: -30, y: 0 },
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    case 'bicycle_ride': {
      // Rhythmic circular pedaling legs + forward lean gripping vintage handlebars squarely from saddle
      const crank = localTime * 7.2;
      const sinC = Math.sin(crank);
      const cosC = Math.cos(crank);
      const bump = Math.sin(localTime * 11.5) * 1.6;
      return {
        hipOffsetY: 26 + bump,
        torsoLean: 18 + Math.sin(crank) * 1.3,
        headTilt: -6 + Math.cos(crank) * 1.1,
        headTurn: 0.06,
        headNodOffsetY: bump * 0.35,
        shoulderShrug: 1,
        hairSway: -6,
        coatSway: -7,
        handFrontLocal: { x: 56, y: 98 + bump * 0.5 },
        handBackLocal: { x: 46, y: 95 + bump * 0.5 },
        footFrontLocal: { x: 44 + cosC * 24, y: -42 + sinC * 20 },
        footBackLocal: { x: 44 - cosC * 24, y: -42 - sinC * 20 },
        handFrontPose: 'cup_grip',
        handBackPose: 'cup_grip',
      };
    }

    case 'reach_offer': {
      // Extending front arm warmly to place money, pass bread, or hand over an envelope
      const reach = applyEasing(Math.min(1, progress * 1.8), 'easeOutCubic');
      return {
        hipOffsetY: breath * 1.2,
        torsoLean: lerp(1.5, 6.5, reach) + slowWave * 0.5,
        headTilt: lerp(0, 3.5, reach) + slowWave * 1.0,
        headTurn: 0.12,
        headNodOffsetY: breath * 0.5,
        shoulderShrug: 0,
        hairSway: 0,
        coatSway: 0,
        handFrontLocal: { x: lerp(16, 78, reach), y: lerp(108, 66, reach) + breath * 1.4 },
        handBackLocal: { x: -12, y: 112 + breath * 1.2 },
        footFrontLocal: { x: 32, y: 0 },
        footBackLocal: { x: -28, y: 0 },
        handFrontPose: 'open',
        handBackPose: 'relaxed',
      };
    }

    case 'head_shake_refuse': {
      // Gentle, firm head shake declining free bread while offering cash
      const shakeEnv = Math.sin(Math.min(1, progress * 1.4) * Math.PI);
      const shake = Math.sin(localTime * 8.4) * shakeEnv;
      const extend = applyEasing(Math.min(1, progress * 1.6), 'easeOutCubic');
      return {
        hipOffsetY: breath * 1.1,
        torsoLean: lerp(0, 4.2, extend),
        headTilt: shake * 7.5,
        headTurn: shake * 0.55,
        headNodOffsetY: breath * 0.4,
        shoulderShrug: 0,
        hairSway: -shake * 2,
        coatSway: 0,
        handFrontLocal: { x: lerp(14, 72, extend), y: lerp(108, 72, extend) },
        handBackLocal: { x: -12, y: 112 },
        footFrontLocal: { x: 30, y: 0 },
        footBackLocal: { x: -30, y: 0 },
        handFrontPose: 'open',
        handBackPose: 'relaxed',
      };
    }

    case 'child_run_joy': {
      // Energetic bouncy run cycle for children rushing out for bread / letter
      const stride = localTime * 9.2;
      const sinS = Math.sin(stride);
      const cosS = Math.cos(stride);
      const bob = Math.abs(cosS) * -14;
      return {
        hipOffsetY: bob,
        torsoLean: 8 + sinS * 2.4,
        headTilt: -3 + sinS * 3.0,
        headTurn: 0.08,
        headNodOffsetY: bob * 0.3,
        shoulderShrug: 1.5,
        hairSway: -5,
        coatSway: -4,
        handFrontLocal: { x: 26 + sinS * 38, y: 74 - Math.max(0, sinS) * 28 },
        handBackLocal: { x: -18 - sinS * 34, y: 82 - Math.max(0, -sinS) * 22 },
        footFrontLocal: { x: sinS * 58, y: -Math.max(0, cosS) * 32 },
        footBackLocal: { x: -sinS * 58, y: -Math.max(0, -cosS) * 32 },
        handFrontPose: 'open',
        handBackPose: 'open',
      };
    }

    case 'hospital_rest': {
      // Weak, quiet propped resting posture tucked into hospital pillow & blanket gazing out window
      const slowBreath = Math.sin(localTime * 1.25);
      return {
        hipOffsetY: 16 + slowBreath * 1.6,
        torsoLean: -20,
        headTilt: -6 + slowBreath * 1.2,
        headTurn: 0.34,
        headNodOffsetY: slowBreath * 1.0,
        shoulderShrug: -2,
        hairSway: 0,
        coatSway: 0,
        handFrontLocal: { x: 58, y: 98 + slowBreath * 1.2 },
        handBackLocal: { x: 26, y: 106 + slowBreath * 1.2 },
        footFrontLocal: { x: 30, y: 0 },
        footBackLocal: { x: -30, y: 0 },
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    /* ---------- Editorial Café Clips (Preserved 100% intact) ---------- */
    case 'slumped_sit': {
      const sigh = Math.sin(localTime * 1.45);
      return {
        hipOffsetY: 6 + sigh * 2.5,
        torsoLean: 19 + sigh * 2.2,
        headTilt: 12 + sigh * 2.5,
        headTurn: 0.06,
        headNodOffsetY: 6 + sigh * 2.0,
        shoulderShrug: 5 + sigh * 2.0,
        hairSway: sigh * 1.8,
        coatSway: -2,
        handFrontLocal: { x: 126, y: 54 + sigh * 1.5 },
        handBackLocal: { x: 92, y: 56 + sigh * 1.5 },
        ...defaultFeet,
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    case 'seated_attentive': {
      const lift = applyEasing(progress, 'easeOutCubic');
      return {
        hipOffsetY: lerp(4, -2, lift) + breath * 1.8,
        torsoLean: lerp(14, 7, lift),
        headTilt: lerp(6, -3, lift) + slowWave * 1.5,
        headTurn: 0.08,
        headNodOffsetY: lerp(4, 0, lift),
        shoulderShrug: breath * 1.5,
        hairSway: slowWave * 2,
        coatSway: 0,
        handFrontLocal: { x: 132, y: 66 + breath * 1.2 },
        handBackLocal: { x: 96, y: 70 + breath * 1.2 },
        ...defaultFeet,
        handFrontPose: 'open',
        handBackPose: 'relaxed',
      };
    }

    case 'walk_in': {
      const stride = localTime * 5.6;
      const sinS = Math.sin(stride);
      const cosS = Math.cos(stride);
      const bounce = Math.abs(cosS) * -8;
      const damp = 1 - smoothstep(0.84, 1.0, progress);
      return {
        hipOffsetY: bounce * damp,
        torsoLean: 6 * damp + 2,
        headTilt: -2 + sinS * 1.4 * damp,
        headTurn: 0.05,
        headNodOffsetY: bounce * 0.35 * damp,
        shoulderShrug: 0,
        hairSway: -9 * damp + sinS * 3.5 * damp,
        coatSway: -12 * damp + sinS * 4.5 * damp,
        handFrontLocal: { x: 20 - sinS * 48 * damp, y: 174 - Math.max(0, -sinS) * 16 * damp },
        handBackLocal: { x: -10 + sinS * 48 * damp, y: 176 - Math.max(0, sinS) * 16 * damp },
        footFrontLocal: { x: 20 + sinS * 58 * damp, y: -Math.max(0, cosS) * 24 * damp },
        footBackLocal: { x: -20 - sinS * 58 * damp, y: -Math.max(0, -cosS) * 24 * damp },
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    case 'carry_walk': {
      const stride = localTime * 5.2;
      const sinS = Math.sin(stride);
      const cosS = Math.cos(stride);
      const damp = 1 - smoothstep(0.8, 1.0, progress);
      const bounce = Math.abs(cosS) * -7 * damp;
      return {
        hipOffsetY: bounce,
        torsoLean: 5 * damp + 3,
        headTilt: -2 + sinS * 1.2 * damp,
        headTurn: 0.06,
        headNodOffsetY: bounce * 0.25,
        shoulderShrug: -2,
        hairSway: -8 * damp + sinS * 3.0 * damp,
        coatSway: -11 * damp + sinS * 4.0 * damp,
        handFrontLocal: { x: 118, y: 118 + bounce * 0.35 },
        handBackLocal: { x: -14 + sinS * 34 * damp, y: 176 - Math.max(0, sinS) * 14 * damp },
        footFrontLocal: { x: 24 + sinS * 54 * damp, y: -Math.max(0, cosS) * 24 * damp },
        footBackLocal: { x: -22 - sinS * 54 * damp, y: -Math.max(0, -cosS) * 24 * damp },
        handFrontPose: 'cup_grip',
        handBackPose: 'relaxed',
      };
    }

    case 'reach_place': {
      const ease = applyEasing(progress, 'easeInOutCubic');
      return {
        hipOffsetY: lerp(0, 4, ease) + breath * 1.2,
        torsoLean: lerp(4, 14, ease),
        headTilt: lerp(-2, 5, ease),
        headTurn: 0.05,
        headNodOffsetY: lerp(0, 3, ease),
        shoulderShrug: -2,
        hairSway: lerp(-4, 4, ease),
        coatSway: lerp(-4, 5, ease),
        handFrontLocal: { x: lerp(114, 150, ease), y: lerp(116, 174, ease) },
        handBackLocal: { x: -16, y: 184 },
        ...defaultFeet,
        handFrontPose: 'cup_grip',
        handBackPose: 'relaxed',
      };
    }

    case 'slide_push': {
      const ease = applyEasing(progress, 'easeOutCubic');
      return {
        hipOffsetY: 4 + breath * 1.2,
        torsoLean: lerp(14, 17, ease),
        headTilt: lerp(5, 1, ease),
        headTurn: 0.06,
        headNodOffsetY: 2,
        shoulderShrug: -2,
        hairSway: lerp(4, 6, ease),
        coatSway: 5,
        handFrontLocal: { x: lerp(150, 192, ease), y: lerp(174, 168, ease) },
        handBackLocal: { x: -12, y: 178 },
        ...defaultFeet,
        handFrontPose: 'push_flat',
        handBackPose: 'relaxed',
      };
    }

    case 'lean_counter': {
      const ease = applyEasing(Math.min(1, progress * 1.4), 'easeOutCubic');
      return {
        hipOffsetY: -2 + breath * 1.4,
        torsoLean: lerp(15, 11, ease) + slowWave * 1.2,
        headTilt: lerp(1, -6, ease) + slowWave * 2.0,
        headTurn: 0.05,
        headNodOffsetY: 2 + breath * 1.1,
        shoulderShrug: -2 + breath * 1.4,
        hairSway: 4 + slowWave * 2.2,
        coatSway: 3 + slowWave * 1.6,
        handFrontLocal: { x: lerp(176, 122, ease), y: lerp(168, 174, ease) },
        handBackLocal: { x: 42, y: 174 },
        footFrontLocal: { x: 24, y: 0 },
        footBackLocal: { x: -20, y: 0 },
        handFrontPose: 'open',
        handBackPose: 'relaxed',
      };
    }

    case 'nod_warm': {
      const nod = Math.sin(progress * Math.PI * 2.0) * 7.5;
      return {
        hipOffsetY: -2 + breath * 1.3,
        torsoLean: 6 + slowWave * 1.0,
        headTilt: -4 + nod,
        headTurn: 0.05,
        headNodOffsetY: Math.max(0, nod) * 0.45,
        shoulderShrug: -2,
        hairSway: 3 - nod * 0.35,
        coatSway: 2,
        handFrontLocal: { x: 52, y: 136 },
        handBackLocal: { x: 38, y: 142 },
        footFrontLocal: { x: 24, y: 0 },
        footBackLocal: { x: -20, y: 0 },
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
    }

    case 'reach_pickup_hold': {
      const reachEase = smoothstep(0.0, 0.32, progress);
      const liftPhase = smoothstep(0.38, 0.9, progress);
      const reachX = lerp(130, 152, reachEase);
      const reachY = lerp(68, 62, reachEase);
      return {
        hipOffsetY: lerp(4, -3, liftPhase) + breath * 1.4,
        torsoLean: lerp(11, 2, liftPhase),
        headTilt: lerp(5, -3, liftPhase),
        headTurn: 0.06,
        headNodOffsetY: lerp(3, 0, liftPhase),
        shoulderShrug: lerp(2, -3, liftPhase),
        hairSway: lerp(2, -2, liftPhase),
        coatSway: 0,
        handFrontLocal: { x: lerp(reachX, 108, liftPhase), y: lerp(reachY, 22, liftPhase) },
        handBackLocal: { x: lerp(88, 86, liftPhase), y: lerp(72, 46, liftPhase) },
        ...defaultFeet,
        handFrontPose: 'cup_grip',
        handBackPose: 'open',
      };
    }

    case 'toast_cheers': {
      const raise = applyEasing(Math.min(1, progress * 1.5), 'easeOutBack');
      return {
        hipOffsetY: -3 + breath * 1.6,
        torsoLean: 1 + slowWave * 1.0,
        headTilt: -5 + slowWave * 1.8,
        headTurn: 0.06,
        headNodOffsetY: -2,
        shoulderShrug: -3,
        hairSway: slowWave * 2,
        coatSway: 0,
        handFrontLocal: {
          x: lerp(108, 134, clamp(raise, 0, 1.1)),
          y: lerp(22, -16, clamp(raise, 0, 1.1)),
        },
        handBackLocal: { x: 84, y: 66 },
        ...defaultFeet,
        handFrontPose: 'cup_grip',
        handBackPose: 'relaxed',
      };
    }

    case 'wave_subtle': {
      const waveOsc = Math.sin(localTime * 6.5) * 18;
      const laughBounce = Math.abs(Math.sin(localTime * 5.2)) * -3.0;
      return {
        hipOffsetY: 2 + laughBounce,
        torsoLean: 5 + slowWave * 1.4,
        headTilt: -7 + Math.sin(localTime * 3.8) * 2.5,
        headTurn: 0.04,
        headNodOffsetY: laughBounce * 0.5,
        shoulderShrug: -3 + laughBounce * 0.4,
        hairSway: 4 + Math.sin(localTime * 4) * 3,
        coatSway: 3,
        handFrontLocal: { x: 108 + waveOsc * 0.55, y: 10 + Math.abs(waveOsc) * 0.25 },
        handBackLocal: { x: 56, y: 170 },
        footFrontLocal: { x: 30, y: 0 },
        footBackLocal: { x: -24, y: -2 },
        handFrontPose: 'wave',
        handBackPose: 'relaxed',
      };
    }

    case 'idle_breathe':
    default:
      return {
        hipOffsetY: breath * 2.0,
        torsoLean: 2 + slowWave * 1.2,
        headTilt: slowWave * 1.8,
        headTurn: 0.04,
        headNodOffsetY: breath * 0.8,
        shoulderShrug: breath * 1.4,
        hairSway: slowWave * 2.2,
        coatSway: slowWave * 1.6,
        handFrontLocal:
          rigStyle === 'vinnobrain_bean' ? { x: -24, y: 118 + breath * 1.5 } : { x: 24, y: 174 + breath * 2 },
        handBackLocal:
          rigStyle === 'vinnobrain_bean' ? { x: 24, y: 118 + breath * 1.5 } : { x: -16, y: 178 + breath * 2 },
        ...defaultFeet,
        handFrontPose: 'relaxed',
        handBackPose: 'relaxed',
      };
  }
}

function blendClipSample(a: ClipSample, b: ClipSample, t: number): ClipSample {
  return {
    hipOffsetY: lerp(a.hipOffsetY, b.hipOffsetY, t),
    torsoLean: lerp(a.torsoLean, b.torsoLean, t),
    headTilt: lerp(a.headTilt, b.headTilt, t),
    headTurn: lerp(a.headTurn, b.headTurn, t),
    headNodOffsetY: lerp(a.headNodOffsetY, b.headNodOffsetY, t),
    shoulderShrug: lerp(a.shoulderShrug, b.shoulderShrug, t),
    hairSway: lerp(a.hairSway, b.hairSway, t),
    coatSway: lerp(a.coatSway, b.coatSway, t),
    handFrontLocal: lerpVec2(a.handFrontLocal, b.handFrontLocal, t),
    handBackLocal: lerpVec2(a.handBackLocal, b.handBackLocal, t),
    footFrontLocal: lerpVec2(a.footFrontLocal, b.footFrontLocal, t),
    footBackLocal: lerpVec2(a.footBackLocal, b.footBackLocal, t),
    handFrontPose: t > 0.4 ? b.handFrontPose : a.handFrontPose,
    handBackPose: t > 0.4 ? b.handBackPose : a.handBackPose,
  };
}

export interface EvaluatedMotionMeta {
  root: Vec2;
  facing: 1 | -1;
  viewMode: CharacterViewMode;
  activeSkin: SkinId;
  helmet: boolean;
  backpack: boolean;
  scars: boolean;
  hidden: boolean;
  sample: ClipSample;
  activeClip: MotionClipId;
}

export function evaluateCharacterMotion(character: CharacterInstance, timeSec: number): EvaluatedMotionMeta {
  const segs = [...character.motions].sort((a, b) => a.start - b.start);
  const rigStyle: RigStyleId = character.rigStyle ?? 'editorial_stylized';

  let root: Vec2 = { ...character.basePos };
  let facing: 1 | -1 = character.initialFacing;
  let viewMode: CharacterViewMode = character.initialViewMode ?? (rigStyle === 'vinnobrain_bean' ? 'front' : 'three_quarter');
  let activeSkin: SkinId = character.skin;
  let helmet = Boolean(character.helmet);
  let backpack = Boolean(character.backpack);
  let scars = Boolean(character.scars);
  let hidden = false;

  if (segs.length === 0) {
    return {
      root,
      facing,
      viewMode,
      activeSkin,
      helmet,
      backpack,
      scars,
      hidden,
      sample: evaluateMotionClip('idle_breathe', timeSec, 0.5, !!character.seated, rigStyle),
      activeClip: 'idle_breathe',
    };
  }

  let activeIndex = 0;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (timeSec >= s.end) {
      if (s.toPos) root = { ...s.toPos };
      if (s.facing) facing = s.facing;
      if (s.viewMode) viewMode = s.viewMode;
      if (s.skinOverride) activeSkin = s.skinOverride;
      if (typeof s.helmet === 'boolean') helmet = s.helmet;
      if (typeof s.backpack === 'boolean') backpack = s.backpack;
      if (typeof s.scars === 'boolean') scars = s.scars;
      if (typeof s.hidden === 'boolean') hidden = s.hidden;
      activeIndex = i;
    } else if (timeSec >= s.start) {
      activeIndex = i;
      if (s.facing) facing = s.facing;
      if (s.viewMode) viewMode = s.viewMode;
      if (s.skinOverride) activeSkin = s.skinOverride;
      if (typeof s.helmet === 'boolean') helmet = s.helmet;
      if (typeof s.backpack === 'boolean') backpack = s.backpack;
      if (typeof s.scars === 'boolean') scars = s.scars;
      hidden = Boolean(s.hidden);

      if (s.fromPos && s.toPos) {
        const p = clamp((timeSec - s.start) / Math.max(0.001, s.end - s.start), 0, 1);
        const eased = applyEasing(p, 'easeInOutSine');
        root = lerpVec2(s.fromPos, s.toPos, eased);
      } else if (s.toPos) {
        root = { ...s.toPos };
      } else if (s.fromPos) {
        root = { ...s.fromPos };
      }
      break;
    }
  }

  const active: MotionSegment = segs[activeIndex];
  const speed = active.speed ?? 1;
  const segDur = Math.max(0.001, active.end - active.start);
  const segLocalT = clamp(timeSec - active.start, 0, segDur) * speed;
  const segProgress = clamp((timeSec - active.start) / segDur, 0, 1);

  let sample = evaluateMotionClip(active.clip, segLocalT, segProgress, !!character.seated, rigStyle);

  const blendIn = active.blendIn ?? 0.3;
  if (
    activeIndex > 0 &&
    blendIn > 0 &&
    !active.hidden &&
    !segs[activeIndex - 1].hidden &&
    timeSec >= active.start &&
    timeSec < active.start + blendIn
  ) {
    const prev = segs[activeIndex - 1];
    const prevDur = Math.max(0.001, prev.end - prev.start);
    const prevSample = evaluateMotionClip(prev.clip, prevDur * (prev.speed ?? 1), 1.0, !!character.seated, rigStyle);
    const blendT = smoothstep(active.start, active.start + blendIn, timeSec);
    sample = blendClipSample(prevSample, sample, blendT);
  }

  return {
    root,
    facing,
    viewMode,
    activeSkin,
    helmet,
    backpack,
    scars,
    hidden,
    sample,
    activeClip: active.clip,
  };
}

export function buildCharacterRigPose(
  character: CharacterInstance,
  meta: EvaluatedMotionMeta,
  emotion: ResolvedEmotionState,
  headTiltOffset: number,
  ikOverrides?: {
    handFrontWorld?: Vec2;
    handFrontPose?: HandPose;
    handBackWorld?: Vec2;
    handBackPose?: HandPose;
  }
): CharacterRigPose {
  const rigStyle: RigStyleId = character.rigStyle ?? 'editorial_stylized';
  const dims = rigStyle === 'vinnobrain_bean' ? BEAN_RIG_DIMS : STANDARD_RIG_DIMS;
  const { root, facing, sample, activeClip, viewMode } = meta;
  const s = character.scale ?? 1.0;
  const seated = !!character.seated;

  const torsoLen = dims.torsoLen * s;
  const neckLen = dims.neckLen * s;
  const headOffsetY = dims.headOffsetY * s;
  const upperArm = dims.upperArm * s;
  const foreArm = dims.foreArm * s;
  const thigh = dims.thigh * s;
  const shin = dims.shin * s;

  const basePelvisHeight =
    rigStyle === 'vinnobrain_bean'
      ? (seated ? 185 : 208) * s
      : (seated ? 290 : 362) * s;

  const pelvis: Vec2 = {
    x: root.x,
    y: root.y - basePelvisHeight + sample.hipOffsetY * s,
  };

  const torsoLeanDeg = sample.torsoLean + emotion.postureSlump * 4.5;
  const signedTorsoAngle = torsoLeanDeg * facing;

  const torsoVec = rotateVec2({ x: 0, y: -torsoLen }, signedTorsoAngle);
  const chest: Vec2 = {
    x: pelvis.x + torsoVec.x,
    y: pelvis.y + torsoVec.y,
  };

  const neckVec = rotateVec2({ x: 0, y: -neckLen }, signedTorsoAngle * 0.75);
  const neck: Vec2 = {
    x: chest.x + neckVec.x,
    y: chest.y + neckVec.y + sample.shoulderShrug * 0.35 * s,
  };

  const totalHeadTilt = (sample.headTilt + headTiltOffset + emotion.postureSlump * 4.0) * facing;
  const headForwardShift = rigStyle === 'vinnobrain_bean' ? 0 : facing * 6 * s;
  const headVec = rotateVec2({ x: headForwardShift, y: -headOffsetY }, totalHeadTilt * 0.45);
  const headCenter: Vec2 = {
    x: neck.x + headVec.x,
    y: neck.y + headVec.y + sample.headNodOffsetY * s,
  };

  // Shoulders & Hips adapt cleanly for Front Bean View vs Side/3/4 View
  const isFrontBean = rigStyle === 'vinnobrain_bean' && viewMode !== 'side_profile';
  const shoulderY = chest.y + (rigStyle === 'vinnobrain_bean' ? 28 : 18) * s + sample.shoulderShrug * s;

  const shoulderFront: Vec2 = isFrontBean
    ? { x: chest.x + facing * 68 * s, y: shoulderY }
    : rigStyle === 'vinnobrain_bean'
      ? { x: chest.x + facing * 4 * s, y: shoulderY }
      : { x: chest.x - facing * 14 * s, y: shoulderY };

  const shoulderBack: Vec2 = isFrontBean
    ? { x: chest.x - facing * 68 * s, y: shoulderY }
    : { x: chest.x + facing * 24 * s, y: shoulderY - 3 * s };

  const handFrontTarget: Vec2 = ikOverrides?.handFrontWorld ?? {
    x: shoulderFront.x + sample.handFrontLocal.x * facing * s,
    y: shoulderFront.y + sample.handFrontLocal.y * s,
  };
  const handBackTarget: Vec2 = ikOverrides?.handBackWorld ?? {
    x: shoulderBack.x + sample.handBackLocal.x * facing * s,
    y: shoulderBack.y + sample.handBackLocal.y * s,
  };

  // In front bean view, arms bow gracefully outward away from bean torso sides!
  const frontElbowBend: 1 | -1 = isFrontBean ? (facing === 1 ? -1 : 1) : facing === 1 ? 1 : -1;
  const backElbowBend: 1 | -1 = isFrontBean ? (facing === 1 ? 1 : -1) : facing === 1 ? 1 : -1;

  const frontArmIK = solveTwoBoneIK(shoulderFront, handFrontTarget, upperArm, foreArm, frontElbowBend);
  const backArmIK = solveTwoBoneIK(shoulderBack, handBackTarget, upperArm, foreArm, backElbowBend);

  const hipFront: Vec2 = isFrontBean
    ? { x: pelvis.x + facing * 30 * s, y: pelvis.y + 18 * s }
    : rigStyle === 'vinnobrain_bean'
      ? { x: pelvis.x + facing * 6 * s, y: pelvis.y + 18 * s }
      : { x: pelvis.x - facing * 12 * s, y: pelvis.y + 10 * s };

  const hipBack: Vec2 = isFrontBean
    ? { x: pelvis.x - facing * 30 * s, y: pelvis.y + 18 * s }
    : rigStyle === 'vinnobrain_bean'
      ? { x: pelvis.x - facing * 6 * s, y: pelvis.y + 18 * s }
      : { x: pelvis.x + facing * 16 * s, y: pelvis.y + 8 * s };

  const footFrontTarget: Vec2 = {
    x: root.x + sample.footFrontLocal.x * facing * s,
    y: root.y + sample.footFrontLocal.y * s,
  };
  const footBackTarget: Vec2 = {
    x: root.x + sample.footBackLocal.x * facing * s,
    y: root.y + sample.footBackLocal.y * s,
  };

  const kneeBend: 1 | -1 = facing === 1 ? -1 : 1;
  const frontLegIK = solveTwoBoneIK(hipFront, footFrontTarget, thigh, shin, kneeBend);
  const backLegIK = solveTwoBoneIK(hipBack, footBackTarget, thigh, shin, kneeBend);

  return {
    id: character.id,
    name: character.name,
    rigStyle,
    viewMode,
    hidden: meta.hidden,
    activeSkin: meta.activeSkin,
    helmet: meta.helmet,
    backpack: meta.backpack,
    scars: meta.scars,
    root,
    facing,
    scale: s,
    zDepth: character.zDepth,
    seated,
    torsoLean: torsoLeanDeg,
    hipOffsetY: sample.hipOffsetY * s,
    shoulderShrug: sample.shoulderShrug * s,
    headTilt: totalHeadTilt,
    headTurn: sample.headTurn,
    headNodOffsetY: sample.headNodOffsetY * s,
    hairSway: sample.hairSway * s,
    coatSway: sample.coatSway * s,
    joints: {
      pelvis,
      chest,
      neck,
      headCenter,
      shoulderBack,
      elbowBack: backArmIK.joint,
      handBack: backArmIK.end,
      shoulderFront,
      elbowFront: frontArmIK.joint,
      handFront: frontArmIK.end,
      hipBack,
      kneeBack: backLegIK.joint,
      footBack: backLegIK.end,
      hipFront,
      kneeFront: frontLegIK.joint,
      footFront: frontLegIK.end,
    },
    handFrontPose: ikOverrides?.handFrontPose ?? sample.handFrontPose,
    handBackPose: ikOverrides?.handBackPose ?? sample.handBackPose,
    emotion,
    activeClip,
  };
}
