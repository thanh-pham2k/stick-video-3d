/**
 * Character Factory (Refined Round 2 — Seamless IK Limbs, Proportional Neck, Tapered Hair & Cel Rim Shading)
 * Modular articulated SVG rig renderer with Interchangeable Skins, Hairstyles, Accessories,
 * and expressive 3/4 Facial Rig.
 */

import { clamp, f, lerp, radToDeg } from './math';
import type {
  CharacterInstance,
  CharacterRigPose,
  HairStyleId,
  HandPose,
  SkinId,
  Vec2,
} from './types';

export interface CharacterSkinDefinition {
  id: SkinId;
  label: string;
  roleTag: string;
  skinBase: string;
  skinShadow: string;
  blushColor: string;
  hairBase: string;
  hairShadow: string;
  hairHighlight: string;
  topStyle: 'trench' | 'hoodie' | 'blazer' | 'bomber';
  topPrimary: string;
  topShadow: string;
  topAccent: string;
  sleeveCuff: string;
  pantsPrimary: string;
  pantsShadow: string;
  shoePrimary: string;
  shoeSole: string;
  eyeColor: string;
}

export const SKIN_REGISTRY: Record<string, CharacterSkinDefinition> = {
  ochre_trench: {
    id: 'ochre_trench',
    label: 'Ochre Trench',
    roleTag: 'Warm Editorial',
    skinBase: '#F6DFCE',
    skinShadow: '#DEB79E',
    blushColor: '#E58577',
    hairBase: '#2A2026',
    hairShadow: '#181217',
    hairHighlight: '#5A4551',
    topStyle: 'trench',
    topPrimary: '#D98E3E',
    topShadow: '#A86421',
    topAccent: '#292C38',
    sleeveCuff: '#B87229',
    pantsPrimary: '#2D3445',
    pantsShadow: '#1E2330',
    shoePrimary: '#241C1E',
    shoeSole: '#4A3D3B',
    eyeColor: '#3B2B26',
  },
  slate_hoodie: {
    id: 'slate_hoodie',
    label: 'Slate Hoodie',
    roleTag: 'Casual Cozy',
    skinBase: '#F3D8C5',
    skinShadow: '#D7AF95',
    blushColor: '#E28478',
    hairBase: '#332622',
    hairShadow: '#1D1514',
    hairHighlight: '#664E46',
    topStyle: 'hoodie',
    topPrimary: '#4D6785',
    topShadow: '#344861',
    topAccent: '#EAE1D3',
    sleeveCuff: '#3C536E',
    pantsPrimary: '#7F6C59',
    pantsShadow: '#5E4E40',
    shoePrimary: '#2C333E',
    shoeSole: '#E2DACC',
    eyeColor: '#2B3542',
  },
  sage_blazer: {
    id: 'sage_blazer',
    label: 'Sage Blazer',
    roleTag: 'Studio Smart',
    skinBase: '#F4DAC6',
    skinShadow: '#DAB398',
    blushColor: '#E38A7C',
    hairBase: '#2B2429',
    hairShadow: '#181418',
    hairHighlight: '#594A52',
    topStyle: 'blazer',
    topPrimary: '#5D7D6D',
    topShadow: '#415B4E',
    topAccent: '#EDE7DC',
    sleeveCuff: '#4B6759',
    pantsPrimary: '#2B303A',
    pantsShadow: '#1C2028',
    shoePrimary: '#3D2B24',
    shoeSole: '#221814',
    eyeColor: '#2F3B36',
  },
  crimson_bomber: {
    id: 'crimson_bomber',
    label: 'Crimson Bomber',
    roleTag: 'Urban Contrast',
    skinBase: '#F3D8C5',
    skinShadow: '#D6AE94',
    blushColor: '#E07E72',
    hairBase: '#222129',
    hairShadow: '#141319',
    hairHighlight: '#4E4A5C',
    topStyle: 'bomber',
    topPrimary: '#A84245',
    topShadow: '#7D2D31',
    topAccent: '#E7DFD3',
    sleeveCuff: '#292A33',
    pantsPrimary: '#2D3542',
    pantsShadow: '#1E242E',
    shoePrimary: '#24252C',
    shoeSole: '#E4DCCE',
    eyeColor: '#362724',
  },
};

const INK = '#181822';

/**
 * Seamless 2-Segment Articulated Limb Renderer:
 * Draws continuous dark ink outer stroke first, then seamless interior fill & cel shading
 * with zero awkward elbow/knee polygon cut seams!
 */
