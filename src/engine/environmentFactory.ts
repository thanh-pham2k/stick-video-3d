/**
 * Environment Factory & Modular Prop Renderer
 * Builds layered 2.5D environments with true 1-point perspective,
 * parallax depth separation, and grounded physical props.
 * Supports:
 * - vietnam_village_path (Vin No Brain countryside cottage, bamboo grove, sunlit path)
 * - vietnam_old_house (Vin No Brain weathered ochre lime wall, wooden barred window, bench, terracotta courtyard)
 * - midnight_cafe_counter & golden_hour_studio (Editorial nocturnal/sunset diner interiors)
 */

import { getSvgAsset } from './assetRegistry';
import { f, seededRandom } from './math';
import { mountSvgAsset } from './svgAssetLoader';
import type { ColorGradeId, EnvironmentId, RenderMode, ResolvedPropState } from './types';

export interface EnvironmentPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  cityFar: string;
  cityNear: string;
  wallTop: string;
  wallBottom: string;
  woodDark: string;
  woodMid: string;
  woodTop: string;
  woodHighlight: string;
  floorBase: string;
  floorTileAlt: string;
  lampGlow: string;
  neonColor: string;
}

export const ENVIRONMENT_CATALOG: Array<{
  id: EnvironmentId;
  label: string;
  description: string;
  palette: EnvironmentPalette;
}> = [
  {
    id: 'vietnam_village_path',
    label: 'Vietnam Village Path',
    description: 'Sunlit countryside dirt pathway with thatched clay cottage, tall bamboo groves, rounded foliage, and cumulus sky',
    palette: {
      skyTop: '#5EA4DC',
      skyMid: '#94CBF0',
      skyBottom: '#DBEBF7',
      cityFar: '#6C8B6E',
      cityNear: '#3A663C',
      wallTop: '#C5B08B',
      wallBottom: '#9D835C',
      woodDark: '#3A281C',
      woodMid: '#63472F',
      woodTop: '#8B6947',
      woodHighlight: '#C9A878',
      floorBase: '#9D8262',
      floorTileAlt: '#8A6F51',
      lampGlow: '#FFE39E',
      neonColor: '#F3B45C',
    },
  },
  {
    id: 'vietnam_old_house',
    label: 'Vietnam Old House',
    description: 'Weathered ochre-yellow lime wall, dark wooden barred window with open shutters, rustic bench, and red terracotta courtyard tiles',
    palette: {
      skyTop: '#8B7445',
      skyMid: '#A58B55',
      skyBottom: '#7A6338',
      cityFar: '#402B1C',
      cityNear: '#2C1D13',
      wallTop: '#A88E58',
      wallBottom: '#8B7242',
      woodDark: '#2E1E14',
      woodMid: '#4F3422',
      woodTop: '#6A472F',
      woodHighlight: '#9A6F4B',
      floorBase: '#985042',
      floorTileAlt: '#844337',
      lampGlow: '#FFD993',
      neonColor: '#E8A552',
    },
  },
  {
    id: 'midnight_cafe_counter',
    label: 'Midnight Café Counter',
    description: 'Rainy street-corner espresso & diner bar with warm brass pendants and nocturnal city skyline',
    palette: {
      skyTop: '#0B1020',
      skyMid: '#152038',
      skyBottom: '#23324D',
      cityFar: '#10182B',
      cityNear: '#17223A',
      wallTop: '#1E191B',
      wallBottom: '#2A2120',
      woodDark: '#2E1E16',
      woodMid: '#4A3022',
      woodTop: '#6A4430',
      woodHighlight: '#9B6B4A',
      floorBase: '#181A22',
      floorTileAlt: '#20232E',
      lampGlow: '#FFB85C',
      neonColor: '#FF8457',
    },
  },
  {
    id: 'golden_hour_studio',
    label: 'Golden Hour Loft',
    description: 'Sunlit evening workshop with warm sunset skyline, amber floorboards, and botanical window framing',
    palette: {
      skyTop: '#2D2542',
      skyMid: '#7C4B59',
      skyBottom: '#E09562',
      cityFar: '#46334D',
      cityNear: '#2E2336',
      wallTop: '#2B2427',
      wallBottom: '#3D302D',
      woodDark: '#38251B',
      woodMid: '#5B3C2B',
      woodTop: '#80573E',
      woodHighlight: '#BC8A62',
      floorBase: '#251E1F',
      floorTileAlt: '#2E2525',
      lampGlow: '#FFD180',
      neonColor: '#F5A65B',
    },
  },
  {
    id: 'bakery_shop_night',
    label: 'Night Corner Bakery',
    description: 'Warm tungsten neighborhood bakery with wooden bread shelves, 8:00 wall clock, storefront night window, and display counter',
    palette: {
      skyTop: '#161B2B',
      skyMid: '#242C40',
      skyBottom: '#3B3028',
      cityFar: '#1B2030',
      cityNear: '#2E2118',
      wallTop: '#4A3221',
      wallBottom: '#3A2517',
      woodDark: '#2A1A10',
      woodMid: '#52341F',
      woodTop: '#7D5132',
      woodHighlight: '#C7925B',
      floorBase: '#473023',
      floorTileAlt: '#3C271C',
      lampGlow: '#FFE1A3',
      neonColor: '#F5C478',
    },
  },
  {
    id: 'alley_night_street',
    label: 'Night Alley & Streetlamps',
    description: 'Atmospheric nocturnal neighborhood lane with glowing warm streetlamps, townhouse silhouettes, utility wires, and wet asphalt reflections',
    palette: {
      skyTop: '#0B1224',
      skyMid: '#18243E',
      skyBottom: '#2B3A57',
      cityFar: '#131C30',
      cityNear: '#1F273B',
      wallTop: '#242A38',
      wallBottom: '#1C202B',
      woodDark: '#1A1C24',
      woodMid: '#2C3140',
      woodTop: '#3E4659',
      woodHighlight: '#7282A1',
      floorBase: '#272C38',
      floorTileAlt: '#1E232E',
      lampGlow: '#FFD88A',
      neonColor: '#F2B463',
    },
  },
  {
    id: 'old_tenement_courtyard',
    label: 'Old Tenement Courtyard',
    description: 'Weathered concrete residential block with iron balconies, hanging laundry, warm porch lightbulb, and cracked evening courtyard',
    palette: {
      skyTop: '#151B2E',
      skyMid: '#283148',
      skyBottom: '#4E433B',
      cityFar: '#262936',
      cityNear: '#3B3630',
      wallTop: '#5E5346',
      wallBottom: '#483F35',
      woodDark: '#261D17',
      woodMid: '#4A382C',
      woodTop: '#6A513F',
      woodHighlight: '#A68366',
      floorBase: '#4C4640',
      floorTileAlt: '#3F3A35',
      lampGlow: '#FFE19E',
      neonColor: '#E8A85B',
    },
  },
  {
    id: 'hospital_room_window',
    label: 'Hospital Room & Twilight Window',
    description: 'Quiet clinical blue-grey room with IV drip stand, bedside table, hospital bed, and twilight window framing the parked bicycle outside',
    palette: {
      skyTop: '#1E2C45',
      skyMid: '#485370',
      skyBottom: '#A67A62',
      cityFar: '#20293B',
      cityNear: '#2E3B4A',
      wallTop: '#8DA3AE',
      wallBottom: '#657C88',
      woodDark: '#2A363D',
      woodMid: '#4B5E69',
      woodTop: '#79909C',
      woodHighlight: '#C4D6E0',
      floorBase: '#51626C',
      floorTileAlt: '#46555E',
      lampGlow: '#FFE7B5',
      neonColor: '#9AC6DE',
    },
  },
];

export function isVietnamEnvironment(envId: EnvironmentId): boolean {
  return (
    envId === 'vietnam_village_path' ||
    envId === 'vietnam_old_house' ||
    envId === 'bakery_shop_night' ||
    envId === 'alley_night_street' ||
    envId === 'old_tenement_courtyard' ||
    envId === 'hospital_room_window'
  );
}

function getPalette(envId: EnvironmentId): EnvironmentPalette {
  return ENVIRONMENT_CATALOG.find((e) => e.id === envId)?.palette ?? ENVIRONMENT_CATALOG[0].palette;
}

/* ============================================================================
 * VIETNAM VILLAGE PATH (Matching Vin No Brain hq1.jpg & hq2.jpg)
 * ============================================================================ */

function renderVietnamVillageFar(timeSec: number, grade?: ColorGradeId): string {
  const isDusk = grade === 'golden_hour';
  const drift = Math.sin(timeSec * 0.12) * 18;
  const skyGradId = isDusk ? 'skyGrad_vietnam_dusk' : 'skyGrad_vietnam_village_path';

  const cloudBase = isDusk ? '#F2BE86' : '#F8FBFF';
  const cloudMid = isDusk ? '#DF9763' : '#E3EEF8';
  const hillFar = isDusk ? '#5E4B49' : '#739C82';
  const hillNear = isDusk ? '#443835' : '#4E7C56';

  return `
    <g id="env_vietnam_village_far">
      <rect x="-320" y="-260" width="1720" height="1640" fill="url(#${skyGradId})" />

      ${
        isDusk
          ? `
            <!-- Warm golden sunset sun halo low on horizon -->
            <circle cx="620" cy="830" r="340" fill="#FFCA76" opacity="0.22" />
            <circle cx="620" cy="830" r="190" fill="#FFE09C" opacity="0.26" />
          `
          : `
            <!-- Crisp daylight upper sun bloom -->
            <circle cx="880" cy="240" r="240" fill="#FFFBE8" opacity="0.24" />
          `
      }

      <!-- Layered painterly cumulus clouds -->
      <g transform="translate(${f(drift)}, 0)" opacity="${isDusk ? '0.78' : '0.94'}">
        <!-- Main sunlit right cloud bank -->
        <ellipse cx="760" cy="490" rx="220" ry="72" fill="${cloudMid}" />
        <circle cx="640" cy="445" r="78" fill="${cloudBase}" />
        <circle cx="745" cy="410" r="102" fill="${cloudBase}" />
        <circle cx="860" cy="438" r="84" fill="${cloudBase}" />
        <circle cx="945" cy="472" r="56" fill="${cloudMid}" />

        <!-- Softer left distant cloud -->
        <ellipse cx="220" cy="390" rx="165" ry="52" fill="${cloudMid}" opacity="0.82" />
        <circle cx="155" cy="364" r="58" fill="${cloudBase}" opacity="0.88" />
        <circle cx="242" cy="348" r="72" fill="${cloudBase}" opacity="0.9" />
        <circle cx="322" cy="374" r="46" fill="${cloudMid}" opacity="0.82" />
      </g>

      <!-- Soft distant countryside hills -->
      <path d="M -320 1160 Q 120 960, 520 1055 T 1420 985 L 1420 1420 L -320 1420 Z" fill="${hillFar}" opacity="0.72" />
      <path d="M -320 1200 Q 260 1050, 740 1110 T 1420 1065 L 1420 1420 L -320 1420 Z" fill="${hillNear}" opacity="0.85" />
    </g>
  `;
}

