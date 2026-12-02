import breadManRaw from './bread-man.scene.json';
import goldenDemoRaw from './golden-demo.scene.json';
import hybridPocRaw from './hybrid-poc.scene.json';
import vinnobrainDemoRaw from './vinnobrain-demo.scene.json';
import type { SceneDocument } from '../engine/types';

export const BREAD_MAN_SCENE: SceneDocument = breadManRaw as SceneDocument;
export const HYBRID_POC_SCENE: SceneDocument = hybridPocRaw as SceneDocument;
export const VINNOBRAIN_DEMO_SCENE: SceneDocument = vinnobrainDemoRaw as SceneDocument;
export const GOLDEN_DEMO_SCENE: SceneDocument = goldenDemoRaw as SceneDocument;

export const DEMO_PRESETS: Array<{
  id: string;
  label: string;
  subtitle: string;
  scene: SceneDocument;
}> = [
  {
    id: BREAD_MAN_SCENE.id,
    label: 'Người Đàn Ông Mua Hết Bánh Mì',
    subtitle: 'Kịch Bản 3 · 12 Beats · Split-Screen · 60s',
    scene: BREAD_MAN_SCENE,
  },
  {
    id: HYBRID_POC_SCENE.id,
    label: 'Chén Trà Về Nhà (Hybrid POC)',
    subtitle: 'Hybrid SVG + Remotion · Lip-Sync · Props · 15s',
    scene: HYBRID_POC_SCENE,
  },
  {
    id: VINNOBRAIN_DEMO_SCENE.id,
    label: 'Đường Về Nhà',
    subtitle: 'Vin No Brain Bean Rig · 6 Shots · 15s',
    scene: VINNOBRAIN_DEMO_SCENE,
  },
  {
    id: GOLDEN_DEMO_SCENE.id,
    label: 'The Last Cup',
    subtitle: 'Midnight Café Editorial Rig · 5 Shots · 14s',
    scene: GOLDEN_DEMO_SCENE,
  },
];

export function validateSceneDocument(
  input: unknown
): { valid: true; scene: SceneDocument } | { valid: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { valid: false, error: 'Scene JSON must be an object.' };
  }
  const obj = input as Record<string, unknown>;
  if (obj.schemaVersion !== '1.0.0') {
    return { valid: false, error: 'Unsupported or missing schemaVersion (expected "1.0.0").' };
  }
  if (typeof obj.duration !== 'number' || obj.duration <= 0 || obj.duration > 120) {
    return { valid: false, error: 'duration must be a number between 0 and 120 seconds.' };
  }
  if (typeof obj.fps !== 'number' || obj.fps < 12 || obj.fps > 60) {
    return { valid: false, error: 'fps must be between 12 and 60.' };
  }
  if (!Array.isArray(obj.characters) || obj.characters.length === 0) {
    return { valid: false, error: 'characters must be a non-empty array.' };
  }
  if (!Array.isArray(obj.cameraShots) || obj.cameraShots.length === 0) {
    return { valid: false, error: 'cameraShots must be a non-empty array.' };
  }
  if (!obj.lighting || typeof obj.lighting !== 'object') {
    return { valid: false, error: 'lighting configuration is required.' };
  }
  return { valid: true, scene: obj as unknown as SceneDocument };
}