function renderSeamlessLimbChain(
  a: Vec2,
  b: Vec2,
  c: Vec2,
  w1: number,
  w2: number,
  w3: number,
  fill: string,
  shadowFill: string,
  strokeW: number,
  cuffColor?: string
): string {
  const pathD = `M ${f(a.x)} ${f(a.y)} L ${f(b.x)} ${f(b.y)} L ${f(c.x)} ${f(c.y)}`;
  const seg1W = (w1 + w2) * 0.96;
  const seg2W = (w2 + w3) * 0.96;

  // Offset shadow slightly downward-back for subtle tubular volume
  const cuffPt = { x: lerp(b.x, c.x, 0.88), y: lerp(b.y, c.y, 0.88) };
  const cuffEnd = { x: lerp(b.x, c.x, 0.97), y: lerp(b.y, c.y, 0.97) };

  return `
    <g>
      <!-- Pass 1: Unified dark ink outer outline (zero seam at elbow/knee!) -->
      <line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}"
            stroke="${INK}" stroke-width="${f(seg1W + strokeW * 2)}" stroke-linecap="round" />
      <line x1="${f(b.x)}" y1="${f(b.y)}" x2="${f(c.x)}" y2="${f(c.y)}"
            stroke="${INK}" stroke-width="${f(seg2W + strokeW * 2)}" stroke-linecap="round" />

      <!-- Pass 2: Seamless primary clothing fill -->
      <line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}"
            stroke="${fill}" stroke-width="${f(seg1W)}" stroke-linecap="round" />
      <line x1="${f(b.x)}" y1="${f(b.y)}" x2="${f(c.x)}" y2="${f(c.y)}"
            stroke="${fill}" stroke-width="${f(seg2W)}" stroke-linecap="round" />
      <!-- Soft shoulder integration patch -->
      <circle cx="${f(a.x)}" cy="${f(a.y)}" r="${f(seg1W * 0.56)}" fill="${fill}" />

      <!-- Pass 3: Subtle tubular inner cel shading along underside -->
      <path d="${pathD}" fill="none" stroke="${shadowFill}" stroke-width="${f(seg2W * 0.42)}"
            stroke-linecap="round" stroke-linejoin="round" opacity="0.34"
            transform="translate(0, ${f(w2 * 0.24)})" />

      <!-- Pass 4: Optional sleeve cuff ring near wrist -->
      ${
        cuffColor
          ? `<line x1="${f(cuffPt.x)}" y1="${f(cuffPt.y)}" x2="${f(cuffEnd.x)}" y2="${f(cuffEnd.y)}"
                   stroke="${INK}" stroke-width="${f(seg2W + strokeW * 1.6)}" stroke-linecap="round" />
             <line x1="${f(cuffPt.x)}" y1="${f(cuffPt.y)}" x2="${f(cuffEnd.x)}" y2="${f(cuffEnd.y)}"
                   stroke="${cuffColor}" stroke-width="${f(seg2W * 0.96)}" stroke-linecap="round" />`
          : ''
      }
    </g>
  `;
}

function renderHand(
  elbow: Vec2,
  hand: Vec2,
  pose: HandPose,
  facing: 1 | -1,
  skin: CharacterSkinDefinition,
  scale: number,
  isBack: boolean
): string {
  const angle = radToDeg(Math.atan2(hand.y - elbow.y, hand.x - elbow.x));
  const fill = isBack ? skin.skinShadow : skin.skinBase;
  const sw = 2.6 * scale;

  let shape = '';
  switch (pose) {
    case 'cup_grip':
      shape = `
        <path d="M -5 -9 C 5 -11, 15 -9, 17 -2 C 18 5, 13 11, 4 11 L -6 8 Z" fill="${fill}" stroke="${INK}" stroke-width="${f(sw)}" stroke-linejoin="round" />
        <path d="M 4 -9 C 11 -12, 16 -8, 14 -3" fill="none" stroke="${INK}" stroke-width="${f(sw * 0.85)}" stroke-linecap="round" />
        <path d="M 6 0 L 14 0 M 5 5 L 12 5" stroke="${INK}" stroke-width="${f(sw * 0.7)}" stroke-linecap="round" opacity="0.6" />
      `;
      break;
    case 'push_flat':
      shape = `
        <path d="M -6 -8 C 4 -10, 18 -8, 21 -3 C 22 2, 16 8, 5 9 L -6 7 Z" fill="${fill}" stroke="${INK}" stroke-width="${f(sw)}" stroke-linejoin="round" />
        <path d="M 9 -3 L 18 -2 M 8 2 L 17 3" stroke="${INK}" stroke-width="${f(sw * 0.65)}" stroke-linecap="round" opacity="0.55" />
      `;
      break;
    case 'wave':
      shape = `
        <path d="M -5 -10 C 3 -17, 15 -16, 19 -9 C 22 -3, 19 8, 9 11 L -6 8 Z" fill="${fill}" stroke="${INK}" stroke-width="${f(sw)}" stroke-linejoin="round" />
        <path d="M 10 -12 L 15 -6 M 13 -7 L 19 -2 M 11 -1 L 17 3" stroke="${INK}" stroke-width="${f(sw * 0.72)}" stroke-linecap="round" opacity="0.65" />
      `;
      break;
    case 'open':
      shape = `
        <path d="M -5 -8 C 4 -12, 16 -10, 19 -4 C 20 3, 14 10, 4 10 L -5 7 Z" fill="${fill}" stroke="${INK}" stroke-width="${f(sw)}" stroke-linejoin="round" />
      `;
      break;
    case 'fist':
    case 'relaxed':
    default:
      shape = `
        <ellipse cx="5" cy="1" rx="11.5" ry="9" fill="${fill}" stroke="${INK}" stroke-width="${f(sw)}" />
        <path d="M 3 -5 C 8 -5, 12 -2, 11 2" fill="none" stroke="${INK}" stroke-width="${f(sw * 0.75)}" stroke-linecap="round" opacity="0.55" />
      `;
      break;
  }

  return `<g transform="translate(${f(hand.x)}, ${f(hand.y)}) rotate(${f(angle)}) scale(${f(scale)}, ${f(scale * (facing === -1 ? -1 : 1))})">${shape}</g>`;
}