function renderBambooStalk(x: number, baseY: number, height: number, width: number, tilt: number, color: string, leafColor: string, sway: number): string {
  const segCount = 6;
  const segH = height / segCount;
  const nodes: string[] = [];
  for (let i = 1; i < segCount; i++) {
    const ny = -i * segH;
    nodes.push(`<line x1="${f(-width * 0.65)}" y1="${f(ny)}" x2="${f(width * 0.65)}" y2="${f(ny)}" stroke="#243C20" stroke-width="3.2" stroke-linecap="round" />`);
  }
  const leaves: string[] = [];
  for (let i = 2; i <= segCount; i++) {
    const ly = -i * segH + 14;
    const side = i % 2 === 0 ? 1 : -1;
    leaves.push(`
      <g transform="translate(${f(side * width * 0.4)}, ${f(ly)}) rotate(${f(side * (26 + sway * 1.4))})">
        <path d="M 0 0 Q ${f(side * 34)} -16, ${f(side * 72)} -6 Q ${f(side * 36)} 8, 0 0 Z" fill="${leafColor}" />
        <path d="M 0 2 Q ${f(side * 28)} 8, ${f(side * 58)} 26 Q ${f(side * 24)} 22, 0 2 Z" fill="${leafColor}" opacity="0.9" />
      </g>
    `);
  }

  return `
    <g transform="translate(${f(x)}, ${f(baseY)}) rotate(${f(tilt + sway * 0.35)})">
      <rect x="${f(-width / 2)}" y="${f(-height)}" width="${f(width)}" height="${f(height)}" rx="${f(width * 0.35)}"
            fill="${color}" stroke="#1D2E1A" stroke-width="2.6" />
      <line x1="${f(-width * 0.2)}" y1="${f(-height + 10)}" x2="${f(-width * 0.2)}" y2="-10"
            stroke="#98BA72" stroke-width="${f(width * 0.22)}" opacity="0.38" />
      ${nodes.join('')}
      ${leaves.join('')}
    </g>
  `;
}

function renderVietnamVillageMid(
  timeSec: number,
  grade?: ColorGradeId,
  renderMode: RenderMode = 'hybrid_svg',
  assetCounter?: { count: number }
): string {
  const isDusk = grade === 'golden_hour';
  const sway = Math.sin(timeSec * 1.25) * 2.4;

  const bushBack = isDusk ? '#263826' : '#326338';
  const bushMid = isDusk ? '#344B2F' : '#457D44';
  const bushFront = isDusk ? '#4B633A' : '#5E9852';
  const bambooMain = isDusk ? '#495D35' : '#5C8746';
  const bambooDark = isDusk ? '#314225' : '#3E6533';
  const cottageWall = isDusk ? '#B4946C' : '#CDB894';
  const cottageShadow = isDusk ? '#846849' : '#9B8767';
  const thatchBase = isDusk ? '#8D6940' : '#A98756';
  const thatchDark = isDusk ? '#5E4427' : '#7A5E37';

  const extCottage = renderMode === 'hybrid_svg' ? getSvgAsset('village_cottage_mid') : undefined;
  let cottageMarkup = '';
  if (extCottage) {
    if (assetCounter) assetCounter.count++;
    cottageMarkup = mountSvgAsset(extCottage, {
      socketPos: { x: 268, y: 1256 },
      instanceKey: 'village_cottage',
      scaleX: 1.0,
      scaleY: 1.0,
    });
  } else {
    cottageMarkup = `
      <!-- Traditional Vietnamese Thatched Clay Cottage (Procedural Legacy Fallback) -->
      <g id="village_cottage" transform="translate(88, 920)">
        <rect x="44" y="128" width="276" height="198" fill="${cottageWall}" stroke="#231D17" stroke-width="4" />
        <polygon points="44,128 320,128 320,176 44,186" fill="${cottageShadow}" opacity="0.58" />
        <ellipse cx="110" cy="250" rx="44" ry="18" fill="${cottageShadow}" opacity="0.28" />
        <ellipse cx="268" cy="215" rx="34" ry="22" fill="${cottageShadow}" opacity="0.24" />
        <rect x="86" y="198" width="76" height="128" rx="3" fill="#2A2018" stroke="#1E1712" stroke-width="4" />
        <line x1="124" y1="198" x2="124" y2="326" stroke="#3D2E22" stroke-width="3" />
        <rect x="206" y="192" width="72" height="68" rx="2" fill="#2C221A" stroke="#1E1712" stroke-width="4" />
        <line x1="230" y1="192" x2="230" y2="260" stroke="#5E452F" stroke-width="4" />
        <line x1="254" y1="192" x2="254" y2="260" stroke="#5E452F" stroke-width="4" />
        <rect x="42" y="138" width="14" height="190" fill="#523A27" stroke="#1E1712" stroke-width="3" />
        <rect x="308" y="138" width="14" height="190" fill="#523A27" stroke="#1E1712" stroke-width="3" />
        <path d="M -22 152 L 58 22 L 316 22 L 378 152 Q 180 166, -22 152 Z"
              fill="${thatchBase}" stroke="#231B13" stroke-width="4.5" stroke-linejoin="round" />
        <path d="M 4 114 Q 180 128, 354 114 L 376 152 Q 180 166, -22 152 Z"
              fill="${thatchDark}" opacity="0.44" />
        <path d="M 60 22 L 316 22 L 336 62 Q 180 72, 34 62 Z"
              fill="#C7A672" opacity="0.34" />
        <line x1="78" y1="42" x2="48" y2="146" stroke="${thatchDark}" stroke-width="3" opacity="0.45" />
        <line x1="146" y1="36" x2="132" y2="152" stroke="${thatchDark}" stroke-width="3" opacity="0.45" />
        <line x1="218" y1="36" x2="226" y2="152" stroke="${thatchDark}" stroke-width="3" opacity="0.45" />
        <line x1="286" y1="40" x2="314" y2="146" stroke="${thatchDark}" stroke-width="3" opacity="0.45" />
      </g>
    `;
  }

  return `
    <g id="env_vietnam_village_mid">
      <!-- Distant tree canopy & bamboo grove behind village cottage -->
      <g opacity="0.95">
        <circle cx="-60" cy="1080" r="185" fill="${bushBack}" />
        <circle cx="120" cy="1050" r="165" fill="${bushBack}" />
        <circle cx="380" cy="1095" r="150" fill="${bushBack}" />
        <circle cx="620" cy="1060" r="190" fill="${bushBack}" />
        <circle cx="840" cy="1040" r="210" fill="${bushBack}" />
        <circle cx="1090" cy="1065" r="200" fill="${bushBack}" />
      </g>

      <!-- Tall Vietnamese Bamboo Clusters (right & far-left framing) -->
      ${renderBambooStalk(740, 1290, 740, 16, -4, bambooDark, bushBack, sway * 0.8)}
      ${renderBambooStalk(790, 1300, 820, 18, 2, bambooMain, bushMid, sway)}
      ${renderBambooStalk(845, 1300, 770, 15, 5, bambooDark, bushMid, sway * 1.1)}
      ${renderBambooStalk(945, 1310, 860, 19, -3, bambooMain, bushFront, sway * 0.9)}
      ${renderBambooStalk(1010, 1310, 790, 16, 4, bambooDark, bushBack, sway * 0.7)}
      ${renderBambooStalk(52, 1295, 760, 16, -5, bambooDark, bushBack, sway * 0.75)}

      ${cottageMarkup}

      <!-- Rounded Lush Village Bushes lining the pathway -->
      <g id="village_bushes">
        <ellipse cx="48" cy="1275" rx="145" ry="94" fill="${bushMid}" stroke="#1E301D" stroke-width="3.5" />
        <ellipse cx="475" cy="1268" rx="140" ry="86" fill="${bushMid}" stroke="#1E301D" stroke-width="3.5" />
        <ellipse cx="645" cy="1256" rx="158" ry="104" fill="${bushMid}" stroke="#1E301D" stroke-width="3.5" />
        <ellipse cx="895" cy="1245" rx="185" ry="118" fill="${bushMid}" stroke="#1E301D" stroke-width="3.5" />
        <ellipse cx="1115" cy="1265" rx="155" ry="102" fill="${bushBack}" stroke="#1E301D" stroke-width="3.5" />

        <!-- Sunlit top foliage highlights -->
        <ellipse cx="465" cy="1235" rx="92" ry="42" fill="${bushFront}" opacity="0.72" />
        <ellipse cx="640" cy="1216" rx="108" ry="48" fill="${bushFront}" opacity="0.76" />
        <ellipse cx="885" cy="1198" rx="122" ry="54" fill="${bushFront}" opacity="0.74" />
        <ellipse cx="42" cy="1238" rx="88" ry="40" fill="${bushFront}" opacity="0.7" />
      </g>
    </g>
  `;
}

