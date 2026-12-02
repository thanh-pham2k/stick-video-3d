/**
 * Vin No Brain Bean-Stickman Character Factory
 * Faithful, reusable 2.5D vector rig matching the signature reference proportions:
 * - Large spherical ivory-white head with warm directional shading & bold dark ink outline (zero neck!)
 * - Rounded bean/capsule torso adapting cleanly between Front, 3/4, and Side-Profile views
 * - Sleek solid-black stick arms with round black ball hands & 2-bone IK black stick legs with L-shaped feet
 * - Interchangeable outfits (soldier olive tunic + backpack + pith helmet, slate button shirt, mother brown bà ba + headscarf)
 * - Minimalist high-readability 2D facial expressions (half-lidded stoic, warm ^ ^ crescents, bright laugh) + scars + speech bubbles
 */

import { getSvgAsset } from './assetRegistry';
import { clamp, f, radToDeg } from './math';
import { mountSvgAsset } from './svgAssetLoader';
import type {
  CharacterInstance,
  CharacterRigPose,
  CharacterSvgOverrides,
  HairStyleId,
  RenderMode,
  SkinId,
  SpeechBubbleSegment,
  Vec2,
} from './types';

export interface BeanSkinPalette {
  id: SkinId;
  label: string;
  roleTag: string;
  torsoPrimary: string;
  torsoShadow: string;
  collarType: 'v_button' | 'military_v' | 'baba_v';
  hasPocket?: boolean;
  buttonCount: number;
  headBase: string;
  headShadow: string;
  hairColor: string;
  hairHighlight: string;
  helmetBase?: string;
  helmetDark?: string;
  backpackBase?: string;
  backpackDark?: string;
}

export const BEAN_SKIN_REGISTRY: Record<string, BeanSkinPalette> = {
  soldier_olive: {
    id: 'soldier_olive',
    label: 'Soldier Olive',
    roleTag: 'Bộ Đội · Olive',
    torsoPrimary: '#6E744E',
    torsoShadow: '#494E32',
    collarType: 'military_v',
    hasPocket: true,
    buttonCount: 4,
    headBase: '#F7F3EA',
    headShadow: '#C7BDA9',
    hairColor: '#191718',
    hairHighlight: '#4C4540',
    helmetBase: '#788052',
    helmetDark: '#4D5333',
    backpackBase: '#787E4E',
    backpackDark: '#525735',
  },
  comrade_olive: {
    id: 'comrade_olive',
    label: 'Comrade Olive',
    roleTag: 'Đồng Chí · Olive',
    torsoPrimary: '#727655',
    torsoShadow: '#4D5137',
    collarType: 'military_v',
    hasPocket: true,
    buttonCount: 4,
    headBase: '#F6F1E6',
    headShadow: '#C6BBA6',
    hairColor: '#171618',
    hairHighlight: '#3E3A38',
    helmetBase: '#727A4E',
    helmetDark: '#4B5132',
    backpackBase: '#73794B',
    backpackDark: '#4F5433',
  },
  son_slate_shirt: {
    id: 'son_slate_shirt',
    label: 'Son Slate Shirt',
    roleTag: 'Áo Xanh Chàm',
    torsoPrimary: '#5A6D84',
    torsoShadow: '#3D4C60',
    collarType: 'v_button',
    hasPocket: false,
    buttonCount: 4,
    headBase: '#F7F3EA',
    headShadow: '#C8BEB0',
    hairColor: '#1B1817',
    hairHighlight: '#4E4640',
  },
  mother_brown_baba: {
    id: 'mother_brown_baba',
    label: 'Mother Brown Bà Ba',
    roleTag: 'Áo Nâu · Khăn Mỏ Quạ',
    torsoPrimary: '#72462E',
    torsoShadow: '#4C2C1B',
    collarType: 'baba_v',
    hasPocket: false,
    buttonCount: 4,
    headBase: '#F6F0E5',
    headShadow: '#C7BBA9',
    hairColor: '#251F1D',
    hairHighlight: '#5A4F4A',
  },
  worn_coat: {
    id: 'worn_coat',
    label: 'Worn Overcoat',
    roleTag: 'Áo Khoác Cũ',
    torsoPrimary: '#574F45',
    torsoShadow: '#3C362F',
    collarType: 'v_button',
    buttonCount: 3,
    headBase: '#F5EFE4',
    headShadow: '#C5B9A7',
    hairColor: '#23201E',
    hairHighlight: '#554E49',
  },
  baker_apron: {
    id: 'baker_apron',
    label: 'Baker Apron',
    roleTag: 'Chủ Tiệm Bánh',
    torsoPrimary: '#864E2E',
    torsoShadow: '#5C321A',
    collarType: 'v_button',
    buttonCount: 0,
    headBase: '#F7F2E8',
    headShadow: '#C9BFA9',
    hairColor: '#1E1A18',
    hairHighlight: '#524842',
  },
  girl_dress: {
    id: 'girl_dress',
    label: 'Little Girl Dress',
    roleTag: 'Cô Bé Xóm Nghèo',
    torsoPrimary: '#C27053',
    torsoShadow: '#944F38',
    collarType: 'v_button',
    buttonCount: 2,
    headBase: '#F8F3EA',
    headShadow: '#CBBFA9',
    hairColor: '#231D1C',
    hairHighlight: '#5A4E4A',
  },
  ragged_boy: {
    id: 'ragged_boy',
    label: 'Patched Ragged Shirt',
    roleTag: 'Đứa Trẻ Lang Thang',
    torsoPrimary: '#706B60',
    torsoShadow: '#4E4A41',
    collarType: 'v_button',
    buttonCount: 0,
    headBase: '#F4EDE0',
    headShadow: '#C2B5A0',
    hairColor: '#221E1C',
    hairHighlight: '#524943',
  },
  hospital_gown: {
    id: 'hospital_gown',
    label: 'Hospital Patient Gown',
    roleTag: 'Áo Bệnh Nhân',
    torsoPrimary: '#B9D2E0',
    torsoShadow: '#8FAEC0',
    collarType: 'v_button',
    buttonCount: 0,
    headBase: '#F2EEE6',
    headShadow: '#C2BCB1',
    hairColor: '#2A2726',
    hairHighlight: '#66605D',
  },
};

