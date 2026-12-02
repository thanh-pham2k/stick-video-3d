/**
 * Node.js Disk SVG Preloader
 * Reads all standalone .svg files from src/assets/svg/ and registers them into
 * the shared AssetRegistry before headless rendering or Express API MP4 exports.
 * Keeps src/engine/ 100% browser-safe (zero node:fs imports inside src/engine/).
 */

import fs from 'node:fs';
import path from 'node:path';
import { BUILTIN_SVG_CATALOG, registerSvgAsset } from '../src/engine/assetRegistry';

let preloaded = false;

export function preloadNodeSvgAssets(svgRootDir = path.resolve('src/assets/svg')): number {
  if (preloaded) return BUILTIN_SVG_CATALOG.length;

  let loaded = 0;
  for (const meta of BUILTIN_SVG_CATALOG) {
    const absPath = path.join(svgRootDir, meta.relPath);
    if (fs.existsSync(absPath)) {
      const raw = fs.readFileSync(absPath, 'utf-8');
      registerSvgAsset(meta.id, raw, {
        label: meta.label,
        category: meta.category,
        socket: meta.socket,
        defaultScale: meta.defaultScale,
      });
      loaded++;
    }
  }
  preloaded = true;
  return loaded;
}