function renderVietnamVillageFloor(grade?: ColorGradeId): string {
  const isDusk = grade === 'golden_hour';
  const grassEdge = isDusk ? '#3C502E' : '#538646';
  const dirtMain = isDusk ? '#88684B' : '#A68B69';
  const dirtLight = isDusk ? '#A8825B' : '#C2A784';
  const dirtTrack = isDusk ? '#6D523A' : '#8A7052';

  return `
    <g id="env_vietnam_village_floor">
      <!-- Grass verge top band -->
      <rect x="-320" y="1285" width="1720" height="72" fill="${grassEdge}" />
      <!-- Main warm sunlit dirt village footpath -->
      <path d="M -320 1335 Q 240 1320, 620 1332 T 1420 1324 L 1420 2080 L -320 2080 Z"
            fill="${dirtMain}" stroke="#3B3124" stroke-width="3" />
      <!-- Sunlit center dirt lane -->
      <path d="M -320 1445 Q 320 1425, 720 1442 T 1420 1430 L 1420 1640 Q 740 1665, 220 1638 T -320 1650 Z"
            fill="${dirtLight}" opacity="0.48" />
      <!-- Subtle worn footpath tracks & rustic pebbles -->
      <line x1="-260" y1="1520" x2="1360" y2="1526" stroke="${dirtTrack}" stroke-width="10" opacity="0.32" stroke-linecap="round" />
      <line x1="-260" y1="1580" x2="1360" y2="1574" stroke="${dirtTrack}" stroke-width="7" opacity="0.26" stroke-linecap="round" />

      <!-- Warm dappled sunlight pools on the dirt path -->
      <ellipse cx="260" cy="1535" rx="110" ry="22" fill="#FFF0C4" opacity="0.18" />
      <ellipse cx="640" cy="1555" rx="145" ry="26" fill="#FFF0C4" opacity="0.22" />
      <ellipse cx="940" cy="1510" rx="120" ry="22" fill="#FFF0C4" opacity="0.16" />

      <!-- Foreground lush grass edge at bottom -->
      <path d="M -320 1765 Q 180 1720, 560 1758 T 1420 1735 L 1420 2100 L -320 2100 Z"
            fill="${grassEdge}" opacity="0.88" />
    </g>
  `;
}

/* ============================================================================
 * VIETNAM OLD HOUSE COURTYARD (Matching Vin No Brain ref_max.jpg & hq3.jpg)
 * ============================================================================ */

function renderVietnamOldHouseFar(): string {
  return `
    <g id="env_vietnam_house_far">
      <rect x="-320" y="-260" width="1720" height="2360" fill="#7D673D" />
    </g>
  `;
}

function renderVietnamOldHouseMid(
  renderMode: RenderMode = 'hybrid_svg',
  assetCounter?: { count: number }
): string {
  const wallPatina = '#826C3F';
  const wallDeep = '#6A5631';
  const woodFrame = '#3B2518';
  const woodShutter = '#4E3322';
  const woodHighlight = '#6B4830';

  const extWindow = renderMode === 'hybrid_svg' ? getSvgAsset('old_house_window_mid') : undefined;
  let windowMarkup = '';
  if (extWindow) {
    if (assetCounter) assetCounter.count++;
    windowMarkup = mountSvgAsset(extWindow, {
      socketPos: { x: 540, y: 625 },
      instanceKey: 'old_house_window',
      scaleX: 1.0,
      scaleY: 1.0,
    });
  } else {
    windowMarkup = `
      <!-- Iconic Centered Traditional Wooden Barred Window (Procedural Legacy Fallback) -->
      <g id="old_house_window" transform="translate(540, 625)">
        <rect x="-255" y="-175" width="510" height="370" rx="4" fill="#231910" opacity="0.26" />
        <g transform="translate(-172, 0)">
          <rect x="-92" y="-182" width="92" height="364" fill="${woodShutter}" stroke="#1B120C" stroke-width="4.5" />
          <rect x="-78" y="-164" width="64" height="148" fill="${woodFrame}" stroke="#1B120C" stroke-width="3" />
          <rect x="-78" y="16" width="64" height="148" fill="${woodFrame}" stroke="#1B120C" stroke-width="3" />
          <line x1="-74" y1="-132" x2="-18" y2="-132" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="-74" y1="-102" x2="-18" y2="-102" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="-74" y1="-72" x2="-18" y2="-72" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="-74" y1="-42" x2="-18" y2="-42" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="-74" y1="48" x2="-18" y2="48" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="-74" y1="78" x2="-18" y2="78" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="-74" y1="108" x2="-18" y2="108" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="-74" y1="138" x2="-18" y2="138" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
        </g>
        <g transform="translate(172, 0)">
          <rect x="0" y="-182" width="92" height="364" fill="${woodShutter}" stroke="#1B120C" stroke-width="4.5" />
          <rect x="14" y="-164" width="64" height="148" fill="${woodFrame}" stroke="#1B120C" stroke-width="3" />
          <rect x="14" y="16" width="64" height="148" fill="${woodFrame}" stroke="#1B120C" stroke-width="3" />
          <line x1="18" y1="-132" x2="74" y2="-132" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="18" y1="-102" x2="74" y2="-102" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="18" y1="-72" x2="74" y2="-72" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="18" y1="-42" x2="74" y2="-42" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="18" y1="48" x2="74" y2="48" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="18" y1="78" x2="74" y2="78" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="18" y1="108" x2="74" y2="108" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
          <line x1="18" y1="138" x2="74" y2="138" stroke="${woodHighlight}" stroke-width="3" opacity="0.55" />
        </g>
        <rect x="-156" y="-168" width="312" height="336" fill="#1D1510" />
        <rect x="-140" y="-152" width="280" height="304" fill="#2A1F18" opacity="0.45" />
        <rect x="-112" y="-168" width="14" height="336" fill="${woodShutter}" stroke="#140D09" stroke-width="2.5" />
        <rect x="-56" y="-168" width="14" height="336" fill="${woodShutter}" stroke="#140D09" stroke-width="2.5" />
        <rect x="-7" y="-168" width="14" height="336" fill="${woodShutter}" stroke="#140D09" stroke-width="2.5" />
        <rect x="42" y="-168" width="14" height="336" fill="${woodShutter}" stroke="#140D09" stroke-width="2.5" />
        <rect x="98" y="-168" width="14" height="336" fill="${woodShutter}" stroke="#140D09" stroke-width="2.5" />
        <rect x="-156" y="-8" width="312" height="16" fill="${woodFrame}" stroke="#140D09" stroke-width="2.5" />
        <rect x="-172" y="-184" width="344" height="368" fill="none" stroke="${woodFrame}" stroke-width="26" />
        <rect x="-184" y="-196" width="368" height="392" fill="none" stroke="#18100A" stroke-width="4" />
        <rect x="-192" y="182" width="384" height="22" rx="3" fill="${woodShutter}" stroke="#18100A" stroke-width="4" />
        <line x1="-186" y1="186" x2="186" y2="186" stroke="#C59D6B" stroke-width="2.4" opacity="0.48" />
      </g>
    `;
  }

  return `
    <g id="env_vietnam_house_mid">
      <!-- Weathered Ochre-Yellow Vietnamese Lime Plaster Wall (y = -240..1280) -->
      <rect x="-320" y="-240" width="1720" height="1540" fill="url(#vietnamWallGrad)" />

      <!-- Upper wooden roof eaves beam & shadow -->
      <rect x="-320" y="-240" width="1720" height="390" fill="#2A1C13" opacity="0.82" />
      <rect x="-320" y="135" width="1720" height="38" fill="${woodFrame}" stroke="#19100A" stroke-width="3.5" />
      <rect x="-320" y="173" width="1720" height="68" fill="#1F160E" opacity="0.24" />

      <!-- Organic soft plaster weathering & dampness washes -->
      <defs>
        <radialGradient id="wallPatinaWash" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${wallDeep}" stop-opacity="0.34" />
          <stop offset="65%" stop-color="${wallPatina}" stop-opacity="0.14" />
          <stop offset="100%" stop-color="${wallPatina}" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="tileSunSpot" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FFEBB8" stop-opacity="0.34" />
          <stop offset="60%" stop-color="#FFE09C" stop-opacity="0.16" />
          <stop offset="100%" stop-color="#FFE09C" stop-opacity="0" />
        </radialGradient>
      </defs>
      <g>
        <ellipse cx="145" cy="420" rx="220" ry="165" fill="url(#wallPatinaWash)" />
        <ellipse cx="935" cy="390" rx="235" ry="175" fill="url(#wallPatinaWash)" />
        <ellipse cx="220" cy="1090" rx="280" ry="150" fill="url(#wallPatinaWash)" />
        <ellipse cx="860" cy="1120" rx="290" ry="155" fill="url(#wallPatinaWash)" />
      </g>
      <!-- Subtle vertical plaster aging drips -->
      <path d="M 190 175 Q 198 310, 186 460" fill="none" stroke="${wallDeep}" stroke-width="5" opacity="0.18" stroke-linecap="round" />
      <path d="M 884 175 Q 874 330, 890 480" fill="none" stroke="${wallDeep}" stroke-width="6" opacity="0.2" stroke-linecap="round" />

      <!-- Lower wall concrete plinth / damp skirting strip -->
      <rect x="-320" y="1212" width="1720" height="72" fill="#6F5B39" opacity="0.68" />
      <line x1="-320" y1="1212" x2="1400" y2="1212" stroke="#463721" stroke-width="3" opacity="0.55" />

      ${windowMarkup}

      <!-- Warm Diagonal Afternoon Sunlight Beams across the ochre wall -->
      <polygon points="480,-220 1120,-220 420,1300 -180,1300" fill="url(#vietnamSunShaft)" />
      <polygon points="840,-220 1320,-220 920,1300 440,1300" fill="url(#vietnamSunShaft)" opacity="0.65" />
    </g>
  `;
}

