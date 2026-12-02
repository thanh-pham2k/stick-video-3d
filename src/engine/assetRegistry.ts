/**
 * Centralized Hybrid SVG Asset Registry
 * Auto-loads standalone .svg files from src/assets/svg/ via Vite import.meta.glob in the browser
 * and accepts disk-preloaded .svg files in Node.js CLI rendering, plus live user-uploaded SVGs.
 */

import {
  type AssetCategory,
  type ParsedSvgAsset,
  type SocketId,
  parseSvgAsset,
} from './svgAssetLoader';

export interface BuiltinAssetMeta {
  id: string;
  relPath: string; // relative to src/assets/svg/
  label: string;
  category: AssetCategory;
  socket: SocketId;
  defaultScale?: number;
}

export const BUILTIN_SVG_CATALOG: BuiltinAssetMeta[] = [
  {
    id: 'pith_helmet',
    relPath: 'accessories/pith-helmet.svg',
    label: 'Pith Helmet (Mũ Cối)',
    category: 'accessory',
    socket: 'head_crown',
    defaultScale: 1.0,
  },
  {
    id: 'soldier_backpack',
    relPath: 'accessories/soldier-backpack.svg',
    label: 'Soldier Rucksack (Ba Lô)',
    category: 'accessory',
    socket: 'back_pack',
    defaultScale: 1.0,
  },
  {
    id: 'mother_headscarf',
    relPath: 'accessories/mother-headscarf.svg',
    label: 'Mother Headscarf (Khăn Mỏ Quạ)',
    category: 'accessory',
    socket: 'head_center',
    defaultScale: 1.0,
  },
  {
    id: 'son_hair',
    relPath: 'accessories/son-hair.svg',
    label: 'Son Side-Part Hair',
    category: 'accessory',
    socket: 'head_center',
    defaultScale: 1.0,
  },
  {
    id: 'soldier_olive_torso',
    relPath: 'outfits/soldier-olive-torso.svg',
    label: 'Soldier Olive Tunic',
    category: 'outfit',
    socket: 'torso_center',
    defaultScale: 1.0,
  },
  {
    id: 'son_slate_torso',
    relPath: 'outfits/son-slate-torso.svg',
    label: 'Son Slate Button Shirt',
    category: 'outfit',
    socket: 'torso_center',
    defaultScale: 1.0,
  },
  {
    id: 'mother_baba_torso',
    relPath: 'outfits/mother-baba-torso.svg',
    label: 'Mother Brown Áo Bà Ba',
    category: 'outfit',
    socket: 'torso_center',
    defaultScale: 1.0,
  },
  {
    id: 'enamel_tea_cup',
    relPath: 'props/enamel-tea-cup.svg',
    label: 'Enamel Tea Cup (Ca Tráng Men)',
    category: 'prop',
    socket: 'hand_front',
    defaultScale: 0.92,
  },
  {
    id: 'folded_letter',
    relPath: 'props/folded-letter.svg',
    label: 'Folded Letter From Home',
    category: 'prop',
    socket: 'hand_front',
    defaultScale: 0.85,
  },
  {
    id: 'village_cottage_mid',
    relPath: 'backgrounds/village-cottage-mid.svg',
    label: 'Village Thatched Cottage',
    category: 'background',
    socket: 'env_mid',
    defaultScale: 1.0,
  },
  {
    id: 'old_house_window_mid',
    relPath: 'backgrounds/old-house-window-mid.svg',
    label: 'Old House Barred Window',
    category: 'background',
    socket: 'env_mid',
    defaultScale: 1.0,
  },
  {
    id: 'old_house_bench',
    relPath: 'backgrounds/old-house-bench.svg',
    label: 'Rustic Wooden Bench',
    category: 'background',
    socket: 'env_floor',
    defaultScale: 1.0,
  },
  // --- Bread Man Storytelling Pack (14 Reusable External SVG Assets) ---
  {
    id: 'worn_coat_torso',
    relPath: 'outfits/worn-coat-torso.svg',
    label: 'Worn Overcoat & Scarf',
    category: 'outfit',
    socket: 'torso_center',
    defaultScale: 1.0,
  },
  {
    id: 'baker_apron_torso',
    relPath: 'outfits/baker-apron-torso.svg',
    label: 'Baker Apron & Cream Shirt',
    category: 'outfit',
    socket: 'torso_center',
    defaultScale: 1.0,
  },
  {
    id: 'girl_dress_torso',
    relPath: 'outfits/girl-dress-torso.svg',
    label: 'Little Girl Cotton Dress',
    category: 'outfit',
    socket: 'torso_center',
    defaultScale: 1.0,
  },
  {
    id: 'ragged_boy_torso',
    relPath: 'outfits/ragged-boy-torso.svg',
    label: 'Patched Ragged Shirt',
    category: 'outfit',
    socket: 'torso_center',
    defaultScale: 1.0,
  },
  {
    id: 'hospital_gown_torso',
    relPath: 'outfits/hospital-gown-torso.svg',
    label: 'Hospital Patient Gown',
    category: 'outfit',
    socket: 'torso_center',
    defaultScale: 1.0,
  },
  {
    id: 'girl_pigtails',
    relPath: 'accessories/girl-pigtails.svg',
    label: 'Twin Pigtails & Red Ribbons',
    category: 'accessory',
    socket: 'head_center',
    defaultScale: 1.0,
  },
  {
    id: 'bread_bag',
    relPath: 'props/bread-bag.svg',
    label: 'Kraft Bag of Bánh Mì',
    category: 'prop',
    socket: 'hand_front',
    defaultScale: 0.92,
  },
  {
    id: 'bread_loaf',
    relPath: 'props/bread-loaf.svg',
    label: 'Warm Golden Bánh Mì Loaf',
    category: 'prop',
    socket: 'hand_front',
    defaultScale: 0.85,
  },
  {
    id: 'cash_bills',
    relPath: 'props/cash-bills.svg',
    label: 'Folded Cash Bills',
    category: 'prop',
    socket: 'hand_front',
    defaultScale: 0.8,
  },
  {
    id: 'unpaid_bills',
    relPath: 'props/unpaid-bills.svg',
    label: 'Overdue Unpaid Bills Stack',
    category: 'prop',
    socket: 'env_floor',
    defaultScale: 0.95,
  },
  {
    id: 'vintage_bicycle',
    relPath: 'props/vintage-bicycle.svg',
    label: 'Vintage Bread Bicycle',
    category: 'prop',
    socket: 'env_floor',
    defaultScale: 1.0,
  },
  {
    id: 'bakery_interior_mid',
    relPath: 'backgrounds/bakery-interior-mid.svg',
    label: 'Night Bakery Interior & 8:00 Clock',
    category: 'background',
    socket: 'env_mid',
    defaultScale: 1.0,
  },
  {
    id: 'tenement_facade_mid',
    relPath: 'backgrounds/tenement-facade-mid.svg',
    label: 'Old Tenement Courtyard Facade',
    category: 'background',
    socket: 'env_mid',
    defaultScale: 1.0,
  },
  {
    id: 'hospital_room_mid',
    relPath: 'backgrounds/hospital-room-mid.svg',
    label: 'Hospital Room & Twilight Window',
    category: 'background',
    socket: 'env_mid',
    defaultScale: 1.0,
  },
];