function renderShoe(
  foot: Vec2,
  facing: 1 | -1,
  skin: CharacterSkinDefinition,
  scale: number,
  isBack: boolean
): string {
  const sw = 2.9 * scale;
  const bodyColor = isBack ? '#1A1C22' : skin.shoePrimary;
  return `
    <g transform="translate(${f(foot.x)}, ${f(foot.y)}) scale(${f(facing * scale)}, ${f(scale)})">
      <path d="M -18 -14 L 10 -14 C 24 -14, 34 -7, 36 0 L 36 4 L -20 4 Z"
            fill="${bodyColor}" stroke="${INK}" stroke-width="${f(sw)}" stroke-linejoin="round" />
      <path d="M -20 0 L 36 0 L 36 5 L -20 5 Z"
            fill="${skin.shoeSole}" stroke="${INK}" stroke-width="${f(sw * 0.85)}" stroke-linejoin="round" />
      <path d="M 4 -11 C 10 -10, 16 -7, 20 -4" fill="none" stroke="#FFFFFF" stroke-width="1.6" opacity="0.18" stroke-linecap="round" />
    </g>
  `;
}

/** Refined Hair Back Layer — tapers gracefully behind jaw/neck instead of wrapping under the chin */
function renderHairBack(
  hairStyle: HairStyleId,
  skin: CharacterSkinDefinition,
  sway: number,
  facing: 1 | -1
): string {
  switch (hairStyle) {
    case 'espresso_bob':
      return `
        <path d="M ${f(-56 * facing)} -22
                 C ${f(-72 * facing)} 8, ${f((-70 - sway * 0.55) * facing)} 44, ${f((-52 - sway * 0.85) * facing)} 68
                 C ${f((-36 - sway * 0.5) * facing)} 74, ${f(-18 * facing)} 68, ${f(-12 * facing)} 50
                 L ${f(-16 * facing)} -36 Z"
              fill="${skin.hairShadow}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" />
      `;
    case 'sleek_bun':
      return `
        <circle cx="${f(-58 * facing)}" cy="${f(-30 + sway * 0.15)}" r="23"
                fill="${skin.hairShadow}" stroke="${INK}" stroke-width="3.4" />
        <path d="M ${f(-50 * facing)} -38 C ${f(-64 * facing)} -42, ${f(-71 * facing)} -28, ${f(-63 * facing)} -16"
              fill="none" stroke="${skin.hairHighlight}" stroke-width="3" stroke-linecap="round" opacity="0.55" />
      `;
    case 'wavy_part':
      return `
        <path d="M ${f(-55 * facing)} -20 C ${f(-68 * facing)} 14, ${f((-66 - sway) * facing)} 52, ${f((-42 - sway) * facing)} 68
                 C ${f(-26 * facing)} 70, ${f(-14 * facing)} 56, ${f(-12 * facing)} 36 L ${f(-16 * facing)} -36 Z"
              fill="${skin.hairShadow}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" />
      `;
    case 'tousled_crop':
    default:
      return `
        <path d="M ${f(-52 * facing)} -16 C ${f(-62 * facing)} 4, ${f((-58 - sway * 0.3) * facing)} 26, ${f(-44 * facing)} 42
                 L ${f(-20 * facing)} 38 L ${f(-16 * facing)} -32 Z"
              fill="${skin.hairShadow}" stroke="${INK}" stroke-width="3.3" stroke-linejoin="round" />
      `;
  }
}

function renderHairFront(
  hairStyle: HairStyleId,
  skin: CharacterSkinDefinition,
  sway: number,
  facing: 1 | -1,
  rimColor: string
): string {
  switch (hairStyle) {
    case 'espresso_bob':
      return `
        <g>
          <path d="M ${f(-58 * facing)} -14
                   C ${f(-62 * facing)} -56, ${f(-26 * facing)} -82, ${f(12 * facing)} -76
                   C ${f(46 * facing)} -70, ${f(63 * facing)} -44, ${f(58 * facing)} -14
                   C ${f(48 * facing)} -25, ${f(34 * facing)} -32, ${f(16 * facing)} -28
                   C ${f(2 * facing)} -24, ${f(-12 * facing)} -30, ${f(-26 * facing)} -19
                   C ${f(-37 * facing)} -8, ${f(-38 * facing)} 26, ${f((-35 - sway * 0.4) * facing)} 56
                   C ${f((-52 - sway * 0.4) * facing)} 50, ${f(-62 * facing)} 20, ${f(-58 * facing)} -14 Z"
                fill="${skin.hairBase}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" />
          <!-- Soft side hair tuck -->
          <path d="M ${f(34 * facing)} -40 C ${f(48 * facing)} -24, ${f(54 * facing)} -6, ${f(52 * facing)} 14"
                fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" opacity="0.45" />
          <!-- Hair gloss ribbon -->
          <path d="M ${f(-28 * facing)} -54 C ${f(-6 * facing)} -66, ${f(20 * facing)} -64, ${f(38 * facing)} -50"
                fill="none" stroke="${skin.hairHighlight}" stroke-width="6.5" stroke-linecap="round" opacity="0.65" />
          <!-- Warm key-light rim on crown -->
          <path d="M ${f(-34 * facing)} -66 C ${f(-8 * facing)} -78, ${f(22 * facing)} -75, ${f(44 * facing)} -58"
                fill="none" stroke="${rimColor}" stroke-width="2.4" stroke-linecap="round" opacity="0.58" />
        </g>
      `;

    case 'tousled_crop':
      return `
        <g>
          <path d="M ${f(-56 * facing)} -6
                   C ${f(-64 * facing)} -48, ${f(-34 * facing)} -82, ${f(10 * facing)} -78
                   C ${f(40 * facing)} -75, ${f(62 * facing)} -54, ${f(61 * facing)} -20
                   C ${f(47 * facing)} -31, ${f(33 * facing)} -27, ${f(19 * facing)} -35
                   C ${f(11 * facing)} -21, ${f(-4 * facing)} -24, ${f(-16 * facing)} -32
                   C ${f(-24 * facing)} -14, ${f(-35 * facing)} -7, ${f(-41 * facing)} 14
                   C ${f(-51 * facing)} 10, ${f(-57 * facing)} 4, ${f(-56 * facing)} -6 Z"
                fill="${skin.hairBase}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" />
          <!-- Signature cowlick tuft -->
          <path d="M ${f(-12 * facing)} -74 C ${f((-22 - sway * 0.3) * facing)} -93, ${f(2 * facing)} -95, ${f(12 * facing)} -77"
                fill="${skin.hairBase}" stroke="${INK}" stroke-width="3.1" stroke-linejoin="round" />
          <path d="M ${f(-24 * facing)} -56 C ${f(-2 * facing)} -66, ${f(22 * facing)} -64, ${f(38 * facing)} -52"
                fill="none" stroke="${skin.hairHighlight}" stroke-width="5.5" stroke-linecap="round" opacity="0.6" />
          <path d="M ${f(-32 * facing)} -68 C ${f(-6 * facing)} -79, ${f(24 * facing)} -76, ${f(46 * facing)} -58"
                fill="none" stroke="${rimColor}" stroke-width="2.4" stroke-linecap="round" opacity="0.55" />
        </g>
      `;

    case 'sleek_bun':
    case 'wavy_part':
    default:
      return `
        <g>
          <path d="M ${f(-56 * facing)} -8
                   C ${f(-60 * facing)} -54, ${f(-24 * facing)} -80, ${f(14 * facing)} -74
                   C ${f(46 * facing)} -68, ${f(60 * facing)} -42, ${f(56 * facing)} -16
                   C ${f(38 * facing)} -30, ${f(14 * facing)} -34, ${f(-14 * facing)} -26
                   C ${f(-34 * facing)} -18, ${f(-44 * facing)} 0, ${f(-48 * facing)} 20 Z"
                fill="${skin.hairBase}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" />
          <path d="M ${f(-22 * facing)} -56 C ${f(0 * facing)} -65, ${f(24 * facing)} -62, ${f(40 * facing)} -48"
                fill="none" stroke="${skin.hairHighlight}" stroke-width="5.5" stroke-linecap="round" opacity="0.58" />
        </g>
      `;
  }
}