function renderVietnamOldHouseFloor(
  renderMode: RenderMode = 'hybrid_svg',
  assetCounter?: { count: number }
): string {
  // True 1-point perspective red terracotta courtyard tiles (Gạch Tàu Đỏ)
  const vpX = 540;
  const vpY = 820;
  const topY = 1272;
  const botY = 2080;

  const tileLines: string[] = [];
  for (let i = -8; i <= 8; i++) {
    const bottomX = vpX + i * 175;
    const t = (topY - vpY) / (botY - vpY);
    const topX = vpX + (bottomX - vpX) * t;
    tileLines.push(
      `<polygon points="${f(topX - 1.4)},${f(topY)} ${f(topX + 1.4)},${f(topY)} ${f(bottomX + 1.7)},${f(botY)} ${f(bottomX - 1.7)},${f(botY)}" fill="#4D2620" opacity="0.62" />`
    );
  }
  const rowYs = [1316, 1368, 1430, 1502, 1588, 1690, 1812, 1958];
  for (const ry of rowYs) {
    tileLines.push(
      `<rect x="-320" y="${f(ry - 1.5)}" width="1720" height="3.0" fill="#4D2620" opacity="0.58" />`
    );
  }

  const extBench = renderMode === 'hybrid_svg' ? getSvgAsset('old_house_bench') : undefined;
  let benchMarkup = '';
  if (extBench) {
    if (assetCounter) assetCounter.count++;
    benchMarkup = mountSvgAsset(extBench, {
      socketPos: { x: 540, y: 1456 },
      instanceKey: 'old_house_bench',
      scaleX: 1.0,
      scaleY: 1.0,
    });
  } else {
    benchMarkup = `
      <g id="vietnam_wooden_bench">
        <ellipse cx="540" cy="1456" rx="345" ry="20" fill="#2A1410" opacity="0.46" />
        <rect x="242" y="1334" width="24" height="118" fill="#3B2518" stroke="#180F0A" stroke-width="3.5" />
        <rect x="814" y="1334" width="24" height="118" fill="#3B2518" stroke="#180F0A" stroke-width="3.5" />
        <rect x="276" y="1334" width="18" height="102" fill="#2A1A10" stroke="#180F0A" stroke-width="3" />
        <rect x="786" y="1334" width="18" height="102" fill="#2A1A10" stroke="#180F0A" stroke-width="3" />
        <rect x="260" y="1398" width="560" height="14" fill="#352014" stroke="#180F0A" stroke-width="3" />
        <polygon points="212,1292 868,1292 886,1324 194,1324"
                 fill="#64412B" stroke="#180F0A" stroke-width="4" stroke-linejoin="round" />
        <rect x="230" y="1305" width="620" height="2.2" fill="#8C5E40" opacity="0.45" />
        <ellipse cx="560" cy="1308" rx="180" ry="8" fill="#E3B376" opacity="0.18" />
        <rect x="194" y="1324" width="692" height="19" rx="2" fill="#4B301F" stroke="#180F0A" stroke-width="3.8" />
      </g>
    `;
  }

  return `
    <g id="env_vietnam_house_floor">
      <!-- Terracotta Courtyard Base -->
      <rect x="-320" y="${topY}" width="1720" height="${botY - topY}" fill="#974F41" />
      <rect x="-320" y="${topY}" width="1720" height="75" fill="#5C2D25" opacity="0.28" />
      <ellipse cx="540" cy="1560" rx="540" ry="210" fill="#BA6853" opacity="0.34" />
      ${tileLines.join('')}

      <!-- Soft Warm Sunlit Dappled Light Spots across Courtyard Tiles -->
      <g>
        <ellipse cx="220" cy="1510" rx="88" ry="28" fill="url(#tileSunSpot)" />
        <ellipse cx="385" cy="1615" rx="115" ry="34" fill="url(#tileSunSpot)" />
        <ellipse cx="690" cy="1540" rx="130" ry="38" fill="url(#tileSunSpot)" />
        <ellipse cx="860" cy="1645" rx="105" ry="32" fill="url(#tileSunSpot)" />
        <ellipse cx="520" cy="1720" rx="140" ry="42" fill="url(#tileSunSpot)" />
        <ellipse cx="290" cy="1765" rx="95" ry="28" fill="url(#tileSunSpot)" />
      </g>

      <!-- Wall-to-floor crisp meeting seam -->
      <rect x="-320" y="${f(topY - 2.5)}" width="1720" height="5" fill="#351C15" />

      ${benchMarkup}
    </g>
  `;
}

/* ============================================================================
 * BREAD MAN STORYTELLING ENVIRONMENTS (Bakery, Night Alley, Tenement, Hospital)
 * ============================================================================ */

function renderBakeryFar(): string {
  return `
    <g id="env_bakery_far">
      <rect x="-320" y="-260" width="1720" height="1640" fill="#2A1C12" />
    </g>
  `;
}

function renderBakeryMid(renderMode: RenderMode = 'hybrid_svg', assetCounter?: { count: number }): string {
  const ext = renderMode === 'hybrid_svg' ? getSvgAsset('bakery_interior_mid') : undefined;
  if (ext) {
    if (assetCounter) assetCounter.count++;
    return `
      <g id="env_bakery_mid">
        <rect x="-320" y="-260" width="1720" height="1560" fill="#3E2A1D" />
        ${mountSvgAsset(ext, {
          socketPos: { x: 540, y: 1272 },
          instanceKey: 'bakery_interior_mid',
          scaleX: 1.0,
          scaleY: 1.0,
        })}
      </g>
    `;
  }
  return `
    <g id="env_bakery_mid">
      <rect x="-320" y="-260" width="1720" height="1560" fill="#4A3221" />
      <rect x="420" y="340" width="600" height="420" rx="8" fill="#3A2516" stroke="#180F09" stroke-width="6" />
      <circle cx="940" cy="240" r="68" fill="#F5EBD6" stroke="#24160C" stroke-width="8" />
    </g>
  `;
}

function renderBakeryFloor(): string {
  const topY = 1272;
  const botY = 2080;
  const vpX = 540;
  const vpY = 820;
  const grout: string[] = [];
  for (let i = -7; i <= 7; i++) {
    const bottomX = vpX + i * 185;
    const t = (topY - vpY) / (botY - vpY);
    const topX = vpX + (bottomX - vpX) * t;
    grout.push(
      `<polygon points="${f(topX - 1.3)},${f(topY)} ${f(topX + 1.3)},${f(topY)} ${f(bottomX + 1.6)},${f(botY)} ${f(bottomX - 1.6)},${f(botY)}" fill="#291910" opacity="0.52" />`
    );
  }
  for (const ry of [1320, 1380, 1452, 1538, 1640, 1765, 1920]) {
    grout.push(`<rect x="-320" y="${f(ry - 1.5)}" width="1720" height="3" fill="#291910" opacity="0.48" />`);
  }
  return `
    <g id="env_bakery_floor">
      <rect x="-320" y="${topY}" width="1720" height="${botY - topY}" fill="#62422E" />
      <ellipse cx="540" cy="1510" rx="520" ry="200" fill="#A67245" opacity="0.28" />
      ${grout.join('')}
      <rect x="-320" y="${f(topY - 3)}" width="1720" height="6" fill="#21130A" />
    </g>
  `;
}

function renderBakeryCounter(): string {
  return `
    <g id="env_bakery_counter">
      <ellipse cx="540" cy="1552" rx="154" ry="20" fill="#140B06" opacity="0.48" />
      <!-- Warm wooden shop counter body -->
      <rect x="406" y="1364" width="268" height="182" rx="6" fill="#5A3822" stroke="#180F0A" stroke-width="5" />
      <rect x="424" y="1384" width="232" height="142" rx="4" fill="#4B2E1B" stroke="#180F0A" stroke-width="3.2" />
      <!-- Glass bread display vitrine top -->
      <polygon points="410,1322 670,1322 684,1366 396,1366" fill="#8A5A37" stroke="#180F0A" stroke-width="4.5" stroke-linejoin="round" />
      <!-- Warm bakery countertop sheen -->
      <ellipse cx="540" cy="1344" rx="112" ry="12" fill="#F2C88B" opacity="0.24" />
      <!-- Small wooden bread tray with 2 golden loaves on counter -->
      <ellipse cx="502" cy="1338" rx="34" ry="13" fill="#DF983E" stroke="#180F0A" stroke-width="3" />
      <ellipse cx="576" cy="1338" rx="34" ry="13" fill="#E8A64A" stroke="#180F0A" stroke-width="3" />
    </g>
  `;
}