const registryMap = new Map<string, ParsedSvgAsset>();

/** Register or override any external SVG asset at runtime (used by Vite glob, Node CLI loader, and Studio Drag/Upload) */
export function registerSvgAsset(
  id: string,
  rawSvg: string,
  meta: {
    label?: string;
    category?: AssetCategory;
    socket?: SocketId;
    defaultScale?: number;
    pivotOverride?: { x: number; y: number };
    isCustom?: boolean;
  } = {}
): ParsedSvgAsset {
  const parsed = parseSvgAsset(id, rawSvg, meta);
  registryMap.set(id, parsed);
  return parsed;
}

/** Retrieve a parsed external SVG asset by ID */
export function getSvgAsset(id: string): ParsedSvgAsset | undefined {
  return registryMap.get(id);
}

/** List all registered external SVG assets (built-in + custom uploaded) */
export function listSvgAssets(category?: AssetCategory): ParsedSvgAsset[] {
  const all = Array.from(registryMap.values());
  return category ? all.filter((a) => a.category === category) : all;
}

/** Check how many external SVG assets are currently loaded */
export function getSvgRegistryStats(): { total: number; custom: number; totalBytes: number } {
  let custom = 0;
  let totalBytes = 0;
  for (const a of registryMap.values()) {
    if (a.isCustom) custom++;
    totalBytes += a.rawByteSize;
  }
  return { total: registryMap.size, custom, totalBytes };
}

/**
 * Browser auto-registration via Vite's import.meta.glob (?raw eager bundle).
 * Safely skipped in plain Node.js CLI where scripts/render-video.ts loads the exact same files from disk.
 */
function hydrateFromViteGlob(): void {
  const globFn = (import.meta as unknown as {
    glob?: (pattern: string, opts: Record<string, unknown>) => Record<string, string>;
  }).glob;

  if (typeof globFn !== 'function') return;

  const rawFiles = globFn('../assets/svg/**/*.svg', {
    query: '?raw',
    import: 'default',
    eager: true,
  });

  for (const meta of BUILTIN_SVG_CATALOG) {
    const expectedSuffix = `/assets/svg/${meta.relPath}`;
    const matchedKey = Object.keys(rawFiles).find((k) => k.endsWith(expectedSuffix));
    if (matchedKey && rawFiles[matchedKey]) {
      registerSvgAsset(meta.id, rawFiles[matchedKey], {
        label: meta.label,
        category: meta.category,
        socket: meta.socket,
        defaultScale: meta.defaultScale,
      });
    }
  }
}

hydrateFromViteGlob();