const INK = '#111116';

function getBeanPalette(skinId: SkinId): BeanSkinPalette {
  return BEAN_SKIN_REGISTRY[skinId] ?? BEAN_SKIN_REGISTRY.son_slate_shirt;
}

/** Crisp black stick leg with 2-bone IK knee bend and iconic flat L-shaped stickman foot */
function renderBeanLeg(
  hip: Vec2,
  knee: Vec2,
  foot: Vec2,
  footDir: 1 | -1,
  scale: number,
  isSideProfile: boolean
): string {
  const strokeW = 13.5 * scale;
  const footLen = (isSideProfile ? 24 : 21) * scale;

  return `
    <g>
      <path d="M ${f(hip.x)} ${f(hip.y)} L ${f(knee.x)} ${f(knee.y)} L ${f(foot.x)} ${f(foot.y)}"
            fill="none" stroke="${INK}" stroke-width="${f(strokeW)}" stroke-linecap="round" stroke-linejoin="round" />
      <line x1="${f(foot.x)}" y1="${f(foot.y)}" x2="${f(foot.x + footLen * footDir)}" y2="${f(foot.y)}"
            stroke="${INK}" stroke-width="${f(strokeW * 0.92)}" stroke-linecap="round" />
    </g>
  `;
}

/** Sleek organically curved solid-black stick arm ending in signature round black mitten ball hand */
function renderBeanArm(shoulder: Vec2, elbow: Vec2, hand: Vec2, scale: number): string {
  const strokeW = 12.2 * scale;
  const handR = 14.5 * scale;
  return `
    <g>
      <path d="M ${f(shoulder.x)} ${f(shoulder.y)} Q ${f(elbow.x)} ${f(elbow.y)}, ${f(hand.x)} ${f(hand.y)}"
            fill="none" stroke="${INK}" stroke-width="${f(strokeW)}" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${f(hand.x)}" cy="${f(hand.y)}" r="${f(handR)}" fill="${INK}" />
    </g>
  `;
}

/** Olive canvas military backpack strapped behind side-profile soldier */
function renderBackpack(
  charId: string,
  pelvis: Vec2,
  chest: Vec2,
  facing: 1 | -1,
  scale: number,
  pal: BeanSkinPalette,
  renderMode: RenderMode,
  svgOverrideId?: string,
  assetCounter?: { count: number }
): string {
  const midX = (pelvis.x + chest.x) / 2;
  const midY = (pelvis.y + chest.y) / 2;
  const angle = radToDeg(Math.atan2(chest.y - pelvis.y, chest.x - pelvis.x)) + 90;

  if (renderMode === 'hybrid_svg') {
    const ext = getSvgAsset(svgOverrideId ?? 'soldier_backpack');
    if (ext) {
      if (assetCounter) assetCounter.count++;
      return `
        <g transform="translate(${f(midX)}, ${f(midY)}) rotate(${f(angle)})">
          ${mountSvgAsset(ext, {
            socketPos: { x: -facing * 22 * scale, y: -4 * scale },
            instanceKey: `${charId}_pack`,
            scaleX: facing * scale,
            scaleY: scale,
          })}
        </g>
      `;
    }
  }

  const bw = 62 * scale;
  const bh = 104 * scale;
  const ox = -facing * 48 * scale;
  const sw = 5.5 * scale;

  return `
    <g transform="translate(${f(midX)}, ${f(midY)}) rotate(${f(angle)})">
      <rect x="${f(ox - bw / 2)}" y="${f(-bh * 0.48)}" width="${f(bw)}" height="${f(bh)}" rx="${f(16 * scale)}"
            fill="${pal.backpackBase ?? '#787E4E'}" stroke="${INK}" stroke-width="${f(sw)}" />
      <!-- Flap & shading -->
      <path d="M ${f(ox - bw / 2 + 4)} ${f(-bh * 0.16)} Q ${f(ox)} ${f(-bh * 0.04)}, ${f(ox + bw / 2 - 4)} ${f(-bh * 0.16)}"
            fill="none" stroke="${INK}" stroke-width="${f(sw * 0.72)}" stroke-linecap="round" />
      <rect x="${f(ox - bw / 2 + 3)}" y="${f(bh * 0.16)}" width="${f(bw - 6)}" height="${f(bh * 0.32)}" rx="${f(8 * scale)}"
            fill="${pal.backpackDark ?? '#525735'}" opacity="0.45" />
    </g>
  `;
}

function resolveDefaultOutfitAssetId(skin: SkinId): string | undefined {
  if (skin === 'soldier_olive' || skin === 'comrade_olive') return 'soldier_olive_torso';
  if (skin === 'son_slate_shirt') return 'son_slate_torso';
  if (skin === 'mother_brown_baba') return 'mother_baba_torso';
  if (skin === 'worn_coat') return 'worn_coat_torso';
  if (skin === 'baker_apron') return 'baker_apron_torso';
  if (skin === 'girl_dress') return 'girl_dress_torso';
  if (skin === 'ragged_boy') return 'ragged_boy_torso';
  if (skin === 'hospital_gown') return 'hospital_gown_torso';
  return undefined;
}