function renderAlleyNightFar(grade?: ColorGradeId): string {
  const isWarm = grade === 'golden_hour' || grade === 'warm_nostalgia';
  const topCol = isWarm ? '#23203A' : '#0B1224';
  const midCol = isWarm ? '#56414C' : '#18243E';
  const botCol = isWarm ? '#A67252' : '#2D3C58';
  return `
    <g id="env_alley_far">
      <defs>
        <linearGradient id="alleySkyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${topCol}" />
          <stop offset="56%" stop-color="${midCol}" />
          <stop offset="100%" stop-color="${botCol}" />
        </linearGradient>
      </defs>
      <rect x="-320" y="-260" width="1720" height="1560" fill="url(#alleySkyGrad)" />
      <!-- Soft crescent moon / evening glow -->
      <circle cx="860" cy="240" r="95" fill="${isWarm ? '#FFD999' : '#B9D4F5'}" opacity="0.14" />
      <circle cx="860" cy="240" r="34" fill="${isWarm ? '#FFF2CC' : '#EBF4FF'}" opacity="0.86" />
      <!-- Far dark neighborhood rooftops -->
      <rect x="-260" y="640" width="260" height="660" fill="#131B2E" />
      <rect x="20" y="540" width="230" height="760" fill="#172036" />
      <rect x="270" y="610" width="240" height="690" fill="#131B2E" />
      <rect x="530" y="510" width="260" height="790" fill="#182238" />
      <rect x="810" y="590" width="280" height="710" fill="#131B2E" />
      <rect x="1110" y="550" width="240" height="750" fill="#172036" />
    </g>
  `;
}

function renderAlleyNightMid(timeSec: number, grade?: ColorGradeId): string {
  const isWarm = grade === 'golden_hour' || grade === 'warm_nostalgia';
  const flicker = 0.94 + Math.sin(timeSec * 3.1) * 0.04;
  return `
    <g id="env_alley_mid">
      <defs>
        <radialGradient id="streetLampCone" cx="50%" cy="35%" r="60%">
          <stop offset="0%" stop-color="#FFE7A8" stop-opacity="${f(0.55 * flicker)}" />
          <stop offset="50%" stop-color="#F2AC52" stop-opacity="${f(0.2 * flicker)}" />
          <stop offset="100%" stop-color="#F2AC52" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Neighborhood Townhouses along Night Lane -->
      <rect x="-120" y="540" width="350" height="740" fill="#23293A" stroke="#111520" stroke-width="5" />
      <rect x="240" y="470" width="320" height="810" fill="#2B3042" stroke="#111520" stroke-width="5" />
      <rect x="570" y="560" width="300" height="720" fill="#242938" stroke="#111520" stroke-width="5" />
      <rect x="880" y="490" width="340" height="790" fill="#292F40" stroke="#111520" stroke-width="5" />

      <!-- Glowing Warm Neighborhood Windows & Bakery Awning on Left -->
      <rect x="292" y="565" width="76" height="96" rx="4" fill="#F0BA65" opacity="0.82" stroke="#141824" stroke-width="4" />
      <rect x="412" y="565" width="76" height="96" rx="4" fill="#1E2230" stroke="#141824" stroke-width="4" />
      <rect x="640" y="650" width="84" height="102" rx="4" fill="#E5AE58" opacity="0.72" stroke="#141824" stroke-width="4" />
      <rect x="942" y="595" width="82" height="98" rx="4" fill="#F0BA65" opacity="0.78" stroke="#141824" stroke-width="4" />

      <!-- Overhead Vietnamese Street Utility Wires -->
      <path d="M -140 500 Q 540 560, 1220 492" fill="none" stroke="#11141E" stroke-width="3.2" />
      <path d="M -140 524 Q 540 594, 1220 522" fill="none" stroke="#11141E" stroke-width="2.6" opacity="0.82" />

      <!-- Vintage Curved Streetlamp Left & Right -->
      <g transform="translate(185 450)">
        <rect x="-7" y="0" width="14" height="835" fill="#1A1F2B" />
        <path d="M 0 12 Q 56 -12, 84 18" fill="none" stroke="#1A1F2B" stroke-width="9" stroke-linecap="round" />
        <ellipse cx="86" cy="24" rx="20" ry="8" fill="#FFF3C8" />
        <circle cx="86" cy="70" r="240" fill="url(#streetLampCone)" />
        <polygon points="56,28 116,28 240,840 -68,840" fill="#FFE199" opacity="${isWarm ? '0.13' : '0.09'}" />
      </g>

      <g transform="translate(885 430)">
        <rect x="-7" y="0" width="14" height="855" fill="#1A1F2B" />
        <path d="M 0 12 Q -56 -12, -84 18" fill="none" stroke="#1A1F2B" stroke-width="9" stroke-linecap="round" />
        <ellipse cx="-86" cy="24" rx="20" ry="8" fill="#FFF3C8" />
        <circle cx="-86" cy="70" r="250" fill="url(#streetLampCone)" />
        <polygon points="-116,28 -56,28 68,860 -240,860" fill="#FFE199" opacity="${isWarm ? '0.14' : '0.09'}" />
      </g>
    </g>
  `;
}

function renderAlleyNightFloor(grade?: ColorGradeId): string {
  const isWarm = grade === 'golden_hour' || grade === 'warm_nostalgia';
  return `
    <g id="env_alley_floor">
      <!-- Sidewalk curb -->
      <rect x="-320" y="1240" width="1720" height="58" fill="#3B4150" />
      <rect x="-320" y="1294" width="1720" height="12" fill="#202530" />
      <!-- Wet Asphalt Night Street -->
      <rect x="-320" y="1306" width="1720" height="780" fill="${isWarm ? '#34333C' : '#252A36'}" />
      <!-- Golden streetlamp reflections shimmering on wet asphalt -->
      <ellipse cx="270" cy="1530" rx="230" ry="48" fill="#F2B863" opacity="${isWarm ? '0.26' : '0.19'}" />
      <ellipse cx="790" cy="1540" rx="250" ry="54" fill="#F2B863" opacity="${isWarm ? '0.28' : '0.21'}" />
      <ellipse cx="520" cy="1685" rx="190" ry="26" fill="#A6C8F0" opacity="0.11" />
      <!-- Dashed faded street center markings -->
      <rect x="40" y="1596" width="130" height="10" rx="4" fill="#9FA7B8" opacity="0.22" />
      <rect x="330" y="1596" width="130" height="10" rx="4" fill="#9FA7B8" opacity="0.22" />
      <rect x="620" y="1596" width="130" height="10" rx="4" fill="#9FA7B8" opacity="0.22" />
      <rect x="910" y="1596" width="130" height="10" rx="4" fill="#9FA7B8" opacity="0.22" />
    </g>
  `;
}

function renderTenementFar(grade?: ColorGradeId): string {
  const isFlashback = grade === 'warm_nostalgia';
  return `
    <g id="env_tenement_far">
      <rect x="-320" y="-260" width="1720" height="1560" fill="${isFlashback ? '#47372B' : '#161D2E'}" />
      <circle cx="240" cy="190" r="140" fill="${isFlashback ? '#F5C47B' : '#8BA9D1'}" opacity="0.14" />
    </g>
  `;
}

function renderTenementMid(renderMode: RenderMode = 'hybrid_svg', assetCounter?: { count: number }): string {
  const ext = renderMode === 'hybrid_svg' ? getSvgAsset('tenement_facade_mid') : undefined;
  if (ext) {
    if (assetCounter) assetCounter.count++;
    return `
      <g id="env_tenement_mid">
        ${mountSvgAsset(ext, {
          socketPos: { x: 540, y: 1272 },
          instanceKey: 'tenement_facade_mid',
          scaleX: 1.0,
          scaleY: 1.0,
        })}
      </g>
    `;
  }
  return `
    <g id="env_tenement_mid">
      <rect x="20" y="150" width="1040" height="1140" fill="#5D5347" stroke="#181410" stroke-width="6" />
      <rect x="440" y="720" width="220" height="550" fill="#261F19" stroke="#16120E" stroke-width="6" />
    </g>
  `;
}

function renderTenementFloor(): string {
  return `
    <g id="env_tenement_floor">
      <rect x="-320" y="1272" width="1720" height="820" fill="#4B443D" />
      <rect x="-320" y="1270" width="1720" height="6" fill="#231E1A" />
      <!-- Warm porch bulb pool illuminating the courtyard center -->
      <ellipse cx="540" cy="1510" rx="440" ry="165" fill="#F2B963" opacity="0.22" />
      <!-- Weathered concrete courtyard expansion joints -->
      <rect x="-320" y="1430" width="1720" height="3" fill="#2E2924" opacity="0.45" />
      <rect x="-320" y="1620" width="1720" height="3" fill="#2E2924" opacity="0.42" />
      <polygon points="340,1272 343,1272 230,2080 226,2080" fill="#2E2924" opacity="0.42" />
      <polygon points="740,1272 743,1272 860,2080 856,2080" fill="#2E2924" opacity="0.42" />
    </g>
  `;
}

function renderHospitalFar(): string {
  return `
    <g id="env_hospital_far">
      <rect x="-320" y="-260" width="1720" height="1560" fill="#6F8692" />
    </g>
  `;
}

function renderHospitalMid(renderMode: RenderMode = 'hybrid_svg', assetCounter?: { count: number }): string {
  const ext = renderMode === 'hybrid_svg' ? getSvgAsset('hospital_room_mid') : undefined;
  if (ext) {
    if (assetCounter) assetCounter.count++;
    return `
      <g id="env_hospital_mid">
        <rect x="-320" y="-260" width="1720" height="1560" fill="#768D99" />
        ${mountSvgAsset(ext, {
          socketPos: { x: 540, y: 1272 },
          instanceKey: 'hospital_room_mid',
          scaleX: 1.0,
          scaleY: 1.0,
        })}
      </g>
    `;
  }
  return `
    <g id="env_hospital_mid">
      <rect x="-320" y="-260" width="1720" height="1560" fill="#7D94A0" />
      <rect x="480" y="240" width="520" height="420" fill="#293854" stroke="#223038" stroke-width="10" />
    </g>
  `;
}

