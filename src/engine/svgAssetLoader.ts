/**
 * Hybrid SVG Asset Loader
 * Parses external standalone .svg files, extracts viewBox & Pivot coordinates,
 * applies deterministic ID Namespacing to prevent gradient/clipPath collisions,
 * and mounts vector assets cleanly onto character IK sockets & 2.5D parallax layers.
 */

import { f } from './math';
import type { Vec2 } from './types';

export type AssetCategory = 'accessory' | 'outfit' | 'prop' | 'background' | 'custom';

export type SocketId =
  | 'head_crown'
  | 'head_center'
  | 'torso_center'
  | 'back_pack'
  | 'hand_front'
  | 'hand_back'
  | 'world_prop'
  | 'env_mid'
  | 'env_floor';

export interface ParsedSvgAsset {
  id: string;
  label: string;
  category: AssetCategory;
  socket: SocketId;
  viewBox: { x: number; y: number; width: number; height: number };
  pivot: Vec2;
  defaultScale: number;
  declaredIds: string[];
  innerContent: string;
  rawByteSize: number;
  isCustom?: boolean;
}

export interface SocketMountOptions {
  socketPos: Vec2;
  instanceKey: string;
  rotationDeg?: number;
  scaleX?: number;
  scaleY?: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
  pivotOverride?: Vec2;
}

/** Sanitize namespace token for valid XML/SVG id attributes */
function sanitizeToken(token: string): string {
  return token.replace(/[^a-zA-Z0-9_-]/g, '_');
}

/**
 * Parse raw external .svg markup into a normalized ParsedSvgAsset with extracted viewBox,
 * Pivot anchor, and cached list of internal IDs for fast deterministic namespacing.
 */