function renderTorso(
  pose: CharacterRigPose,
  skin: CharacterSkinDefinition,
  rimColor: string
): string {
  const { pelvis, chest } = pose.joints;
  const s = pose.scale;
  const dir = pose.facing;
  const angle = radToDeg(Math.atan2(chest.y - pelvis.y, chest.x - pelvis.x)) + 90;
  const torsoH = Math.hypot(chest.x - pelvis.x, chest.y - pelvis.y);
  const sw = 3.4 * s;

  const wHip = 45 * s;
  const wChest = 42 * s;
  const coatDrop = skin.topStyle === 'trench' ? 68 * s : skin.topStyle === 'blazer' ? 38 * s : 16 * s;
  const sway = pose.coatSway * dir;

  let detailSvg = '';
  if (skin.topStyle === 'trench') {
    detailSvg = `
      <!-- High charcoal turtleneck collar tucking neatly into neck -->
      <path d="M ${f(-16 * s * dir)} ${f(-torsoH - 12 * s)} L ${f(20 * s * dir)} ${f(-torsoH - 12 * s)} L ${f(17 * s * dir)} ${f(-torsoH * 0.36)} L ${f(-8 * s * dir)} ${f(-torsoH * 0.36)} Z"
            fill="${skin.topAccent}" stroke="${INK}" stroke-width="${f(sw * 0.85)}" stroke-linejoin="round" />
      <!-- Wide structured trench lapels -->
      <path d="M ${f(-16 * s * dir)} ${f(-torsoH + 2 * s)} L ${f(3 * s * dir)} ${f(-torsoH * 0.42)} L ${f(-28 * s * dir)} ${f(-torsoH * 0.54)} Z"
            fill="${skin.topPrimary}" stroke="${INK}" stroke-width="${f(sw * 0.82)}" stroke-linejoin="round" />
      <path d="M ${f(20 * s * dir)} ${f(-torsoH + 2 * s)} L ${f(16 * s * dir)} ${f(-torsoH * 0.42)} L ${f(34 * s * dir)} ${f(-torsoH * 0.56)} Z"
            fill="${skin.topPrimary}" stroke="${INK}" stroke-width="${f(sw * 0.82)}" stroke-linejoin="round" />
      <!-- Waist belt & buckle -->
      <rect x="${f(-wHip * 0.96)}" y="${f(-torsoH * 0.28)}" width="${f(wHip * 1.92)}" height="${f(16 * s)}" rx="${f(4 * s)}"
            fill="${skin.topShadow}" stroke="${INK}" stroke-width="${f(sw * 0.8)}" />
      <rect x="${f(6 * s * dir - 7 * s)}" y="${f(-torsoH * 0.30)}" width="${f(14 * s)}" height="${f(20 * s)}" rx="2"
            fill="#C79A52" stroke="${INK}" stroke-width="${f(sw * 0.72)}" />
      <!-- Coat buttons -->
      <circle cx="${f(10 * s * dir)}" cy="${f(-torsoH * 0.08)}" r="${f(4.0 * s)}" fill="${skin.topAccent}" />
      <circle cx="${f(10 * s * dir)}" cy="${f(18 * s)}" r="${f(4.0 * s)}" fill="${skin.topAccent}" />
    `;
  } else if (skin.topStyle === 'hoodie') {
    detailSvg = `
      <!-- Soft draped hood collar embracing base of neck -->
      <path d="M ${f(-34 * s * dir)} ${f(-torsoH + 4 * s)}
               C ${f(-38 * s * dir)} ${f(-torsoH - 22 * s)}, ${f(26 * s * dir)} ${f(-torsoH - 22 * s)}, ${f(30 * s * dir)} ${f(-torsoH + 8 * s)}
               C ${f(12 * s * dir)} ${f(-torsoH + 24 * s)}, ${f(-16 * s * dir)} ${f(-torsoH + 24 * s)}, ${f(-34 * s * dir)} ${f(-torsoH + 4 * s)} Z"
            fill="${skin.topShadow}" stroke="${INK}" stroke-width="${f(sw * 0.88)}" stroke-linejoin="round" />
      <!-- Cream drawstrings -->
      <path d="M ${f(8 * s * dir)} ${f(-torsoH + 18 * s)} Q ${f(13 * s * dir)} ${f(-torsoH + 52 * s)}, ${f(9 * s * dir)} ${f(-torsoH + 74 * s)}"
            fill="none" stroke="${skin.topAccent}" stroke-width="${f(3.2 * s)}" stroke-linecap="round" />
      <path d="M ${f(18 * s * dir)} ${f(-torsoH + 17 * s)} Q ${f(24 * s * dir)} ${f(-torsoH + 48 * s)}, ${f(21 * s * dir)} ${f(-torsoH + 68 * s)}"
            fill="none" stroke="${skin.topAccent}" stroke-width="${f(3.2 * s)}" stroke-linecap="round" />
      <!-- Ribbed bottom hem -->
      <path d="M ${f(-wHip * 0.96)} ${f(2 * s)} L ${f(wHip * 0.96)} ${f(2 * s)} L ${f(wHip * 0.92)} ${f(18 * s)} L ${f(-wHip * 0.92)} ${f(18 * s)} Z"
            fill="${skin.topShadow}" stroke="${INK}" stroke-width="${f(sw * 0.78)}" />
    `;
  } else if (skin.topStyle === 'blazer') {
    detailSvg = `
      <path d="M ${f(-10 * s * dir)} ${f(-torsoH - 6 * s)} L ${f(18 * s * dir)} ${f(-torsoH - 6 * s)} L ${f(8 * s * dir)} ${f(-torsoH * 0.35)} Z"
            fill="${skin.topAccent}" stroke="${INK}" stroke-width="${f(sw * 0.8)}" />
      <path d="M ${f(-10 * s * dir)} ${f(-torsoH - 4 * s)} L ${f(8 * s * dir)} ${f(-torsoH * 0.35)} L ${f(-20 * s * dir)} ${f(-torsoH * 0.45)} Z"
            fill="${skin.topShadow}" stroke="${INK}" stroke-width="${f(sw * 0.8)}" />
      <circle cx="${f(8 * s * dir)}" cy="${f(-torsoH * 0.2)}" r="${f(4.2 * s)}" fill="#232830" />
    `;
  } else {
    detailSvg = `
      <line x1="${f(10 * s * dir)}" y1="${f(-torsoH + 2 * s)}" x2="${f(10 * s * dir)}" y2="${f(16 * s)}"
            stroke="${INK}" stroke-width="${f(sw * 0.85)}" />
      <rect x="${f(-wHip * 0.95)}" y="${f(4 * s)}" width="${f(wHip * 1.9)}" height="${f(14 * s)}" rx="3"
            fill="${skin.sleeveCuff}" stroke="${INK}" stroke-width="${f(sw * 0.8)}" />
    `;
  }

  return `
    <g transform="translate(${f(pelvis.x)}, ${f(pelvis.y)}) rotate(${f(angle)})">
      <!-- Main torso silhouette -->
      <path d="M ${f(-wChest * 0.92)} ${f(-torsoH + 4 * s)}
               Q 0 ${f(-torsoH - 16 * s)}, ${f(wChest * 0.92)} ${f(-torsoH + 4 * s)}
               C ${f(wHip * 1.04)} ${f(-torsoH * 0.45)}, ${f(wHip * 1.06 + sway * 0.35)} ${f(-6 * s)}, ${f(wHip * 1.08 + sway)} ${f(coatDrop)}
               Q ${f(sway * 0.5)} ${f(coatDrop + 12 * s)}, ${f(-wHip * 1.08 + sway * 0.7)} ${f(coatDrop)}
               C ${f(-wHip * 1.04)} ${f(-8 * s)}, ${f(-wHip * 1.02)} ${f(-torsoH * 0.48)}, ${f(-wChest * 0.92)} ${f(-torsoH + 4 * s)} Z"
            fill="${skin.topPrimary}" stroke="${INK}" stroke-width="${f(sw)}" stroke-linejoin="round" />
      <!-- Back-side cel shading -->
      <path d="M ${f(-wChest * 0.92 * dir)} ${f(-torsoH + 4 * s)}
               L ${f(-wChest * 0.16 * dir)} ${f(-torsoH - 2 * s)}
               L ${f(-wHip * 0.2 * dir + sway * 0.3)} ${f(coatDrop + 4 * s)}
               L ${f(-wHip * 1.05 * dir + sway * 0.7)} ${f(coatDrop)} Z"
            fill="${skin.topShadow}" opacity="0.45" />
      <!-- Warm key-light front rim highlight -->
      <path d="M ${f(wChest * 0.82 * dir)} ${f(-torsoH + 10 * s)}
               C ${f(wHip * 0.96 * dir)} ${f(-torsoH * 0.48)}, ${f(wHip * 0.98 * dir + sway * 0.3)} ${f(-4 * s)}, ${f(wHip * 0.98 * dir + sway * 0.85)} ${f(coatDrop - 8 * s)}"
            fill="none" stroke="${rimColor}" stroke-width="${f(3.2 * s)}" stroke-linecap="round" opacity="0.4" />
      ${detailSvg}
    </g>
  `;
}