/** Bean / Rounded Capsule Torso matching exact proportions of Vin No Brain characters */
function renderBeanTorso(
  pose: CharacterRigPose,
  pal: BeanSkinPalette,
  charId: string,
  renderMode: RenderMode,
  svgOverrideId?: string,
  assetCounter?: { count: number }
): string {
  const { pelvis, chest } = pose.joints;
  const s = pose.scale;
  const dir = pose.facing;
  const isSide = pose.viewMode === 'side_profile';
  const angle = radToDeg(Math.atan2(chest.y - pelvis.y, chest.x - pelvis.x)) + 90;
  const torsoH = Math.hypot(chest.x - pelvis.x, chest.y - pelvis.y);

  if (renderMode === 'hybrid_svg') {
    const assetId = svgOverrideId ?? resolveDefaultOutfitAssetId(pal.id);
    const ext = assetId ? getSvgAsset(assetId) : undefined;
    if (ext) {
      if (assetCounter) assetCounter.count++;
      // External torso SVG spans y=22..212 with pivot=(90,206) => height above pivot ≈ 184
      const scaleX = (isSide ? 0.58 : 1.0) * s;
      const scaleY = (torsoH + 24 * s) / 184;
      return `
        <g transform="translate(${f(pelvis.x)}, ${f(pelvis.y)}) rotate(${f(angle)})">
          ${mountSvgAsset(ext, {
            socketPos: { x: 0, y: 16 * s },
            instanceKey: `${charId}_torso_${pal.id}`,
            scaleX,
            scaleY,
          })}
        </g>
      `;
    }
  }

  const sw = 6.5 * s;

  // Front/3/4 view = generous rounded bean (halfW ≈ 72); Side profile = slim rounded capsule (halfW ≈ 42)
  const halfW = (isSide ? 43 : 74) * s;
  const topY = -torsoH - 18 * s;
  const botY = 26 * s;
  const midH = (topY + botY) / 2;

  // Collar, buttons & pocket details
  const placketX = isSide ? dir * halfW * 0.56 : 0;
  let outfitDetails = '';

  if (pal.collarType === 'military_v') {
    outfitDetails += isSide
      ? `
        <path d="M ${f(placketX - 10 * s * dir)} ${f(topY + 26 * s)} L ${f(placketX + 6 * s * dir)} ${f(topY + 66 * s)}"
              fill="none" stroke="${INK}" stroke-width="${f(4.2 * s)}" stroke-linecap="round" />
        <line x1="${f(placketX)}" y1="${f(topY + 62 * s)}" x2="${f(placketX)}" y2="${f(botY - 14 * s)}"
              stroke="${INK}" stroke-width="${f(3.0 * s)}" opacity="0.65" />
      `
      : `
        <!-- Military open V collar -->
        <path d="M ${f(-22 * s)} ${f(topY + 12 * s)} L 0 ${f(topY + 66 * s)} L ${f(22 * s)} ${f(topY + 12 * s)}"
              fill="none" stroke="${INK}" stroke-width="${f(4.4 * s)}" stroke-linecap="round" stroke-linejoin="round" />
        <line x1="0" y1="${f(topY + 66 * s)}" x2="0" y2="${f(botY - 4 * s)}"
              stroke="${INK}" stroke-width="${f(3.0 * s)}" opacity="0.7" />
        ${
          pal.hasPocket
            ? `<rect x="${f(16 * s * dir - (dir < 0 ? 28 * s : 0))}" y="${f(topY + 74 * s)}" width="${f(28 * s)}" height="${f(24 * s)}" rx="${f(4 * s)}"
                     fill="none" stroke="${INK}" stroke-width="${f(3.4 * s)}" opacity="0.82" />`
            : ''
        }
      `;
  } else if (pal.collarType === 'baba_v') {
    outfitDetails += `
      <!-- Traditional Vietnamese Bà Ba V-neck & center button placket -->
      <path d="M ${f(-20 * s)} ${f(topY + 12 * s)} L 0 ${f(topY + 64 * s)} L ${f(20 * s)} ${f(topY + 12 * s)}"
            fill="none" stroke="${INK}" stroke-width="${f(4.2 * s)}" stroke-linecap="round" stroke-linejoin="round" />
      <line x1="0" y1="${f(topY + 64 * s)}" x2="0" y2="${f(botY - 4 * s)}"
            stroke="${INK}" stroke-width="${f(3.0 * s)}" opacity="0.68" />
    `;
  } else {
    // Classic slate button-up shirt (Son in ref_max.jpg)
    outfitDetails += `
      <path d="M ${f(-20 * s)} ${f(topY + 18 * s)} L 0 ${f(topY + 46 * s)} L ${f(20 * s)} ${f(topY + 18 * s)}"
            fill="none" stroke="${INK}" stroke-width="${f(4.2 * s)}" stroke-linecap="round" stroke-linejoin="round" />
    `;
  }

  // Vertical dot buttons
  const buttons: string[] = [];
  if (!isSide) {
    for (let i = 0; i < pal.buttonCount; i++) {
      const by = topY + (74 + i * 28) * s;
      if (by < botY - 12 * s) {
        buttons.push(`<circle cx="0" cy="${f(by)}" r="${f(4.2 * s)}" fill="${INK}" />`);
      }
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const by = topY + (78 + i * 28) * s;
      buttons.push(`<circle cx="${f(placketX)}" cy="${f(by)}" r="${f(3.4 * s)}" fill="${INK}" />`);
    }
  }

  const gradId = `beanTorsoGrad_${charId}`;

  return `
    <g transform="translate(${f(pelvis.x)}, ${f(pelvis.y)}) rotate(${f(angle)})">
      <defs>
        <radialGradient id="${gradId}" cx="36%" cy="32%" r="72%">
          <stop offset="0%" stop-color="${pal.torsoPrimary}" />
          <stop offset="72%" stop-color="${pal.torsoPrimary}" />
          <stop offset="100%" stop-color="${pal.torsoShadow}" />
        </radialGradient>
      </defs>

      <!-- Iconic rounded bean silhouette -->
      <path d="M ${f(-halfW * 0.92)} ${f(topY + 34 * s)}
               C ${f(-halfW * 0.96)} ${f(topY - 6 * s)}, ${f(halfW * 0.96)} ${f(topY - 6 * s)}, ${f(halfW * 0.92)} ${f(topY + 34 * s)}
               C ${f(halfW * 1.06)} ${f(midH + 18 * s)}, ${f(halfW * 0.98)} ${f(botY - 6 * s)}, ${f(halfW * 0.48)} ${f(botY)}
               Q 0 ${f(botY + 8 * s)}, ${f(-halfW * 0.48)} ${f(botY)}
               C ${f(-halfW * 0.98)} ${f(botY - 6 * s)}, ${f(-halfW * 1.06)} ${f(midH + 18 * s)}, ${f(-halfW * 0.92)} ${f(topY + 34 * s)} Z"
            fill="url(#${gradId})" stroke="${INK}" stroke-width="${f(sw)}" stroke-linejoin="round" />

      <!-- Soft shadow cast by large round head onto upper chest -->
      <ellipse cx="0" cy="${f(topY + 12 * s)}" rx="${f(halfW * 0.72)}" ry="${f(18 * s)}" fill="#0D0B0B" opacity="0.24" />

      ${outfitDetails}
      ${buttons.join('')}
    </g>
  `;
}