export function parseSvgAsset(
  id: string,
  rawSvg: string,
  meta: {
    label?: string;
    category?: AssetCategory;
    socket?: SocketId;
    pivotOverride?: Vec2;
    defaultScale?: number;
    isCustom?: boolean;
  } = {}
): ParsedSvgAsset {
  const cleaned = rawSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .trim();

  const openTagMatch = cleaned.match(/<svg\b([^>]*)>/i);
  const openAttrs = openTagMatch?.[1] ?? '';

  // 1. Parse viewBox or fallback width/height
  let vbX = 0;
  let vbY = 0;
  let vbW = 100;
  let vbH = 100;
  const vbMatch = openAttrs.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (vbMatch) {
    const nums = vbMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => !Number.isNaN(n));
    if (nums.length === 4) {
      [vbX, vbY, vbW, vbH] = nums;
    }
  } else {
    const wMatch = openAttrs.match(/\bwidth\s*=\s*["']([\d.]+)/i);
    const hMatch = openAttrs.match(/\bheight\s*=\s*["']([\d.]+)/i);
    if (wMatch) vbW = Number(wMatch[1]) || 100;
    if (hMatch) vbH = Number(hMatch[1]) || 100;
  }

  // 2. Parse Pivot coordinate (priority: explicit meta override > data-pivot="x,y" > #pivot element > center)
  let pivot: Vec2 = { x: vbX + vbW / 2, y: vbY + vbH / 2 };
  const dataPivotMatch = openAttrs.match(/data-pivot\s*=\s*["']([^"']+)["']/i);
  if (dataPivotMatch) {
    const parts = dataPivotMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
      pivot = { x: parts[0], y: parts[1] };
    }
  } else {
    // Check for an explicit <circle id="pivot" cx=".." cy=".."> or <g id="pivot" transform="translate(x,y)">
    const pivotCircle = cleaned.match(/<[^>]*\bid\s*=\s*["']pivot["'][^>]*>/i)?.[0];
    if (pivotCircle) {
      const cx = pivotCircle.match(/\bcx\s*=\s*["']([\d.-]+)["']/i);
      const cy = pivotCircle.match(/\bcy\s*=\s*["']([\d.-]+)["']/i);
      const tr = pivotCircle.match(/translate\(\s*([\d.-]+)[\s,]+([\d.-]+)\s*\)/i);
      if (cx && cy) {
        pivot = { x: Number(cx[1]), y: Number(cy[1]) };
      } else if (tr) {
        pivot = { x: Number(tr[1]), y: Number(tr[2]) };
      }
    }
  }
  if (meta.pivotOverride) {
    pivot = { ...meta.pivotOverride };
  }

  // 3. Extract inner SVG markup cleanly (strip outer <svg>...</svg>)
  let innerContent = cleaned;
  if (openTagMatch) {
    innerContent = cleaned.replace(/^[\s\S]*?<svg\b[^>]*>/i, '').replace(/<\/svg>\s*$/i, '').trim();
  }

  // Strip any accidental <feGaussianBlur> filters so Resvg headless rasterizer never panics
  innerContent = innerContent.replace(/<feGaussianBlur\b[^>]*\/?>/gi, '');

  // 4. Collect all declared IDs inside this SVG for fast deterministic namespacing
  const idSet = new Set<string>();
  const idRegex = /\bid\s*=\s*["']([^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = idRegex.exec(innerContent)) !== null) {
    if (m[1]) idSet.add(m[1]);
  }

  return {
    id,
    label: meta.label ?? id,
    category: meta.category ?? 'custom',
    socket: meta.socket ?? 'world_prop',
    viewBox: { x: vbX, y: vbY, width: vbW, height: vbH },
    pivot,
    defaultScale: meta.defaultScale ?? 1.0,
    declaredIds: Array.from(idSet),
    innerContent,
    rawByteSize: rawSvg.length,
    isCustom: meta.isCustom,
  };
}

/**
 * Deterministic ID Namespacing:
 * Rewrites every id="X", url(#X), href="#X", xlink:href="#X" inside an external SVG
 * so multiple mounted instances of the same asset never collide on gradients or clipPaths.
 */
export function namespaceSvgIds(asset: ParsedSvgAsset, instanceKey: string): string {
  if (asset.declaredIds.length === 0) return asset.innerContent;

  const prefix = `svg_${sanitizeToken(asset.id)}_${sanitizeToken(instanceKey)}_`;
  let out = asset.innerContent;

  for (const rawId of asset.declaredIds) {
    const escaped = rawId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nextId = `${prefix}${rawId}`;
    // Rewrite id="rawId"
    out = out.replace(new RegExp(`\\bid=(["'])${escaped}\\1`, 'g'), `id=$1${nextId}$1`);
    // Rewrite url(#rawId)
    out = out.replace(new RegExp(`url\\(\\s*#${escaped}\\s*\\)`, 'g'), `url(#${nextId})`);
    // Rewrite href="#rawId" and xlink:href="#rawId"
    out = out.replace(new RegExp(`((?:xlink:)?href=)(["'])#${escaped}\\2`, 'g'), `$1$2#${nextId}$2`);
  }

  return out;
}

/**
 * Mount a ParsedSvgAsset onto an exact world/character IK Pivot-Socket transform.
 */
export function mountSvgAsset(asset: ParsedSvgAsset, opts: SocketMountOptions): string {
  const pivot = opts.pivotOverride ?? asset.pivot;
  const tx = opts.socketPos.x + (opts.offsetX ?? 0);
  const ty = opts.socketPos.y + (opts.offsetY ?? 0);
  const rot = opts.rotationDeg ?? 0;
  const sx = (opts.scaleX ?? 1) * asset.defaultScale;
  const sy = (opts.scaleY ?? 1) * asset.defaultScale;

  const namespaced = namespaceSvgIds(asset, opts.instanceKey);
  const opAttr = opts.opacity !== undefined && opts.opacity < 0.999 ? ` opacity="${f(opts.opacity)}"` : '';

  const parts: string[] = [`translate(${f(tx)}, ${f(ty)})`];
  if (Math.abs(rot) > 0.01) parts.push(`rotate(${f(rot)})`);
  if (Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001) {
    parts.push(`scale(${f(sx)}, ${f(sy)})`);
  }
  parts.push(`translate(${f(-pivot.x)}, ${f(-pivot.y)})`);

  return `<g data-svg-asset="${asset.id}" transform="${parts.join(' ')}"${opAttr}>${namespaced}</g>`;
}