function renderHospitalFloorAndBed(): string {
  return `
    <g id="env_hospital_floor">
      <rect x="-320" y="1272" width="1720" height="820" fill="#52646E" />
      <rect x="-320" y="1270" width="1720" height="6" fill="#2E3B42" />
      <!-- Hospital Bed Frame & Pillow (behind resting patient) -->
      <ellipse cx="470" cy="1610" rx="340" ry="30" fill="#1B252B" opacity="0.45" />
      <!-- Metal headboard -->
      <rect x="148" y="1140" width="22" height="460" rx="6" fill="#B5C7D0" stroke="#1E282E" stroke-width="4.5" />
      <rect x="170" y="1180" width="76" height="16" rx="4" fill="#9BB0BB" stroke="#1E282E" stroke-width="3.5" />
      <!-- Soft plump white hospital pillow propped at headboard -->
      <path d="M 176 1165 Q 258 1130, 326 1198 Q 348 1266, 294 1336 L 176 1336 Z"
            fill="#F5F8FA" stroke="#1E282E" stroke-width="4.5" stroke-linejoin="round" />
      <!-- Mattress base -->
      <rect x="168" y="1332" width="600" height="128" rx="14" fill="#DCE7ED" stroke="#1E282E" stroke-width="5" />
      <!-- Bed steel frame & footboard -->
      <rect x="156" y="1442" width="626" height="32" rx="6" fill="#95ABB7" stroke="#1E282E" stroke-width="4.5" />
      <rect x="758" y="1296" width="22" height="304" rx="6" fill="#B5C7D0" stroke="#1E282E" stroke-width="4.5" />
    </g>
  `;
}

export function renderHospitalBlanketForeground(envId: EnvironmentId): string {
  if (envId !== 'hospital_room_window') return '';
  return `
    <g id="env_hospital_blanket_fg">
      <!-- Crisp folded white-teal hospital blanket tucked warmly over patient's lower torso -->
      <path d="M 192 1324 Q 440 1280, 756 1332 L 756 1446 L 176 1446 L 176 1352 Z"
            fill="#E7F1F6" stroke="#1E282E" stroke-width="4.8" stroke-linejoin="round" />
      <!-- Folded lapel cuff on blanket -->
      <path d="M 194 1326 Q 315 1358, 468 1328" fill="none" stroke="#9EB9C7" stroke-width="4.5" stroke-linecap="round" />
      <path d="M 480 1324 Q 610 1344, 742 1334" fill="none" stroke="#B6CDD9" stroke-width="3.5" stroke-linecap="round" />
      <!-- Bed safety side rail -->
      <rect x="292" y="1394" width="380" height="12" rx="5" fill="#C4D4DC" stroke="#1E282E" stroke-width="3.5" />
    </g>
  `;
}

/* ============================================================================
 * PUBLIC MULTI-DEPTH LAYER DISPATCHERS
 * ============================================================================ */

/**
 * Layer Z = 0.34: Far Sky / Horizon / City Skyline
 */
export function renderEnvironmentFar(envId: EnvironmentId, timeSec: number, grade?: ColorGradeId): string {
  if (envId === 'vietnam_village_path') return renderVietnamVillageFar(timeSec, grade);
  if (envId === 'vietnam_old_house') return renderVietnamOldHouseFar();
  if (envId === 'bakery_shop_night') return renderBakeryFar();
  if (envId === 'alley_night_street') return renderAlleyNightFar(grade);
  if (envId === 'old_tenement_courtyard') return renderTenementFar(grade);
  if (envId === 'hospital_room_window') return renderHospitalFar();

  const p = getPalette(envId);
  const rand = seededRandom(4207);

  // Far buildings silhouette (Café / Studio)
  const farBuildings: string[] = [];
  let bx = -140;
  while (bx < 1240) {
    const bw = 65 + rand() * 85;
    const bh = 220 + rand() * 340;
    const by = 980 - bh;
    farBuildings.push(
      `<rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh + 120)}" fill="${p.cityFar}" />`
    );
    const cols = Math.floor(bw / 22);
    const rows = Math.floor(bh / 32);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() > 0.68) {
          const wx = bx + 10 + c * 20;
          const wy = by + 16 + r * 28;
          const warm = rand() > 0.3 ? '#FFD088' : '#8DB7E8';
          const op = 0.22 + rand() * 0.45;
          farBuildings.push(
            `<rect x="${f(wx)}" y="${f(wy)}" width="9" height="14" rx="1.2" fill="${warm}" opacity="${f(op)}" />`
          );
        }
      }
    }
    bx += bw + 6 + rand() * 16;
  }

  const bokeh: string[] = [];
  for (let i = 0; i < 14; i++) {
    const cx = -40 + rand() * 1160;
    const cy = 620 + rand() * 320;
    const r = 14 + rand() * 34;
    const shimmer = 0.16 + 0.08 * Math.sin(timeSec * 1.4 + i * 1.7);
    const color = i % 3 === 0 ? '#FFB86B' : i % 3 === 1 ? '#FF876B' : '#85B8F2';
    bokeh.push(
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 1.5)}" fill="${color}" opacity="${f(shimmer * 0.35)}" />` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${color}" opacity="${f(shimmer * 0.72)}" />` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.55)}" fill="#FFF3DC" opacity="${f(shimmer * 0.55)}" />`
    );
  }

  return `
    <g id="env_far_skyline">
      <rect x="-260" y="-220" width="1600" height="1500" fill="url(#skyGrad_${envId})" />
      <ellipse cx="540" cy="860" rx="680" ry="260" fill="${p.skyBottom}" opacity="0.45" />
      ${farBuildings.join('')}
      <g>${bokeh.join('')}</g>
    </g>
  `;
}

/**
 * Layer Z = 0.72: Midground Architecture / Cottage & Bamboo / Old House Wall & Window / Café Interior
 */
export function renderEnvironmentMid(
  envId: EnvironmentId,
  timeSec: number,
  grade?: ColorGradeId,
  renderMode: RenderMode = 'hybrid_svg',
  assetCounter?: { count: number }
): string {
  if (envId === 'vietnam_village_path') return renderVietnamVillageMid(timeSec, grade, renderMode, assetCounter);
  if (envId === 'vietnam_old_house') return renderVietnamOldHouseMid(renderMode, assetCounter);
  if (envId === 'bakery_shop_night') return renderBakeryMid(renderMode, assetCounter);
  if (envId === 'alley_night_street') return renderAlleyNightMid(timeSec, grade);
  if (envId === 'old_tenement_courtyard') return renderTenementMid(renderMode, assetCounter);
  if (envId === 'hospital_room_window') return renderHospitalMid(renderMode, assetCounter);

  const p = getPalette(envId);
  const rand = seededRandom(8891);

  const drops: string[] = [];
  for (let i = 0; i < 36; i++) {
    const dx = 110 + rand() * 860;
    const baseY = 270 + rand() * 720;
    const dy = 270 + ((baseY - 270 + timeSec * (4 + rand() * 8)) % 730);
    const r = 1.6 + rand() * 2.6;
    drops.push(
      `<ellipse cx="${f(dx)}" cy="${f(dy)}" rx="${f(r * 0.72)}" ry="${f(r * 1.55)}" fill="#D8ECFF" opacity="${f(0.16 + rand() * 0.22)}" />`
    );
  }

  const sway1 = Math.sin(timeSec * 0.85) * 1.1;
  const sway2 = Math.sin(timeSec * 0.85 + 1.4) * 1.0;

  return `
    <g id="env_mid_interior">
      <rect x="-260" y="-240" width="1600" height="490" fill="${p.wallTop}" />
      <rect x="-200" y="95" width="1480" height="32" fill="${p.woodDark}" stroke="#120E0E" stroke-width="2" />
      <rect x="-200" y="218" width="1480" height="28" fill="${p.woodMid}" stroke="#120E0E" stroke-width="2.5" />

      <rect x="-260" y="240" width="356" height="920" fill="${p.wallBottom}" />
      <rect x="984" y="240" width="356" height="920" fill="${p.wallBottom}" />

      <rect x="96" y="246" width="888" height="780" fill="#111C2D" opacity="0.22" />
      <g>${drops.join('')}</g>

      <g stroke="#18171E" fill="none">
        <rect x="96" y="246" width="888" height="780" stroke-width="14" />
        <line x1="392" y1="246" x2="392" y2="1026" stroke-width="10" />
        <line x1="688" y1="246" x2="688" y2="1026" stroke-width="10" />
        <line x1="96" y1="490" x2="984" y2="490" stroke-width="9" />
      </g>
      <line x1="104" y1="496" x2="976" y2="496" stroke="${p.lampGlow}" stroke-width="2" opacity="0.16" />

      <g transform="translate(244, 386)">
        <line x1="-42" y1="-138" x2="-42" y2="-28" stroke="#1E1D26" stroke-width="2.5" />
        <line x1="42" y1="-138" x2="42" y2="-28" stroke="#1E1D26" stroke-width="2.5" />
        <rect x="-86" y="-40" width="172" height="78" rx="16" fill="${p.neonColor}" opacity="0.11" />
        <rect x="-78" y="-32" width="156" height="62" rx="10" fill="#17141C" stroke="${p.neonColor}" stroke-width="3" />
        <text x="0" y="9" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-weight="700" font-size="28" letter-spacing="6"
              fill="${p.neonColor}" opacity="0.94">OPEN</text>
      </g>

      <g transform="translate(822, 540)">
        <rect x="-64" y="0" width="240" height="14" rx="3" fill="${p.woodMid}" stroke="#141010" stroke-width="2.5" />
        <rect x="-42" y="-36" width="28" height="36" rx="4" fill="#D5C8B8" stroke="#181822" stroke-width="2.2" />
        <rect x="0" y="-48" width="34" height="48" rx="6" fill="#465E6E" stroke="#181822" stroke-width="2.2" />
        <rect x="46" y="-32" width="26" height="32" rx="4" fill="#C47D4E" stroke="#181822" stroke-width="2.2" />
        <ellipse cx="102" cy="-22" rx="16" ry="22" fill="#3B5B46" stroke="#181822" stroke-width="2.2" />
        <rect x="-64" y="108" width="240" height="14" rx="3" fill="${p.woodMid}" stroke="#141010" stroke-width="2.5" />
        <rect x="-34" y="64" width="38" height="44" rx="5" fill="#2E3645" stroke="#181822" stroke-width="2.2" />
        <rect x="18" y="76" width="26" height="32" rx="4" fill="#E3D7C5" stroke="#181822" stroke-width="2.2" />
        <rect x="56" y="70" width="24" height="38" rx="4" fill="#8C513A" stroke="#181822" stroke-width="2.2" />
      </g>

      <g transform="translate(22, 515)">
        <rect x="-60" y="0" width="118" height="170" rx="5" fill="#1C2026" stroke="${p.woodMid}" stroke-width="8" />
        <line x1="-40" y1="36" x2="36" y2="36" stroke="#D8CEBC" stroke-width="3" opacity="0.55" stroke-linecap="round" />
        <line x1="-40" y1="62" x2="22" y2="62" stroke="#D8CEBC" stroke-width="2.5" opacity="0.38" stroke-linecap="round" />
        <line x1="-40" y1="84" x2="30" y2="84" stroke="#D8CEBC" stroke-width="2.5" opacity="0.38" stroke-linecap="round" />
        <line x1="-40" y1="106" x2="14" y2="106" stroke="#D8CEBC" stroke-width="2.5" opacity="0.32" stroke-linecap="round" />
        <line x1="-40" y1="134" x2="28" y2="134" stroke="${p.lampGlow}" stroke-width="2.8" opacity="0.48" stroke-linecap="round" />
      </g>

      <rect x="-260" y="1018" width="1600" height="145" fill="${p.woodDark}" />
      <line x1="-260" y1="1020" x2="1340" y2="1020" stroke="#120E0E" stroke-width="4" />

      <g transform="translate(390, 220) rotate(${f(sway1)})">
        <line x1="0" y1="-220" x2="0" y2="236" stroke="#1A181E" stroke-width="4" />
        <path d="M -52 276 C -48 232, 48 232, 52 276 Z" fill="#2A262D" stroke="#121116" stroke-width="3" />
        <path d="M -46 276 C -36 244, 36 244, 46 276 Z" fill="#C48B45" opacity="0.88" />
        <ellipse cx="0" cy="276" rx="46" ry="10" fill="${p.lampGlow}" />
        <circle cx="0" cy="274" r="14" fill="#FFF7DF" />
      </g>

      <g transform="translate(700, 220) rotate(${f(sway2)})">
        <line x1="0" y1="-220" x2="0" y2="210" stroke="#1A181E" stroke-width="4" />
        <path d="M -52 250 C -48 206, 48 206, 52 250 Z" fill="#2A262D" stroke="#121116" stroke-width="3" />
        <path d="M -46 250 C -36 218, 36 218, 46 250 Z" fill="#C48B45" opacity="0.88" />
        <ellipse cx="0" cy="250" rx="46" ry="10" fill="${p.lampGlow}" />
        <circle cx="0" cy="248" r="14" fill="#FFF7DF" />
      </g>
    </g>
  `;
}