/** Traditional Vietnamese Pith Helmet (Mũ Cối) with red star badge (Hybrid SVG socket mount or procedural fallback) */
function renderPithHelmet(
  charId: string,
  headR: number,
  isSide: boolean,
  facing: 1 | -1,
  pal: BeanSkinPalette,
  renderMode: RenderMode,
  svgOverrideId?: string,
  assetCounter?: { count: number }
): string {
  if (renderMode === 'hybrid_svg') {
    const ext = getSvgAsset(svgOverrideId ?? 'pith_helmet');
    if (ext) {
      if (assetCounter) assetCounter.count++;
      return mountSvgAsset(ext, {
        socketPos: { x: isSide ? facing * 4 : 0, y: -headR * 0.38 },
        instanceKey: `${charId}_helmet`,
        scaleX: 0.96 * (isSide ? facing : 1),
        scaleY: 0.96,
      });
    }
  }

  const base = pal.helmetBase ?? '#788052';
  const dark = pal.helmetDark ?? '#4D5333';
  const badgeX = isSide ? facing * headR * 0.36 : 0;
  const brimW = headR * 1.38;

  return `
    <g transform="translate(0, ${f(-headR * 0.42)})">
      <!-- Helmet dome -->
      <path d="M ${f(-headR * 0.98)} 4
               C ${f(-headR * 0.96)} ${f(-headR * 0.76)}, ${f(headR * 0.96)} ${f(-headR * 0.76)}, ${f(headR * 0.98)} 4 Z"
            fill="${base}" stroke="${INK}" stroke-width="6.5" stroke-linejoin="round" />
      <!-- Dome top subtle highlight -->
      <path d="M ${f(-headR * 0.56)} ${f(-headR * 0.36)} Q 0 ${f(-headR * 0.58)}, ${f(headR * 0.56)} ${f(-headR * 0.36)}"
            fill="none" stroke="#A6AE7A" stroke-width="5" stroke-linecap="round" opacity="0.45" />
      <!-- Top ventilation button -->
      <circle cx="0" cy="${f(-headR * 0.54)}" r="7" fill="${dark}" stroke="${INK}" stroke-width="3.5" />
      <!-- Wide curved helmet brim -->
      <path d="M ${f(-brimW)} 6
               Q 0 ${f(-12)}, ${f(brimW)} 6
               Q 0 ${f(26)}, ${f(-brimW)} 6 Z"
            fill="${dark}" stroke="${INK}" stroke-width="6.2" stroke-linejoin="round" />
      <path d="M ${f(-brimW * 0.88)} 4 Q 0 ${f(-8)}, ${f(brimW * 0.88)} 4"
            fill="none" stroke="${base}" stroke-width="4" stroke-linecap="round" opacity="0.72" />
      <!-- Red circle emblem with golden/white 5-point star -->
      <g transform="translate(${f(badgeX)}, ${f(-headR * 0.22)})">
        <circle cx="0" cy="0" r="15.5" fill="#B8332A" stroke="${INK}" stroke-width="3.2" />
        <polygon points="0,-9 2.6,-2.8 9.2,-2.4 4,1.9 5.6,8.4 0,4.8 -5.6,8.4 -4,1.9 -9.2,-2.4 -2.6,-2.8"
                 fill="#F7E4A6" />
      </g>
    </g>
  `;
}

