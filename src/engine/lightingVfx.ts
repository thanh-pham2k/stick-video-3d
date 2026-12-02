/**
 * Lighting & VFX Engine
 * Deterministic multi-depth rain sheets, volumetric pendant light cones,
 * warm afternoon sunlight beams, dust motes, and cinematic color grading overlays.
 */

import { f, seededRandom } from './math';
import type { ColorGradeId, EnvironmentId, LightingConfig } from './types';

export const COLOR_GRADE_CATALOG: Array<{
  id: ColorGradeId;
  label: string;
  tintColor: string;
  tintOpacity: number;
  shadowTint: string;
}> = [
  {
    id: 'warm_nostalgia',
    label: 'Warm Nostalgia',
    tintColor: '#E5A35A',
    tintOpacity: 0.08,
    shadowTint: '#1D140C',
  },
  {
    id: 'daylight_crisp',
    label: 'Daylight Crisp',
    tintColor: '#FFF5DB',
    tintOpacity: 0.04,
    shadowTint: '#121C18',
  },
  {
    id: 'warm_noir',
    label: 'Warm Noir',
    tintColor: '#FFA447',
    tintOpacity: 0.07,
    shadowTint: '#090D1A',
  },
  {
    id: 'golden_hour',
    label: 'Golden Hour',
    tintColor: '#FF9E5E',
    tintOpacity: 0.14,
    shadowTint: '#1D1014',
  },
  {
    id: 'cool_rain',
    label: 'Cool Rain',
    tintColor: '#5DA6F0',
    tintOpacity: 0.09,
    shadowTint: '#060B16',
  },
];

/** Shared SVG <defs> gradients used across all layers (zero nested <feGaussianBlur> for 100% Resvg safety) */
export function renderLightingDefs(envId: EnvironmentId, lighting: LightingConfig): string {
  const isGolden = envId === 'golden_hour_studio';
  const skyTop = isGolden ? '#2B223D' : '#090E1C';
  const skyMid = isGolden ? '#7D4A58' : '#142038';
  const skyBot = isGolden ? '#DE925F' : '#243554';

  const isDaylight = lighting.grade === 'daylight_crisp';
  const vigAlphaMid = isDaylight ? 0.14 : 0.34;
  const vigAlphaEdge = isDaylight ? 0.36 : 0.68;

  return `
    <defs>
      <linearGradient id="skyGrad_${envId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}" />
        <stop offset="56%" stop-color="${skyMid}" />
        <stop offset="100%" stop-color="${skyBot}" />
      </linearGradient>

      <!-- Vietnamese Countryside Daylight Sky -->
      <linearGradient id="skyGrad_vietnam_village_path" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#539CD9" />
        <stop offset="52%" stop-color="#90C9EF" />
        <stop offset="100%" stop-color="#DDEFF9" />
      </linearGradient>

      <!-- Vietnamese Countryside Golden Dusk Sky (matching hq2.jpg!) -->
      <linearGradient id="skyGrad_vietnam_dusk" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#48364A" />
        <stop offset="48%" stop-color="#AE684B" />
        <stop offset="100%" stop-color="#F2BF74" />
      </linearGradient>

      <!-- Weathered Ochre-Yellow Lime Wall Gradient (matching ref_max.jpg!) -->
      <linearGradient id="vietnamWallGrad" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#AD925A" />
        <stop offset="58%" stop-color="#9A804B" />
        <stop offset="100%" stop-color="#7F683A" />
      </linearGradient>

      <!-- Warm Diagonal Afternoon Sunlight Beam -->
      <linearGradient id="vietnamSunShaft" x1="0.7" y1="0" x2="0.2" y2="1">
        <stop offset="0%" stop-color="#FFF0C2" stop-opacity="0.24" />
        <stop offset="55%" stop-color="#FFE09C" stop-opacity="0.11" />
        <stop offset="100%" stop-color="#FFE09C" stop-opacity="0" />
      </linearGradient>

      <linearGradient id="lightConeGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${lighting.keyLightColor}" stop-opacity="${f(0.32 * lighting.keyLightIntensity)}" />
        <stop offset="55%" stop-color="${lighting.keyLightColor}" stop-opacity="${f(0.11 * lighting.keyLightIntensity)}" />
        <stop offset="100%" stop-color="${lighting.keyLightColor}" stop-opacity="0" />
      </linearGradient>

      <radialGradient id="lampHalo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFF5D6" stop-opacity="${f(0.55 * lighting.keyLightIntensity)}" />
        <stop offset="42%" stop-color="${lighting.keyLightColor}" stop-opacity="${f(0.22 * lighting.keyLightIntensity)}" />
        <stop offset="100%" stop-color="${lighting.keyLightColor}" stop-opacity="0" />
      </radialGradient>

      <radialGradient id="floorLightPool" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${lighting.keyLightColor}" stop-opacity="${f(0.16 * lighting.keyLightIntensity)}" />
        <stop offset="55%" stop-color="${lighting.keyLightColor}" stop-opacity="${f(0.06 * lighting.keyLightIntensity)}" />
        <stop offset="100%" stop-color="${lighting.keyLightColor}" stop-opacity="0" />
      </radialGradient>

      <radialGradient id="cinemaVignette" cx="50%" cy="46%" r="68%">
        <stop offset="54%" stop-color="#000000" stop-opacity="0" />
        <stop offset="86%" stop-color="#090706" stop-opacity="${f(vigAlphaMid * lighting.vignetteStrength)}" />
        <stop offset="100%" stop-color="#060504" stop-opacity="${f(vigAlphaEdge * lighting.vignetteStrength)}" />
      </radialGradient>
    </defs>
  `;
}