/**
 * Layer Z = 1.0 (Ground Plane): Perspective Floor & Grounded Set Furniture
 */
export function renderEnvironmentFloorAndStool(
  envId: EnvironmentId,
  stoolX = 335,
  floorY = 1485,
  grade?: ColorGradeId,
  renderMode: RenderMode = 'hybrid_svg',
  assetCounter?: { count: number }
): string {
  if (envId === 'vietnam_village_path') return renderVietnamVillageFloor(grade);
  if (envId === 'vietnam_old_house') return renderVietnamOldHouseFloor(renderMode, assetCounter);
  if (envId === 'bakery_shop_night') return renderBakeryFloor();
  if (envId === 'alley_night_street') return renderAlleyNightFloor(grade);
  if (envId === 'old_tenement_courtyard') return renderTenementFloor();
  if (envId === 'hospital_room_window') return renderHospitalFloorAndBed();

  const p = getPalette(envId);

  const vpX = 540;
  const vpY = 920;
  const horizonFloorY = 1150;
  const floorLines: string[] = [];

  for (let i = -6; i <= 6; i++) {
    const bottomX = vpX + i * 210;
    const t = (horizonFloorY - vpY) / (2050 - vpY);
    const topX = vpX + (bottomX - vpX) * t;
    floorLines.push(
      `<line x1="${f(topX)}" y1="${f(horizonFloorY)}" x2="${f(bottomX)}" y2="2050" stroke="#0C0D12" stroke-width="2.5" opacity="0.52" />`
    );
  }
  const rowYs = [1210, 1280, 1365, 1465, 1585, 1730, 1900];
  for (const ry of rowYs) {
    floorLines.push(
      `<line x1="-260" y1="${f(ry)}" x2="1340" y2="${f(ry)}" stroke="#0C0D12" stroke-width="2.5" opacity="0.48" />`
    );
  }

  return `
    <g id="env_floor_and_furniture">
      <rect x="-260" y="1145" width="1600" height="940" fill="${p.floorBase}" />
      <ellipse cx="540" cy="1510" rx="520" ry="220" fill="url(#floorLightPool)" />
      ${floorLines.join('')}

      <g id="bar_stool">
        <ellipse cx="${f(stoolX)}" cy="${f(floorY + 6)}" rx="82" ry="18" fill="#07080D" opacity="0.55" />
        <line x1="${f(stoolX - 42)}" y1="1224" x2="${f(stoolX - 62)}" y2="${f(floorY)}" stroke="#16171E" stroke-width="11" stroke-linecap="round" />
        <line x1="${f(stoolX + 42)}" y1="1224" x2="${f(stoolX + 62)}" y2="${f(floorY)}" stroke="#16171E" stroke-width="11" stroke-linecap="round" />
        <line x1="${f(stoolX - 24)}" y1="1224" x2="${f(stoolX - 36)}" y2="${f(floorY - 12)}" stroke="#252734" stroke-width="9" stroke-linecap="round" />
        <line x1="${f(stoolX + 24)}" y1="1224" x2="${f(stoolX + 36)}" y2="${f(floorY - 12)}" stroke="#252734" stroke-width="9" stroke-linecap="round" />
        <rect x="${f(stoolX - 58)}" y="1394" width="116" height="10" rx="5" fill="#9E7440" stroke="#14141B" stroke-width="2.5" />
        <rect x="${f(stoolX - 66)}" y="1210" width="132" height="22" rx="9" fill="${p.woodMid}" stroke="#14141B" stroke-width="3.2" />
        <rect x="${f(stoolX - 62)}" y="1202" width="124" height="14" rx="7" fill="#5D372C" stroke="#14141B" stroke-width="2.8" />
        <line x1="${f(stoolX - 46)}" y1="1206" x2="${f(stoolX + 46)}" y2="1206" stroke="${p.lampGlow}" stroke-width="2" opacity="0.28" stroke-linecap="round" />
      </g>
    </g>
  `;
}

/**
 * Café Bistro Oak Counter (only rendered in Café/Loft scenes)
 */
export function renderCounterForeground(envId: EnvironmentId): string {
  if (envId === 'bakery_shop_night') return renderBakeryCounter();
  if (isVietnamEnvironment(envId)) return '';

  const p = getPalette(envId);
  const leftX = 398;
  const rightX = 682;
  const topBackY = 1068;
  const topFrontY = 1114;
  const floorY = 1488;
  const cx = 540;

  return `
    <g id="env_oak_counter">
      <ellipse cx="${cx}" cy="${floorY + 6}" rx="122" ry="20" fill="#06070B" opacity="0.58" />
      <path d="M ${cx - 88} ${floorY} C ${cx - 84} ${floorY - 22}, ${cx - 34} ${floorY - 26}, ${cx - 24} ${floorY - 38}
               L ${cx + 24} ${floorY - 38} C ${cx + 34} ${floorY - 26}, ${cx + 84} ${floorY - 22}, ${cx + 88} ${floorY} Z"
            fill="#1D1F28" stroke="#101118" stroke-width="3.2" stroke-linejoin="round" />
      <rect x="${cx - 92}" y="${floorY - 5}" width="184" height="9" rx="4" fill="#9A7240" stroke="#101118" stroke-width="2.4" />
      <rect x="${cx - 18}" y="${topFrontY + 18}" width="36" height="${floorY - topFrontY - 52}"
            fill="#232631" stroke="#101118" stroke-width="3.2" />
      <line x1="${cx + 7}" y1="${topFrontY + 24}" x2="${cx + 7}" y2="${floorY - 40}" stroke="#4E556B" stroke-width="3" opacity="0.45" />
      <path d="M ${leftX + 54} ${topFrontY + 20} L ${rightX - 54} ${topFrontY + 20} L ${cx + 42} ${topFrontY + 46} L ${cx - 42} ${topFrontY + 46} Z"
            fill="${p.woodDark}" stroke="#120E0E" stroke-width="3" stroke-linejoin="round" />
      <polygon points="${leftX + 14},${topBackY} ${rightX - 14},${topBackY} ${rightX + 8},${topFrontY} ${leftX - 8},${topFrontY}"
               fill="${p.woodTop}" stroke="#141010" stroke-width="3.4" stroke-linejoin="round" />
      <ellipse cx="${cx}" cy="1090" rx="112" ry="17" fill="${p.lampGlow}" opacity="0.24" />
      <line x1="${leftX + 34}" y1="1082" x2="${rightX - 40}" y2="1082" stroke="${p.woodHighlight}" stroke-width="1.8" opacity="0.34" />
      <line x1="${leftX + 16}" y1="1098" x2="${rightX - 18}" y2="1098" stroke="${p.woodHighlight}" stroke-width="1.6" opacity="0.26" />
      <rect x="${leftX - 8}" y="${topFrontY}" width="${rightX - leftX + 16}" height="21" rx="3"
            fill="${p.woodMid}" stroke="#141010" stroke-width="3.3" />
      <line x1="${leftX - 4}" y1="${topFrontY + 3}" x2="${rightX + 4}" y2="${topFrontY + 3}"
            stroke="${p.lampGlow}" stroke-width="2.2" opacity="0.44" />
    </g>
  `;
}