/** Hair & Headscarf caps sitting snugly over the circular white head */
function renderBeanHair(
  charId: string,
  hairStyle: HairStyleId,
  headR: number,
  pal: BeanSkinPalette,
  facing: 1 | -1,
  clipId: string,
  renderMode: RenderMode,
  svgOverrideId?: string,
  assetCounter?: { count: number }
): string {
  if (renderMode === 'hybrid_svg') {
    const defaultHairAsset =
      hairStyle === 'mother_headscarf'
        ? 'mother_headscarf'
        : hairStyle === 'combed_side_part'
        ? 'son_hair'
        : hairStyle === 'girl_pigtails'
        ? 'girl_pigtails'
        : undefined;
    const assetId = svgOverrideId ?? defaultHairAsset;
    const ext = assetId ? getSvgAsset(assetId) : undefined;
    if (ext) {
      if (assetCounter) assetCounter.count++;
      return mountSvgAsset(ext, {
        socketPos: { x: 0, y: 0 },
        instanceKey: `${charId}_hair_${hairStyle}`,
        scaleX: facing === -1 ? -1 : 1,
        scaleY: 1,
      });
    }
  }

  if (hairStyle === 'mother_headscarf') {
    // Traditional Vietnamese Mother's wrapped dark headscarf + cream inner band + bun (matching ref_max.jpg)
    return `
      <g>
        <!-- Top hair bun peeking behind scarf -->
        <ellipse cx="${f(-10 * facing)}" cy="${f(-headR * 0.96)}" rx="24" ry="15"
                 fill="#D6C9B4" stroke="${INK}" stroke-width="5.5" />
        <!-- Wrapped scarf over crown -->
        <g clip-path="url(#${clipId})">
          <!-- Cream inner headband visible on left forehead -->
          <path d="M ${f(-headR - 6)} ${f(-headR * 0.14)} Q 0 ${f(-headR * 0.34)}, ${f(headR + 6)} ${f(-headR * 0.18)}
                   L ${f(headR + 6)} ${f(-headR - 8)} L ${f(-headR - 6)} ${f(-headR - 8)} Z"
                fill="#DDD0BC" stroke="${INK}" stroke-width="5" />
          <!-- Dark brown-black striped headscarf wrap -->
          <path d="M ${f(-headR * 0.72)} ${f(-headR * 0.34)}
                   Q ${f(12)} ${f(-headR * 0.44)}, ${f(headR + 10)} ${f(-headR * 0.16)}
                   L ${f(headR + 10)} ${f(-headR - 10)} L ${f(-headR - 10)} ${f(-headR - 10)} Z"
                fill="${pal.hairColor}" stroke="${INK}" stroke-width="5.5" />
          <!-- Subtle woven cloth folds -->
          <path d="M ${f(-headR * 0.65)} ${f(-headR * 0.56)} Q 0 ${f(-headR * 0.68)}, ${f(headR * 0.85)} ${f(-headR * 0.46)}"
                fill="none" stroke="${pal.hairHighlight}" stroke-width="4" opacity="0.58" />
          <path d="M ${f(-headR * 0.5)} ${f(-headR * 0.74)} Q 0 ${f(-headR * 0.84)}, ${f(headR * 0.7)} ${f(-headR * 0.66)}"
                fill="none" stroke="${pal.hairHighlight}" stroke-width="3.6" opacity="0.52" />
        </g>
        <!-- Crisp outer scarf edge extending slightly beyond skull -->
        <path d="M ${f(-headR * 0.96)} ${f(-headR * 0.24)}
                 C ${f(-headR * 0.98)} ${f(-headR * 1.06)}, ${f(headR * 0.98)} ${f(-headR * 1.06)}, ${f(headR * 0.98)} ${f(-headR * 0.22)}"
              fill="none" stroke="${INK}" stroke-width="6.5" stroke-linecap="round" />
      </g>
    `;
  }

  if (hairStyle === 'spiky_bangs') {
    // Comrade's playful jagged dark bangs peeking clearly below pith helmet brim (matching hq2.jpg!)
    return `
      <g clip-path="url(#${clipId})">
        <path d="M ${f(-headR - 6)} ${f(-headR - 6)} L ${f(headR + 6)} ${f(-headR - 6)}
                 L ${f(headR + 6)} ${f(-headR * 0.14)}
                 L ${f(headR * 0.68)} ${f(-headR * 0.34)}
                 L ${f(headR * 0.44)} ${f(-headR * 0.10)}
                 L ${f(headR * 0.14)} ${f(-headR * 0.34)}
                 L ${f(-headR * 0.14)} ${f(-headR * 0.08)}
                 L ${f(-headR * 0.44)} ${f(-headR * 0.34)}
                 L ${f(-headR * 0.70)} ${f(-headR * 0.12)}
                 L ${f(-headR - 6)} ${f(-headR * 0.32)} Z"
              fill="${pal.hairColor}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round" />
      </g>
    `;
  }

  // Default: Combed side-part dark hair cap with thin lighter combed strands (matching Son in ref_max.jpg!)
  return `
    <g clip-path="url(#${clipId})">
      <path d="M ${f(-headR - 6)} ${f(-headR * 0.08)}
               Q ${f(-headR * 0.2)} ${f(-headR * 0.42)}, ${f(headR + 6)} ${f(-headR * 0.28)}
               L ${f(headR + 6)} ${f(-headR - 10)} L ${f(-headR - 10)} ${f(-headR - 10)} Z"
            fill="${pal.hairColor}" stroke="${INK}" stroke-width="4.5" />
      <!-- Signature curved combed hair-strand sheen -->
      <path d="M ${f(-headR * 0.76)} ${f(-headR * 0.34)} Q ${f(-headR * 0.1)} ${f(-headR * 0.62)}, ${f(headR * 0.72)} ${f(-headR * 0.48)}"
            fill="none" stroke="${pal.hairHighlight}" stroke-width="3.2" stroke-linecap="round" opacity="0.65" />
      <path d="M ${f(-headR * 0.64)} ${f(-headR * 0.56)} Q 0 ${f(-headR * 0.8)}, ${f(headR * 0.62)} ${f(-headR * 0.64)}"
            fill="none" stroke="${pal.hairHighlight}" stroke-width="2.8" stroke-linecap="round" opacity="0.55" />
      <path d="M ${f(-headR * 0.46)} ${f(-headR * 0.74)} Q 0 ${f(-headR * 0.92)}, ${f(headR * 0.46)} ${f(-headR * 0.8)}"
            fill="none" stroke="${pal.hairHighlight}" stroke-width="2.4" stroke-linecap="round" opacity="0.45" />
    </g>
  `;
}

/**
 * Minimalist Iconic Vin No Brain Face:
 * Clean bold black eyes (half-lidded calm stoic, ^ ^ warm crescent, wide open),
 * expressive short brows, expressive mouth, and optional stitched battle scars.
 */
