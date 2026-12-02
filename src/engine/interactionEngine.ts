/**
 * Interaction Engine
 * Solves physical hand-to-prop socket anchoring, surface sliding with friction easing,
 * and automatic IK hand overrides so characters cleanly pick up, carry, and slide objects.
 */

import { applyEasing, clamp, lerpVec2, smoothstep } from './math';
import type {
  CharacterRigPose,
  HandPose,
  PropInstance,
  PropTrackSegment,
  ResolvedPropState,
  Vec2,
} from './types';

export interface InteractionResolution {
  props: ResolvedPropState[];
  handIKOverrides: Record<
    string,
    {
      handFrontWorld?: Vec2;
      handFrontPose?: HandPose;
      handBackWorld?: Vec2;
      handBackPose?: HandPose;
    }
  >;
}

const DEFAULT_COUNTER_SURFACE_Y = 1092;

function findTrackAtTime(prop: PropInstance, timeSec: number): { seg: PropTrackSegment; progress: number } | null {
  const tracks = [...prop.tracks].sort((a, b) => a.start - b.start);
  if (tracks.length === 0) return null;

  let chosen = tracks[0];
  for (const t of tracks) {
    if (timeSec >= t.start) {
      chosen = t;
    }
  }
  const dur = Math.max(0.001, chosen.end - chosen.start);
  const progress = clamp((timeSec - chosen.start) / dur, 0, 1);
  return { seg: chosen, progress };
}

/**
 * Pass 1: Determine any hand IK overrides that characters need to reach props
 * BEFORE final IK solve (e.g., when sliding a mug across a counter or reaching to pick it up).
 */
export function computePreIKOverrides(
  props: PropInstance[],
  timeSec: number
): InteractionResolution['handIKOverrides'] {
  const overrides: InteractionResolution['handIKOverrides'] = {};

  for (const prop of props) {
    const found = findTrackAtTime(prop, timeSec);
    if (!found) continue;
    const { seg, progress } = found;

    if (seg.driveHandIK && seg.holderId && seg.fromPos && seg.toPos) {
      const eased = applyEasing(progress, seg.easing ?? 'easeInOutCubic');
      const propPos = lerpVec2(seg.fromPos, seg.toPos, eased);

      // Blend cleanly in and out at boundaries so arms don't snap abruptly
      const edgeFadeIn = smoothstep(0, 0.12, progress);
      const edgeFadeOut = 1 - smoothstep(0.88, 1.0, progress);
      const activeWeight = seg.mode === 'slide' ? Math.min(edgeFadeIn, edgeFadeOut) : 1;

      if (activeWeight > 0.01) {
        const handOffset = seg.handOffset ?? { x: 0, y: -12 };
        const target: Vec2 = {
          x: propPos.x + handOffset.x,
          y: propPos.y + handOffset.y,
        };
        overrides[seg.holderId] = {
          ...(overrides[seg.holderId] ?? {}),
          handFrontWorld: target,
          handFrontPose: seg.mode === 'slide' ? 'push_flat' : 'cup_grip',
        };
      }
    }
  }

  return overrides;
}

/**
 * Pass 2: Resolve final world-space prop transforms using solved character hand sockets
 * (ensuring 0px gap between a character's fingers and a carried/lifted mug).
 */
export function resolvePropsPostIK(
  props: PropInstance[],
  poses: Record<string, CharacterRigPose>,
  timeSec: number
): ResolvedPropState[] {
  const resolved: ResolvedPropState[] = [];

  for (const prop of props) {
    const found = findTrackAtTime(prop, timeSec);
    if (!found) continue;
    const { seg, progress } = found;
    if (seg.hidden) continue;

    const scale = prop.scale ?? 1.0;
    const steamIntensity =
      seg.steamIntensity ?? (prop.type === 'steaming_mug' || prop.type === 'enamel_tea_cup' ? 0.85 : 0);
    let pos: Vec2 = seg.fromPos ?? { x: 540, y: DEFAULT_COUNTER_SURFACE_Y };
    let onSurface = true;
    let rotation = seg.rotation ?? 0;

    if (seg.mode === 'held_right' || seg.mode === 'held_left') {
      const holder = seg.holderId ? poses[seg.holderId] : undefined;
      if (holder) {
        if (holder.hidden) continue;
        const socket = seg.mode === 'held_right' ? holder.joints.handFront : holder.joints.handBack;
        const offset = seg.handOffset ?? { x: holder.facing * 12, y: 2 };
        const socketTarget: Vec2 = {
          x: socket.x + offset.x,
          y: socket.y + offset.y,
        };

        // Optional smooth lift/pickup blend from surface position to hand socket
        if (seg.fromPos && progress < 0.35) {
          const pickupT = applyEasing(clamp(progress / 0.35, 0, 1), 'easeInOutCubic');
          pos = lerpVec2(seg.fromPos, socketTarget, pickupT);
          onSurface = pickupT < 0.15;
        } else {
          pos = socketTarget;
          onSurface = false;
        }
        // Subtle natural tilt with hand motion
        rotation = (seg.rotation ?? 0) + holder.torsoLean * holder.facing * 0.12;
      }
    } else if (seg.mode === 'slide' && seg.fromPos && seg.toPos) {
      const eased = applyEasing(progress, seg.easing ?? 'easeOutCubic');
      pos = lerpVec2(seg.fromPos, seg.toPos, eased);
      onSurface = true;
    } else if (seg.fromPos && seg.toPos) {
      const eased = applyEasing(progress, seg.easing ?? 'easeInOutCubic');
      pos = lerpVec2(seg.fromPos, seg.toPos, eased);
      onSurface = Math.abs(pos.y - DEFAULT_COUNTER_SURFACE_Y) < 14;
    }

    resolved.push({
      id: prop.id,
      type: prop.type,
      svgAssetId: prop.svgAssetId,
      pos,
      rotation,
      scale,
      zDepth: prop.zDepth,
      onSurface,
      surfaceY: DEFAULT_COUNTER_SURFACE_Y,
      holderId: seg.holderId,
      steamIntensity,
      hidden: seg.hidden,
    });
  }

  return resolved;
}