/**
 * Render Modular Props (Hybrid External SVG Props + Procedural Steam VFX + Legacy Fallbacks)
 */
export function renderPropSvg(
  prop: ResolvedPropState,
  timeSec: number,
  rimColor: string,
  renderMode: RenderMode = 'hybrid_svg',
  assetCounter?: { count: number }
): string {
  if (prop.hidden) return '';

  const s = prop.scale;
  const x = prop.pos.x;
  const y = prop.pos.y;

  const renderSteam = (rimOffsetY: number) => {
    if (prop.steamIntensity <= 0.05) return '';
    const steamPaths: string[] = [];
    for (let i = 0; i < 3; i++) {
      const phase = (timeSec * 0.65 + i * 0.33) % 1;
      const rise = phase * 72;
      const sway1 = Math.sin(timeSec * 2.4 + i * 2.1) * 9;
      const sway2 = Math.cos(timeSec * 2.1 + i * 1.7) * 11;
      const op = Math.sin(phase * Math.PI) * 0.44 * prop.steamIntensity;
      const offsetX = (i - 1) * 10;
      steamPaths.push(`
        <path d="M ${f(offsetX)} ${f(rimOffsetY - rise * 0.25)}
                 C ${f(offsetX + sway1)} ${f(rimOffsetY - 18 - rise * 0.5)},
                   ${f(offsetX - sway2)} ${f(rimOffsetY - 38 - rise * 0.78)},
                   ${f(offsetX + sway1 * 0.6)} ${f(rimOffsetY - 58 - rise)}"
              fill="none" stroke="#FFF6E6" stroke-width="${f(3.8 - phase * 1.6)}" stroke-linecap="round" opacity="${f(op)}" />
      `);
    }
    return `<g>${steamPaths.join('')}</g>`;
  };

  // Hybrid SVG External Prop Mount (all registered props + custom user SVGs)
  if (renderMode === 'hybrid_svg') {
    const builtInPropMap: Partial<Record<ResolvedPropState['type'], string>> = {
      enamel_tea_cup: 'enamel_tea_cup',
      folded_letter: 'folded_letter',
      bread_bag: 'bread_bag',
      bread_loaf: 'bread_loaf',
      cash_bills: 'cash_bills',
      vintage_bicycle: 'vintage_bicycle',
      unpaid_bills: 'unpaid_bills',
    };
    const extId = prop.svgAssetId ?? builtInPropMap[prop.type];
    const ext = extId ? getSvgAsset(extId) : undefined;
    if (ext) {
      if (assetCounter) assetCounter.count++;
      const steam = prop.type === 'enamel_tea_cup' || prop.steamIntensity > 0.05 ? renderSteam(-30) : '';
      return `
        <g id="prop_${prop.id}">
          ${
            prop.onSurface
              ? `<ellipse cx="${f(x)}" cy="${f(y + 18 * s)}" rx="${f(26 * s)}" ry="${f(7 * s)}" fill="#0A0706" opacity="0.34" />`
              : ''
          }
          ${mountSvgAsset(ext, {
            socketPos: { x, y },
            instanceKey: `prop_${prop.id}`,
            rotationDeg: prop.rotation,
            scaleX: s,
            scaleY: s,
          })}
          ${
            steam
              ? `<g transform="translate(${f(x)}, ${f(y)}) rotate(${f(prop.rotation)}) scale(${f(s)})">${steam}</g>`
              : ''
          }
        </g>
      `;
    }
  }

  if (prop.type === 'steaming_mug' || prop.type === 'enamel_tea_cup') {
    const heightAboveSurface = Math.max(0, prop.surfaceY - y);
    const shadowOpacity = prop.onSurface ? Math.max(0, 0.46 - heightAboveSurface * 0.0025) : 0;
    const shadowScale = 1 + heightAboveSurface * 0.002;

    return `
      <g id="prop_${prop.id}">
        ${
          shadowOpacity > 0.02
            ? `<ellipse cx="${f(x)}" cy="${f(prop.surfaceY + 2)}" rx="${f(26 * s * shadowScale)}" ry="${f(7.5 * s * shadowScale)}"
                        fill="#0A0706" opacity="${f(shadowOpacity)}" />`
            : ''
        }
        <g transform="translate(${f(x)}, ${f(y)}) rotate(${f(prop.rotation)}) scale(${f(s)})">
          ${renderSteam(-46)}
          <path d="M 19 -34 C 34 -34, 34 -12, 18 -12"
                fill="none" stroke="#191922" stroke-width="8.5" stroke-linecap="round" />
          <path d="M 19 -34 C 34 -34, 34 -12, 18 -12"
                fill="none" stroke="#EAE1D3" stroke-width="4.2" stroke-linecap="round" />
          <path d="M -20 -42 L 20 -42 L 18 -4 C 18 2, -18 2, -18 -4 Z"
                fill="#F0E7D8" stroke="#191922" stroke-width="3.2" stroke-linejoin="round" />
          <rect x="-18.5" y="-26" width="37" height="10" fill="${prop.type === 'enamel_tea_cup' ? '#3B6148' : '#D47448'}" opacity="0.88" />
          <path d="M -20 -42 L -6 -42 L -6 0 L -18 -4 Z" fill="#C4B6A4" opacity="0.52" />
          <line x1="14" y1="-37" x2="13" y2="-7" stroke="${rimColor}" stroke-width="2.6" stroke-linecap="round" opacity="0.65" />
          <ellipse cx="0" cy="-42" rx="20" ry="6.2" fill="#E6DAC8" stroke="#191922" stroke-width="2.8" />
          <ellipse cx="0" cy="-42" rx="15.5" ry="4.0" fill="#46281A" />
          <ellipse cx="4" cy="-42.5" rx="5.5" ry="1.5" fill="#7D4C32" opacity="0.65" />
        </g>
      </g>
    `;
  }

  return `
    <g id="prop_${prop.id}" transform="translate(${f(x)}, ${f(y)}) rotate(${f(prop.rotation)}) scale(${f(s)})">
      <ellipse cx="2" cy="4" rx="26" ry="7" fill="#0A0706" opacity="0.34" />
      <polygon points="-24,-4 16,-9 26,3 -14,9" fill="#F5ECD9" stroke="#191922" stroke-width="2.4" stroke-linejoin="round" />
      <line x1="-14" y1="-1" x2="10" y2="-4" stroke="#8C745D" stroke-width="1.6" opacity="0.65" />
      <line x1="-10" y1="3" x2="12" y2="0" stroke="#D47448" stroke-width="1.8" opacity="0.72" />
    </g>
  `;
}

/**
 * Layer Z = 1.24: Subtle Foreground Depth Framing Elements
 */
export function renderEnvironmentForeground(envId: EnvironmentId, timeSec: number): string {
  const leafSway = Math.sin(timeSec * 1.1) * 4;

  if (envId === 'vietnam_village_path') {
    return `
      <g id="env_foreground_village" opacity="0.88">
        <!-- Bottom-left foreground bush & grass blades -->
        <ellipse cx="-20" cy="1930" rx="210" ry="125" fill="#1E3C21" />
        <ellipse cx="140" cy="1970" rx="165" ry="88" fill="#274C2A" />
        <!-- Top-right swaying bamboo leaf overhang -->
        <g transform="translate(1115, -15) rotate(${f(10 + leafSway * 0.45)})">
          <path d="M 0 0 Q -95 65, -210 120 Q -85 95, 18 18 Z" fill="#1F3E21" />
          <path d="M 10 25 Q -60 115, -140 215 Q -35 125, 25 32 Z" fill="#2A502B" />
        </g>
      </g>
    `;
  }

  if (envId === 'vietnam_old_house') {
    return `
      <g id="env_foreground_house" opacity="0.65">
        <!-- Subtle top-left hanging sunlit bougainvillea/tree branch silhouette for cozy porch depth -->
        <g transform="translate(-30, -10) rotate(${f(-6 + leafSway * 0.3)})">
          <path d="M 0 0 Q 75 68, 175 115 Q 65 88, -10 15 Z" fill="#222E1A" />
          <path d="M 10 25 Q 48 112, 102 185 Q 24 115, -5 30 Z" fill="#2B3A21" />
        </g>
      </g>
    `;
  }

  if (envId === 'bakery_shop_night' || envId === 'hospital_room_window' || envId === 'old_tenement_courtyard' || envId === 'alley_night_street') {
    return '';
  }

  return `
    <g id="env_foreground_framing" opacity="0.72">
      <g transform="translate(-30, 1890) rotate(${f(-12 + leafSway * 0.4)})">
        <path d="M 0 60 Q 70 -70, 195 -140 Q 115 -35, 25 75 Z" fill="#0B1314" />
        <path d="M -10 80 Q 45 -110, 120 -220 Q 75 -85, 10 90 Z" fill="#0F1B1C" />
        <path d="M 20 85 Q 110 -20, 245 -50 Q 140 15, 30 95 Z" fill="#0B1415" />
      </g>
      <g transform="translate(1110, -20) rotate(${f(14 - leafSway * 0.35)})">
        <path d="M 0 0 Q -80 85, -165 185 Q -65 110, 20 20 Z" fill="#0C1415" />
        <path d="M 20 10 Q -40 110, -85 230 Q -10 120, 35 25 Z" fill="#101C1D" />
      </g>
    </g>
  `;
}