function renderBeanHead(
  char: CharacterInstance,
  pose: CharacterRigPose,
  pal: BeanSkinPalette,
  renderMode: RenderMode,
  svgOverrides?: CharacterSvgOverrides,
  assetCounter?: { count: number }
): string {
  const { headCenter } = pose.joints;
  const s = pose.scale;
  const dir = pose.facing;
  const em = pose.emotion;
  const isSide = pose.viewMode === 'side_profile';
  const headR = 90; // Large iconic circular head!
  const gradId = `beanHeadGrad_${char.id}`;
  const clipId = `beanHeadClip_${char.id}`;

  // Face center shifts cleanly toward front edge in side-profile view (matching hq1.jpg!)
  const faceX = isSide ? dir * 32 : pose.headTurn * 18;
  const eyeGap = isSide ? 17 : 26;
  const leftEyeX = faceX - eyeGap;
  const rightEyeX = faceX + eyeGap;
  const eyeY = 2;

  const isHappyCrescent =
    em.primary === 'happy_crescent' ||
    em.primary === 'wide_laugh' ||
    em.primary === 'cheerful' ||
    em.eyelidBottom > 0.42;

  const isStoicHalfLid =
    em.primary === 'calm_stoic' ||
    em.primary === 'neutral' ||
    em.primary === 'determined' ||
    em.primary === 'warm_smile' ||
    em.primary === 'touched';

  const px = clamp(em.pupilOffset.x * 3.5, -3.5, 3.5);
  const py = clamp(em.pupilOffset.y * 2.5, -2.5, 2.5);

  const renderEye = (cx: number) => {
    if (em.blinkAmount > 0.72) {
      return `<line x1="${f(cx - 11)}" y1="${f(eyeY + 2)}" x2="${f(cx + 11)}" y2="${f(eyeY + 2)}" stroke="${INK}" stroke-width="5.2" stroke-linecap="round" />`;
    }
    if (isHappyCrescent) {
      // Iconic joyful ^ ^ curved eye arcs (Mother & Comrade in ref_max.jpg & hq2.jpg!)
      return `
        <path d="M ${f(cx - 12)} ${f(eyeY + 6)} Q ${f(cx)} ${f(eyeY - 12)}, ${f(cx + 12)} ${f(eyeY + 6)}"
              fill="none" stroke="${INK}" stroke-width="5.6" stroke-linecap="round" />
      `;
    }
    if (em.primary === 'surprised') {
      return `<circle cx="${f(cx + px)}" cy="${f(eyeY + py)}" r="8.5" fill="${INK}" />`;
    }
    if (isStoicHalfLid) {
      // Iconic calm half-lidded flat-top semicircle eye (Son / Soldier in ref_max.jpg & hq2.jpg!)
      return `
        <g transform="translate(${f(cx + px * 0.5)}, ${f(eyeY + py * 0.4)})">
          <path d="M -9 -2 L 9 -2 A 8.5 8.5 0 0 1 -9 -2 Z" fill="${INK}" />
          <line x1="-12.5" y1="-2" x2="12.5" y2="-2" stroke="${INK}" stroke-width="4.8" stroke-linecap="round" />
        </g>
      `;
    }
    // Exhausted / dejected soft heavy eyes
    return `
      <g transform="translate(${f(cx + px * 0.4)}, ${f(eyeY + 2)})">
        <path d="M -8 0 L 8 0 A 7.5 7.5 0 0 1 -8 0 Z" fill="${INK}" />
        <line x1="-11" y1="-1" x2="11" y2="1" stroke="${INK}" stroke-width="4.4" stroke-linecap="round" />
      </g>
    `;
  };

  // Expressive minimalist eyebrows
  const browY = eyeY - 22;
  const renderBrow = (cx: number, yOff: number, ang: number) => `
    <g transform="translate(${f(cx)}, ${f(browY + yOff)}) rotate(${f(ang)})">
      <path d="M -12 2 Q 0 -3.5, 12 2" fill="none" stroke="${INK}" stroke-width="5.2" stroke-linecap="round" />
    </g>
  `;

  // Expressive minimalist mouth + Procedural Lip-Sync Viseme Layer!
  const mouthX = faceX;
  const mouthY = 28;
  const viseme = em.viseme ?? 'rest';
  let mouthSvg = '';

  if (renderMode === 'hybrid_svg' && viseme !== 'rest') {
    // Procedural SVG Lip-Sync Visemes driven live by speech tracks
    if (viseme === 'ah') {
      mouthSvg = `
        <g transform="translate(${f(mouthX)}, ${f(mouthY + 1)})">
          <path d="M -15 -5 Q 0 -7, 15 -5 C 15 11, 9 18, 0 18 C -9 18, -15 11, -15 -5 Z"
                fill="#2B1418" stroke="${INK}" stroke-width="4" stroke-linejoin="round" />
          <path d="M -11 -4 Q 0 -5.5, 11 -4 L 10 2 Q 0 3.5, -10 2 Z" fill="#FAF6EE" />
          <ellipse cx="0" cy="12" rx="7.5" ry="4" fill="#C45C5E" />
        </g>
      `;
    } else if (viseme === 'oh') {
      mouthSvg = `
        <g transform="translate(${f(mouthX)}, ${f(mouthY + 3)})">
          <ellipse cx="0" cy="0" rx="8.5" ry="11.5" fill="#2B1418" stroke="${INK}" stroke-width="4" />
          <ellipse cx="0" cy="6" rx="4.5" ry="3" fill="#C45C5E" />
        </g>
      `;
    } else if (viseme === 'ee') {
      mouthSvg = `
        <g transform="translate(${f(mouthX)}, ${f(mouthY)})">
          <path d="M -18 -3 Q 0 -6, 18 -3 C 17 8, 10 12, 0 12 C -10 12, -17 8, -18 -3 Z"
                fill="#2B1418" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round" />
          <path d="M -14 -2 Q 0 -4, 14 -2 L 13 5 Q 0 6.5, -13 5 Z" fill="#FAF6EE" />
        </g>
      `;
    } else if (viseme === 'fv') {
      mouthSvg = `
        <g transform="translate(${f(mouthX)}, ${f(mouthY + 1)})">
          <path d="M -13 -1 Q 0 5, 13 -1" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" />
          <rect x="-7" y="-2.5" width="14" height="4.5" rx="1.5" fill="#FAF6EE" stroke="${INK}" stroke-width="2" />
        </g>
      `;
    } else {
      // 'closed' syllable beat
      const mW = 11;
      const curve = em.mouthCurve * 8;
      mouthSvg = `
        <path d="M ${f(mouthX - mW)} ${f(mouthY)} Q ${f(mouthX)} ${f(mouthY + curve)}, ${f(mouthX + mW)} ${f(mouthY)}"
              fill="none" stroke="${INK}" stroke-width="4.8" stroke-linecap="round" />
      `;
    }
  } else if (em.primary === 'wide_laugh' || (em.mouthOpen > 0.35 && em.mouthCurve > 0.4)) {
    // Wide open joyful laugh with clean white teeth bar (matching Comrade in hq2.jpg!)
    mouthSvg = `
      <g transform="translate(${f(mouthX)}, ${f(mouthY)})">
        <path d="M -22 -4 Q 0 -8, 22 -4 C 21 16, 12 26, 0 26 C -12 26, -21 16, -22 -4 Z"
              fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round" />
        <!-- Clean teeth strip -->
        <path d="M -17 -3 Q 0 -5, 17 -3 L 15 6 Q 0 8, -15 6 Z" fill="#FBF8F2" />
        <line x1="-6" y1="-3" x2="-6" y2="6" stroke="${INK}" stroke-width="1.8" opacity="0.6" />
        <line x1="6" y1="-3" x2="6" y2="6" stroke="${INK}" stroke-width="1.8" opacity="0.6" />
      </g>
    `;
  } else if (em.primary === 'surprised') {
    mouthSvg = `<ellipse cx="${f(mouthX)}" cy="${f(mouthY + 4)}" rx="8" ry="10" fill="${INK}" />`;
  } else if (isSide && (em.primary === 'calm_stoic' || em.primary === 'determined' || em.primary === 'neutral')) {
    // Crisp short horizontal stoic mouth on walking profile (hq1.jpg)
    mouthSvg = `<line x1="${f(mouthX - 7)}" y1="${f(mouthY)}" x2="${f(mouthX + 7)}" y2="${f(mouthY)}" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" />`;
  } else {
    const mW = 14 * clamp(em.mouthWidth, 0.75, 1.15);
    const curve = em.mouthCurve * 15;
    mouthSvg = `
      <path d="M ${f(mouthX - mW)} ${f(mouthY - curve * 0.2)} Q ${f(mouthX)} ${f(mouthY + curve)}, ${f(mouthX + mW)} ${f(mouthY - curve * 0.2)}"
            fill="none" stroke="${INK}" stroke-width="5.2" stroke-linecap="round" />
    `;
  }

  // Optional iconic stitched scars (cheek & forehead scar matching ref_max.jpg & hq1.jpg!)
  const scarsSvg = pose.scars
    ? `
      <g stroke="#8E2B25" stroke-linecap="round">
        <!-- Diagonal cheek scar with tiny cross stitches -->
        <line x1="${f(faceX - 46)}" y1="${f(eyeY - 2)}" x2="${f(faceX - 16)}" y2="${f(eyeY + 28)}" stroke-width="3.4" />
        <line x1="${f(faceX - 42)}" y1="${f(eyeY + 8)}" x2="${f(faceX - 34)}" y2="${f(eyeY)}" stroke-width="2.2" />
        <line x1="${f(faceX - 34)}" y1="${f(eyeY + 16)}" x2="${f(faceX - 26)}" y2="${f(eyeY + 8)}" stroke-width="2.2" />
        <line x1="${f(faceX - 26)}" y1="${f(eyeY + 24)}" x2="${f(faceX - 18)}" y2="${f(eyeY + 16)}" stroke-width="2.2" />
        ${
          !isSide && !pose.helmet
            ? `<!-- Subtle brow scar -->
               <line x1="${f(faceX + 18)}" y1="${f(browY - 14)}" x2="${f(faceX + 34)}" y2="${f(browY + 6)}" stroke-width="3.0" />
               <line x1="${f(faceX + 20)}" y1="${f(browY - 6)}" x2="${f(faceX + 29)}" y2="${f(browY - 10)}" stroke-width="2.0" />`
            : ''
        }
      </g>
    `
    : '';

  return `
    <g transform="translate(${f(headCenter.x)}, ${f(headCenter.y)}) rotate(${f(pose.headTilt)}) scale(${f(s)})">
      <defs>
        <radialGradient id="${gradId}" cx="36%" cy="30%" r="72%">
          <stop offset="0%" stop-color="${pal.headBase}" />
          <stop offset="68%" stop-color="${pal.headBase}" />
          <stop offset="100%" stop-color="${pal.headShadow}" />
        </radialGradient>
        <clipPath id="${clipId}">
          <circle cx="0" cy="0" r="${f(headR - 2)}" />
        </clipPath>
      </defs>

      <!-- Large Spherical Ivory Head (sits directly on torso — zero neck!) -->
      <circle cx="0" cy="0" r="${f(headR)}" fill="url(#${gradId})" stroke="${INK}" stroke-width="6.8" />

      <!-- Hair / Headscarf Layer (External SVG Socket or Procedural) -->
      ${renderBeanHair(char.id, char.hairStyle, headR, pal, dir, clipId, renderMode, svgOverrides?.hair, assetCounter)}

      <!-- Subtle warm blush on happy/touched expressions -->
      ${
        em.blushOpacity > 0.25 && !pose.scars
          ? `<ellipse cx="${f(leftEyeX - 10)}" cy="${f(eyeY + 18)}" rx="12" ry="6" fill="#E39A8B" opacity="${f(em.blushOpacity * 0.4)}" />
             <ellipse cx="${f(rightEyeX + 10)}" cy="${f(eyeY + 18)}" rx="12" ry="6" fill="#E39A8B" opacity="${f(em.blushOpacity * 0.4)}" />`
          : ''
      }

      <!-- Facial Features (Procedural SVG Eyes, Brows, Lip-Sync Mouth & Scars) -->
      ${renderEye(leftEyeX)}
      ${renderEye(rightEyeX)}
      ${renderBrow(leftEyeX, em.browLeftY * 0.7, em.browLeftAngle * 0.5)}
      ${renderBrow(rightEyeX, em.browRightY * 0.7, em.browRightAngle * 0.5)}
      ${mouthSvg}
      ${scarsSvg}

      <!-- Crisp head outline reinforcement over hair edges -->
      <circle cx="0" cy="0" r="${f(headR)}" fill="none" stroke="${INK}" stroke-width="6.6" />

      <!-- Optional Olive Pith Helmet (External SVG on head_crown socket or procedural) -->
      ${pose.helmet ? renderPithHelmet(char.id, headR, isSide, dir, pal, renderMode, svgOverrides?.helmet, assetCounter) : ''}
    </g>
  `;
}