/** Deterministic diagonal rain streaks */
export function renderRainLayer(timeSec: number, intensity: number): string {
  if (intensity <= 0.02) return '';
  const rand = seededRandom(5519);
  const count = Math.round(78 * intensity);
  const streaks: string[] = [];

  for (let i = 0; i < count; i++) {
    const startX = rand() * 1160 - 40;
    const speed = 780 + rand() * 440;
    const length = 34 + rand() * 46;
    const phase = (rand() * 1400 + timeSec * speed) % 1180;
    const y1 = 180 + phase;
    const x1 = startX - phase * 0.14;
    const x2 = x1 - length * 0.14;
    const y2 = y1 + length;
    const op = (0.14 + rand() * 0.24) * intensity;

    streaks.push(
      `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#C6DDF7" stroke-width="${f(1.2 + rand() * 1.1)}" stroke-linecap="round" opacity="${f(op)}" />`
    );
  }

  return `<g id="vfx_rain_outside">${streaks.join('')}</g>`;
}

/** Volumetric downward light cones locked to the exact brass pendant dome layer (Café/Loft only) */
export function renderPendantLightCones(envId: EnvironmentId, timeSec: number, lighting: LightingConfig): string {
  if (envId !== 'midnight_cafe_counter' && envId !== 'golden_hour_studio') {
    return '';
  }

  const sway1 = Math.sin(timeSec * 0.85) * 1.1;
  const sway2 = Math.sin(timeSec * 0.85 + 1.4) * 1.0;

  return `
    <g id="vfx_pendant_cones" style="pointer-events:none">
      <g transform="translate(390, 220) rotate(${f(sway1)})">
        <polygon points="-46,276 46,276 280,1180 -280,1180" fill="url(#lightConeGrad)" />
        <circle cx="0" cy="276" r="145" fill="url(#lampHalo)" />
      </g>
      <g transform="translate(700, 220) rotate(${f(sway2)})">
        <polygon points="-46,250 46,250 280,1180 -280,1180" fill="url(#lightConeGrad)" />
        <circle cx="0" cy="250" r="145" fill="url(#lampHalo)" />
      </g>
    </g>
  `;
}

