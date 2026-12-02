/**
 * Deterministic Math, Easing, Seeded PRNG & 2-Bone Analytical IK Solver
 */

import type { EasingName, Vec2 } from './types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpVec2(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function applyEasing(t: number, easing: EasingName = 'easeInOutCubic'): number {
  const x = clamp(t, 0, 1);
  switch (easing) {
    case 'linear':
      return x;
    case 'easeInQuad':
      return x * x;
    case 'easeOutQuad':
      return 1 - (1 - x) * (1 - x);
    case 'easeInOutQuad':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'easeInCubic':
      return x * x * x;
    case 'easeOutCubic':
      return 1 - Math.pow(1 - x, 3);
    case 'easeInOutCubic':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'easeOutBack': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'easeInOutSine':
      return -(Math.cos(Math.PI * x) - 1) / 2;
    case 'spring': {
      // Damped spring settling smoothly to 1
      if (x === 0 || x === 1) return x;
      return 1 - Math.exp(-6.5 * x) * Math.cos(10.5 * x);
    }
    default:
      return x;
  }
}

/**
 * Deterministic seeded PRNG (Mulberry32) so rain, steam, dust motes,
 * and camera handheld noise are 100% identical across browser & MP4 renders.
 */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic smooth 1D value noise for organic handheld drift & wind */
export function smoothNoise1D(x: number, seed = 101): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const hash = (n: number) => {
    const h = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
    return (h - Math.floor(h)) * 2 - 1;
  };
  return lerp(hash(i), hash(i + 1), u);
}

export interface TwoBoneIKResult {
  joint: Vec2; // Elbow or knee
  end: Vec2;   // Clamped wrist or ankle
}

/**
 * 2-Bone Analytical Inverse Kinematics Solver
 * Computes natural elbow/knee bend with soft extension damping to prevent joint popping.
 *
 * @param root Shoulder or hip position
 * @param target Desired hand or foot position
 * @param len1 Upper limb length
 * @param len2 Lower limb length
 * @param bendDir +1 or -1 controlling hinge side (elbow bends down/back, knee bends forward)
 */
export function solveTwoBoneIK(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendDir: 1 | -1
): TwoBoneIKResult {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDist = Math.hypot(dx, dy);

  const minReach = Math.abs(len1 - len2) + 4;
  // Soft max reach slightly below len1+len2 so limbs retain natural anatomical bend
  const maxReach = (len1 + len2) * 0.992;
  const clampedDist = clamp(rawDist, minReach, maxReach);

  const baseAngle = Math.atan2(dy, dx);

  // Law of cosines for upper limb angle relative to root->target vector
  const cosAngle1 = clamp(
    (len1 * len1 + clampedDist * clampedDist - len2 * len2) / (2 * len1 * clampedDist),
    -1,
    1
  );
  const angle1 = baseAngle + bendDir * Math.acos(cosAngle1);

  const joint: Vec2 = {
    x: root.x + Math.cos(angle1) * len1,
    y: root.y + Math.sin(angle1) * len1,
  };

  const end: Vec2 = {
    x: root.x + Math.cos(baseAngle) * clampedDist,
    y: root.y + Math.sin(baseAngle) * clampedDist,
  };

  return { joint, end };
}

/** Rotate a local offset around origin by angleDeg */
export function rotateVec2(v: Vec2, angleDeg: number): Vec2 {
  const r = degToRad(angleDeg);
  const c = Math.cos(r);
  const s = Math.sin(r);
  return {
    x: v.x * c - v.y * s,
    y: v.x * s + v.y * c,
  };
}

/** Format numeric value compactly for clean SVG output */
export function f(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0';
}