function renderHeadAndFace(
  char: CharacterInstance,
  pose: CharacterRigPose,
  skin: CharacterSkinDefinition,
  rimColor: string
): string {
  const { neck, headCenter } = pose.joints;
  const s = pose.scale;
  const dir = pose.facing;
  const em = pose.emotion;
  const clipId = `eye_clip_${char.id}`;

  const faceShiftX = dir * (13 + pose.headTurn * 10);
  const leftEyeX = faceShiftX - dir * 16;
  const rightEyeX = faceShiftX + dir * 20;
  const eyeY = -4;
  const eyeRx = 9.8;
  const eyeRy = 11.4;

  const topClose = clamp(Math.max(em.eyelidTop, em.blinkAmount * 1.05), -0.1, 1.05);
  const bottomLift = clamp(em.eyelidBottom * (1 - em.blinkAmount * 0.7), 0, 0.72);
  const px = clamp(em.pupilOffset.x * 4.5, -4.4, 4.4);
  const py = clamp(em.pupilOffset.y * 4.2, -4.0, 4.2);

  const renderSingleEye = (cx: number, idSuffix: string, isNear: boolean) => {
    const scaleX = isNear ? 1.0 : 0.86;
    const rx = eyeRx * scaleX;
    const lidTopY = eyeY - eyeRy + topClose * (eyeRy * 2.05);
    const lidBotY = eyeY + eyeRy - bottomLift * (eyeRy * 1.25);

    if (em.blinkAmount > 0.78) {
      return `
        <path d="M ${f(cx - rx)} ${f(eyeY + 2)} Q ${f(cx)} ${f(eyeY + 6.5)}, ${f(cx + rx)} ${f(eyeY + 1.5)}"
              fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" />
      `;
    }

    return `
      <g>
        <defs>
          <clipPath id="${clipId}_${idSuffix}">
            <ellipse cx="${f(cx)}" cy="${f(eyeY)}" rx="${f(rx)}" ry="${f(eyeRy)}" />
          </clipPath>
        </defs>
        <ellipse cx="${f(cx)}" cy="${f(eyeY)}" rx="${f(rx)}" ry="${f(eyeRy)}" fill="#FCFBF9" />
        <g clip-path="url(#${clipId}_${idSuffix})">
          <circle cx="${f(cx + px)}" cy="${f(eyeY + py + 0.5)}" r="${f(6.8 * scaleX)}" fill="${skin.eyeColor}" />
          <circle cx="${f(cx + px)}" cy="${f(eyeY + py + 0.8)}" r="${f(3.8 * scaleX)}" fill="#111118" />
          <circle cx="${f(cx + px - 2.3 * scaleX)}" cy="${f(eyeY + py - 2.6)}" r="${f(2.3 * scaleX)}" fill="#FFFFFF" />
          <circle cx="${f(cx + px + 1.8 * scaleX)}" cy="${f(eyeY + py + 2.4)}" r="${f(1.1 * scaleX)}" fill="#FFFFFF" opacity="0.7" />
          <rect x="${f(cx - rx - 4)}" y="${f(eyeY - eyeRy - 6)}" width="${f(rx * 2 + 8)}" height="${f(Math.max(1, lidTopY - (eyeY - eyeRy - 6)))}"
                fill="${skin.skinBase}" />
          <line x1="${f(cx - rx - 2)}" y1="${f(lidTopY)}" x2="${f(cx + rx + 2)}" y2="${f(lidTopY)}"
                stroke="${INK}" stroke-width="3.4" stroke-linecap="round" />
          ${
            bottomLift > 0.08
              ? `<path d="M ${f(cx - rx - 3)} ${f(lidBotY + 3)} Q ${f(cx)} ${f(lidBotY - 5)}, ${f(cx + rx + 3)} ${f(lidBotY + 3)} L ${f(cx + rx + 3)} ${f(eyeY + eyeRy + 8)} L ${f(cx - rx - 3)} ${f(eyeY + eyeRy + 8)} Z"
                       fill="${skin.skinBase}" stroke="${INK}" stroke-width="2.2" />`
              : ''
          }
        </g>
        <ellipse cx="${f(cx)}" cy="${f(eyeY)}" rx="${f(rx)}" ry="${f(eyeRy)}" fill="none" stroke="${INK}" stroke-width="2.1" opacity="0.82" />
        ${
          em.underEyeOpacity > 0.05
            ? `<path d="M ${f(cx - rx * 0.7)} ${f(eyeY + eyeRy + 4.5)} Q ${f(cx)} ${f(eyeY + eyeRy + 7.5)}, ${f(cx + rx * 0.7)} ${f(eyeY + eyeRy + 4)}"
                     fill="none" stroke="#8C6E69" stroke-width="2.1" stroke-linecap="round" opacity="${f(em.underEyeOpacity * 0.55)}" />`
            : ''
        }
      </g>
    `;
  };

  const browBaseY = eyeY - 19.5;
  const renderBrow = (cx: number, yOff: number, angleDeg: number, isNear: boolean) => {
    const halfW = isNear ? 11.5 : 9.5;
    return `
      <g transform="translate(${f(cx)}, ${f(browBaseY + yOff)}) rotate(${f(angleDeg * dir)})">
        <path d="M ${f(-halfW)} 1 Q 0 -3.5, ${f(halfW)} 1"
              fill="none" stroke="${skin.hairShadow}" stroke-width="4.0" stroke-linecap="round" />
      </g>
    `;
  };

  const mouthX = faceShiftX + dir * 2;
  const mouthY = 25;
  const mW = 14 * em.mouthWidth;
  const curveY = em.mouthCurve * 12.5;
  const openH = em.mouthOpen * 16;

  let mouthSvg = '';
  if (openH > 3.2) {
    const upperY = mouthY - openH * 0.25;
    const lowerY = mouthY + openH * 0.85 + Math.max(0, curveY * 0.45);
    mouthSvg = `
      <path d="M ${f(mouthX - mW)} ${f(mouthY - curveY * 0.25)}
               Q ${f(mouthX)} ${f(upperY + curveY * 0.15)}, ${f(mouthX + mW)} ${f(mouthY - curveY * 0.25)}
               Q ${f(mouthX)} ${f(lowerY)}, ${f(mouthX - mW)} ${f(mouthY - curveY * 0.25)} Z"
            fill="#5C262B" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" />
      ${
        em.mouthCurve > 0.35
          ? `<path d="M ${f(mouthX - mW * 0.65)} ${f(mouthY + 1)} Q ${f(mouthX)} ${f(mouthY + 3.5)}, ${f(mouthX + mW * 0.65)} ${f(mouthY + 1)}"
                   fill="none" stroke="#FFFDF9" stroke-width="2.6" stroke-linecap="round" opacity="0.92" />`
          : ''
      }
    `;
  } else {
    mouthSvg = `
      <path d="M ${f(mouthX - mW)} ${f(mouthY - curveY * 0.25)}
               Q ${f(mouthX)} ${f(mouthY + curveY)}, ${f(mouthX + mW)} ${f(mouthY - curveY * 0.25)}"
            fill="none" stroke="${INK}" stroke-width="3.0" stroke-linecap="round" />
    `;
  }

  const glassesSvg = char.glasses
    ? `
      <g opacity="0.92">
        <circle cx="${f(leftEyeX)}" cy="${f(eyeY + 1)}" r="15.5" fill="#FFF8E8" fill-opacity="0.08" stroke="#23242E" stroke-width="2.6" />
        <circle cx="${f(rightEyeX)}" cy="${f(eyeY + 1)}" r="14.5" fill="#FFF8E8" fill-opacity="0.08" stroke="#23242E" stroke-width="2.6" />
        <path d="M ${f(leftEyeX + dir * 15)} ${f(eyeY)} Q ${f(faceShiftX + dir * 2)} ${f(eyeY - 3)}, ${f(rightEyeX - dir * 14)} ${f(eyeY)}"
              fill="none" stroke="#23242E" stroke-width="2.4" />
        <line x1="${f(leftEyeX - dir * 15.5)}" y1="${f(eyeY)}" x2="${f(-46 * dir)}" y2="${f(eyeY - 4)}"
              stroke="#23242E" stroke-width="2.4" />
        <line x1="${f(leftEyeX - 6)}" y1="${f(eyeY - 7)}" x2="${f(leftEyeX - 1)}" y2="${f(eyeY - 2)}"
              stroke="#FFFFFF" stroke-width="2.0" stroke-linecap="round" opacity="0.38" />
        <line x1="${f(rightEyeX - 5)}" y1="${f(eyeY - 7)}" x2="${f(rightEyeX)}" y2="${f(eyeY - 2)}"
              stroke="#FFFFFF" stroke-width="2.0" stroke-linecap="round" opacity="0.38" />
      </g>
    `
    : '';

  return `
    <g>
      <!-- Compact, proportional neck tucked cleanly into collar -->
      <line x1="${f(pose.joints.chest.x)}" y1="${f(pose.joints.chest.y + 4 * s)}"
            x2="${f(neck.x)}" y2="${f(neck.y - 10 * s)}"
            stroke="${INK}" stroke-width="${f(29 * s)}" stroke-linecap="round" />
      <line x1="${f(pose.joints.chest.x)}" y1="${f(pose.joints.chest.y + 4 * s)}"
            x2="${f(neck.x)}" y2="${f(neck.y - 10 * s)}"
            stroke="${skin.skinBase}" stroke-width="${f(22 * s)}" stroke-linecap="round" />
      <!-- Chin cast shadow on neck -->
      <ellipse cx="${f(neck.x + dir * 1 * s)}" cy="${f(neck.y - 4 * s)}" rx="${f(13 * s)}" ry="${f(8 * s)}"
               fill="${skin.skinShadow}" opacity="0.72" />

      <!-- Articulated Head Group -->
      <g transform="translate(${f(headCenter.x)}, ${f(headCenter.y)}) rotate(${f(pose.headTilt)}) scale(${f(s)})">
        <!-- Back Hair Layer -->
        ${renderHairBack(char.hairStyle, skin, pose.hairSway / s, dir)}

        <!-- Rear Ear -->
        <g transform="translate(${f(-49 * dir)}, 6)">
          <ellipse cx="0" cy="0" rx="10" ry="13.5" fill="${skin.skinBase}" stroke="${INK}" stroke-width="3.2" />
          <path d="M ${f(2 * dir)} -5 C ${f(-4 * dir)} -2, ${f(-3 * dir)} 4, ${f(2 * dir)} 5"
                fill="none" stroke="${skin.skinShadow}" stroke-width="2.4" stroke-linecap="round" />
        </g>

        <!-- Sculpted 3/4 Head Oval -->
        <path d="M ${f(-52 * dir)} -12
                 C ${f(-54 * dir)} -54, ${f(-22 * dir)} -72, ${f(10 * dir)} -68
                 C ${f(44 * dir)} -64, ${f(58 * dir)} -34, ${f(55 * dir)} 4
                 C ${f(52 * dir)} 34, ${f(34 * dir)} 54, ${f(6 * dir)} 56
                 C ${f(-26 * dir)} 57, ${f(-50 * dir)} 34, ${f(-52 * dir)} -12 Z"
              fill="${skin.skinBase}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" />

        <!-- Subtle directional cel-shadow crescent on back side of face -->
        <path d="M ${f(-51 * dir)} -12
                 C ${f(-50 * dir)} 26, ${f(-26 * dir)} 55, ${f(2 * dir)} 55
                 C ${f(-18 * dir)} 47, ${f(-32 * dir)} 24, ${f(-34 * dir)} -14
                 C ${f(-34 * dir)} -42, ${f(-22 * dir)} -58, ${f(-6 * dir)} -65
                 C ${f(-30 * dir)} -62, ${f(-52 * dir)} -42, ${f(-51 * dir)} -12 Z"
              fill="${skin.skinShadow}" opacity="0.52" />

        <!-- Warm key-light rim along front cheek/chin -->
        <path d="M ${f(50 * dir)} -16 C ${f(52 * dir)} 16, ${f(38 * dir)} 41, ${f(14 * dir)} 51"
              fill="none" stroke="${rimColor}" stroke-width="2.8" stroke-linecap="round" opacity="0.48" />

        <!-- Cheek blush -->
        ${
          em.blushOpacity > 0.04
            ? `
            <ellipse cx="${f(leftEyeX - dir * 4)}" cy="14" rx="11" ry="6" fill="${skin.blushColor}" opacity="${f(em.blushOpacity * 0.55)}" />
            <ellipse cx="${f(rightEyeX + dir * 2)}" cy="14" rx="9" ry="5.5" fill="${skin.blushColor}" opacity="${f(em.blushOpacity * 0.45)}" />
            `
            : ''
        }

        ${renderSingleEye(leftEyeX, 'near', true)}
        ${renderSingleEye(rightEyeX, 'far', false)}

        <!-- Subtle stylized nose -->
        <path d="M ${f(faceShiftX + dir * 5)} 2 L ${f(faceShiftX + dir * 10)} 11 Q ${f(faceShiftX + dir * 7)} 14, ${f(faceShiftX + dir * 3)} 13"
              fill="none" stroke="${INK}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" opacity="0.72" />

        ${renderBrow(leftEyeX, em.browLeftY, em.browLeftAngle, true)}
        ${renderBrow(rightEyeX, em.browRightY, em.browRightAngle, false)}
        ${mouthSvg}
        ${glassesSvg}
        ${renderHairFront(char.hairStyle, skin, pose.hairSway / s, dir, rimColor)}
      </g>
    </g>
  `;
}