/** Clean Vin No Brain Speech Bubble anchored cleanly above the speaking character's head */
export function renderSpeechBubbleSvg(
  bubble: SpeechBubbleSegment,
  headCenter: Vec2,
  scale: number,
  progress: number
): string {
  // Subtle pop-in & fade-out curve
  const pop = progress < 0.12 ? 0.82 + (progress / 0.12) * 0.18 : 1;
  const op = progress < 0.08 ? progress / 0.08 : progress > 0.9 ? (1 - progress) / 0.1 : 1;

  const ox = bubble.offset?.x ?? 0;
  const oy = bubble.offset?.y ?? -166 * scale;
  const bx = headCenter.x + ox;
  const by = headCenter.y + oy;

  const charCount = bubble.text.length;
  const boxW = Math.max(230, Math.min(540, charCount * 17.5 + 72));
  const boxH = 78;
  const tailX = bubble.tailSide === 'left' ? -boxW * 0.22 : bubble.tailSide === 'right' ? boxW * 0.22 : 0;

  return `
    <g transform="translate(${f(bx)}, ${f(by)}) scale(${f(pop)})" opacity="${f(clamp(op, 0, 1))}">
      <!-- Soft shadow beneath bubble -->
      <rect x="${f(-boxW / 2 + 4)}" y="${f(-boxH / 2 + 6)}" width="${f(boxW)}" height="${f(boxH)}" rx="30" fill="#0B0A0D" opacity="0.28" />
      <!-- Pointer tail -->
      <path d="M ${f(tailX - 15)} ${f(boxH / 2 - 4)} L ${f(tailX)} ${f(boxH / 2 + 24)} L ${f(tailX + 15)} ${f(boxH / 2 - 4)} Z"
            fill="#FAF7F0" stroke="${INK}" stroke-width="4.8" stroke-linejoin="round" />
      <!-- Rounded white bubble -->
      <rect x="${f(-boxW / 2)}" y="${f(-boxH / 2)}" width="${f(boxW)}" height="${f(boxH)}" rx="30"
            fill="#FAF7F0" stroke="${INK}" stroke-width="4.8" />
      <!-- Seamless cover over tail seam -->
      <rect x="${f(tailX - 12)}" y="${f(boxH / 2 - 9)}" width="24" height="10" fill="#FAF7F0" />
      <text x="0" y="10" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, Noto Sans, sans-serif" font-weight="700" font-size="26"
            fill="#14141A">${bubble.text}</text>
    </g>
  `;
}