/** Drifting warm dust motes / sunlit pollen on the hero action plane (z = 1.0) */
export function renderVolumetricLighting(timeSec: number, lighting: LightingConfig): string {
  if (lighting.dustMotes <= 0.02) return '';
  const rand = seededRandom(9901);
  const motes: string[] = [];
  const moteCount = Math.round(28 * lighting.dustMotes);

  for (let i = 0; i < moteCount; i++) {
    const baseX = 140 + rand() * 800;
    const baseY = 480 + rand() * 760;
    const dx = Math.sin(timeSec * (0.45 + rand() * 0.4) + i * 2.1) * 28;
    const dy = -((timeSec * (8 + rand() * 12) + i * 47) % 180) + 90;
    const r = 1.6 + rand() * 2.6;
    const twinkle = 0.22 + 0.25 * Math.sin(timeSec * 1.8 + i * 1.3);
    motes.push(
      `<circle cx="${f(baseX + dx)}" cy="${f(baseY + dy)}" r="${f(r)}" fill="#FFE8B5" opacity="${f(twinkle * lighting.dustMotes)}" />`
    );
  }

  return `<g id="vfx_dust_motes" style="pointer-events:none">${motes.join('')}</g>`;
}

/** Screen-space filmic color grade, optical rim-bloom halo, subtle film grain, and vignette */
export function renderPostProcessOverlay(
  lighting: LightingConfig,
  width: number,
  height: number,
  timeSec = 0,
  enableCinematicPass = true
): string {
  const grade = COLOR_GRADE_CATALOG.find((g) => g.id === lighting.grade) ?? COLOR_GRADE_CATALOG[0];
  const isWarmScene = lighting.grade === 'golden_hour' || lighting.grade === 'warm_nostalgia';

  // Optical warm top-right sun-bloom & gentle anamorphic rim light (pure radial gradient, Resvg safe)
  const bloomSvg = enableCinematicPass
    ? `
      <defs>
        <radialGradient id="cinematicSunBloom" cx="78%" cy="14%" r="58%">
          <stop offset="0%" stop-color="${isWarmScene ? '#FFE09E' : '#FFF4D4'}" stop-opacity="${isWarmScene ? '0.24' : '0.13'}" />
          <stop offset="48%" stop-color="${isWarmScene ? '#F2A958' : '#FFE4A8'}" stop-opacity="${isWarmScene ? '0.09' : '0.04'}" />
          <stop offset="100%" stop-color="#FFE09C" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="${width}" height="${height}" fill="url(#cinematicSunBloom)" />
    `
    : '';

  // Subtle deterministic film-grain micro-speckles advancing at 12fps cadence (cinematic analog warmth)
  let grainSvg = '';
  if (enableCinematicPass) {
    const grainFrame = Math.floor(timeSec * 12);
    const rand = seededRandom(7331 + grainFrame * 137);
    const specks: string[] = [];
    for (let i = 0; i < 42; i++) {
      const gx = rand() * width;
      const gy = rand() * height;
      const r = 0.9 + rand() * 1.4;
      const light = rand() > 0.5;
      specks.push(
        `<circle cx="${f(gx)}" cy="${f(gy)}" r="${f(r)}" fill="${light ? '#FFF8E6' : '#120E0B'}" opacity="${f(0.045 + rand() * 0.04)}" />`
      );
    }
    grainSvg = `<g id="vfx_film_grain">${specks.join('')}</g>`;
  }

  return `
    <g id="vfx_post_process" style="pointer-events:none">
      <rect x="0" y="0" width="${width}" height="${height}" fill="${grade.tintColor}" opacity="${f(grade.tintOpacity)}" />
      ${bloomSvg}
      <rect x="0" y="0" width="${width}" height="${height}" fill="url(#cinemaVignette)" />
      ${grainSvg}
    </g>
  `;
}