export function renderCharacterSvg(
  char: CharacterInstance,
  pose: CharacterRigPose,
  rimColor: string,
  skinOverride?: SkinId
): string {
  const skin = SKIN_REGISTRY[skinOverride ?? char.skin] ?? SKIN_REGISTRY.ochre_trench;
  const s = pose.scale;
  const sw = 3.2 * s;
  const j = pose.joints;

  const shadowY = pose.root.y + 4;
  const shadowRx = 74 * s;

  return `
    <g id="char_${char.id}">
      ${
        !char.seated
          ? `<ellipse cx="${f(pose.root.x)}" cy="${f(shadowY)}" rx="${f(shadowRx)}" ry="${f(16 * s)}" fill="#0A0B12" opacity="0.46" />`
          : ''
      }

      <!-- Back Arm (seamless 2-bone IK chain) -->
      <g opacity="0.96">
        ${renderSeamlessLimbChain(j.shoulderBack, j.elbowBack, j.handBack, 15.5 * s, 12.5 * s, 10 * s, skin.topShadow, '#0F111A', sw)}
        ${renderHand(j.elbowBack, j.handBack, pose.handBackPose, pose.facing, skin, s, true)}
      </g>

      <!-- Back Leg (seamless 2-bone IK chain) -->
      <g>
        ${renderSeamlessLimbChain(j.hipBack, j.kneeBack, j.footBack, 19.5 * s, 15 * s, 11 * s, skin.pantsShadow, '#0D0F16', sw)}
        ${renderShoe(j.footBack, pose.facing, skin, s, true)}
      </g>

      <!-- Front Leg (seamless 2-bone IK chain) -->
      <g>
        ${renderSeamlessLimbChain(j.hipFront, j.kneeFront, j.footFront, 21 * s, 16 * s, 11.5 * s, skin.pantsPrimary, skin.pantsShadow, sw)}
        ${renderShoe(j.footFront, pose.facing, skin, s, false)}
      </g>

      <!-- Torso & Layered Outfit -->
      ${renderTorso(pose, skin, rimColor)}

      <!-- Head, Hair & Expressive Face -->
      ${renderHeadAndFace(char, pose, skin, rimColor)}

      <!-- Front Arm (seamless 2-bone IK chain with sleeve cuff) -->
      <g>
        ${renderSeamlessLimbChain(
          j.shoulderFront,
          j.elbowFront,
          j.handFront,
          16.5 * s,
          13 * s,
          10.5 * s,
          skin.topPrimary,
          skin.topShadow,
          sw,
          skin.sleeveCuff
        )}
        ${renderHand(j.elbowFront, j.handFront, pose.handFrontPose, pose.facing, skin, s, false)}
      </g>
    </g>
  `;
}