/**
 * Master Vin No Brain Bean-Stickman Character Renderer (Hybrid SVG + Procedural IK)
 */
export function renderBeanCharacterSvg(
  char: CharacterInstance,
  pose: CharacterRigPose,
  skinOverride?: SkinId,
  renderMode: RenderMode = 'hybrid_svg',
  runtimeSvgOverrides?: CharacterSvgOverrides,
  assetCounter?: { count: number }
): string {
  if (pose.hidden) return '';

  const pal = getBeanPalette(skinOverride ?? pose.activeSkin ?? char.skin);
  const s = pose.scale;
  const j = pose.joints;
  const isSide = pose.viewMode === 'side_profile';
  const mergedOverrides: CharacterSvgOverrides | undefined =
    char.svgOverrides || runtimeSvgOverrides
      ? { ...(char.svgOverrides ?? {}), ...(runtimeSvgOverrides ?? {}) }
      : undefined;

  // Symmetrical outward stickman feet in front view, directional stride feet in side view
  const frontFootDir: 1 | -1 = isSide ? pose.facing : pose.facing;
  const backFootDir: 1 | -1 = isSide ? pose.facing : (pose.facing === 1 ? -1 : 1);

  const shadowRx = (isSide ? 64 : 78) * s;

  const isHospitalRest = pose.activeClip === 'hospital_rest';

  return `
    <g id="bean_char_${char.id}">
      <!-- Soft grounded cast shadow (omitted when tucked in hospital bed) -->
      ${
        !isHospitalRest
          ? `<ellipse cx="${f(pose.root.x)}" cy="${f(pose.root.y + 4)}" rx="${f(shadowRx)}" ry="${f(16 * s)}"
                      fill="#0A0908" opacity="0.38" />`
          : ''
      }

      <!-- Optional Backpack (External SVG mounted on back_pack socket in side-profile march) -->
      ${pose.backpack && isSide ? renderBackpack(char.id, j.pelvis, j.chest, pose.facing, s, pal, renderMode, mergedOverrides?.backpack, assetCounter) : ''}

      <!-- Back Leg & Front Leg (Procedural 2-Bone IK black stick legs; hidden under blanket in hospital bed) -->
      ${!isHospitalRest ? renderBeanLeg(j.hipBack, j.kneeBack, j.footBack, backFootDir, s, isSide) : ''}
      ${!isHospitalRest ? renderBeanLeg(j.hipFront, j.kneeFront, j.footFront, frontFootDir, s, isSide) : ''}

      <!-- Rounded Bean Torso (External SVG Outfit on torso_center socket or Procedural) -->
      ${renderBeanTorso(pose, pal, char.id, renderMode, mergedOverrides?.outfit, assetCounter)}

      <!-- Arms: Procedural 2-Bone IK stick arms & round hands -->
      ${!isSide ? renderBeanArm(j.shoulderBack, j.elbowBack, j.handBack, s) : ''}
      ${renderBeanArm(j.shoulderFront, j.elbowFront, j.handFront, s)}

      <!-- Large Spherical Ivory Head (Procedural face/lip-sync + External SVG hair/headscarf/helmet) -->
      ${renderBeanHead(char, pose, pal, renderMode, mergedOverrides, assetCounter)}
    </g>
  `;
}
