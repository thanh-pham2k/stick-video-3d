/**
 * Core Type Definitions & Scene JSON Schema Contracts
 * Reusable 2.5D Storytelling Animation Engine
 * Supports multiple reusable character rig styles (Vin No Brain Bean-Stickman & Editorial Stylized)
 * and multi-location per-shot environments.
 */

export interface Vec2 {
  x: number;
  y: number;
}

export type EasingName =
  | 'linear'
  | 'easeInQuad'
  | 'easeOutQuad'
  | 'easeInOutQuad'
  | 'easeInCubic'
  | 'easeOutCubic'
  | 'easeInOutCubic'
  | 'easeOutBack'
  | 'easeInOutSine'
  | 'spring';

export type RigStyleId = 'vinnobrain_bean' | 'editorial_stylized';

export type CharacterViewMode = 'front' | 'three_quarter' | 'side_profile';

export type EmotionId =
  | 'neutral'
  | 'exhausted'
  | 'dejected'
  | 'surprised'
  | 'curious'
  | 'warm_smile'
  | 'touched'
  | 'cheerful'
  | 'determined'
  | 'calm_stoic'
  | 'happy_crescent'
  | 'wide_laugh';

export type MotionClipId =
  | 'idle_breathe'
  | 'slumped_sit'
  | 'seated_attentive'
  | 'walk_in'
  | 'carry_walk'
  | 'reach_place'
  | 'slide_push'
  | 'lean_counter'
  | 'nod_warm'
  | 'reach_pickup_hold'
  | 'toast_cheers'
  | 'wave_subtle'
  | 'side_march_walk'
  | 'stand_calm_front'
  | 'stand_pause_turn'
  | 'shoulder_drape_laugh'
  | 'head_lean_reunion'
  | 'stand_reunion_son'
  | 'walk_home_step'
  | 'bicycle_ride'
  | 'reach_offer'
  | 'head_shake_refuse'
  | 'child_run_joy'
  | 'hospital_rest';

export type SkinId =
  | 'ochre_trench'
  | 'slate_hoodie'
  | 'sage_blazer'
  | 'crimson_bomber'
  | 'soldier_olive'
  | 'son_slate_shirt'
  | 'mother_brown_baba'
  | 'comrade_olive'
  | 'worn_coat'
  | 'baker_apron'
  | 'girl_dress'
  | 'ragged_boy'
  | 'hospital_gown';

export type HairStyleId =
  | 'espresso_bob'
  | 'tousled_crop'
  | 'sleek_bun'
  | 'wavy_part'
  | 'combed_side_part'
  | 'spiky_bangs'
  | 'mother_headscarf'
  | 'girl_pigtails';

export type EnvironmentId =
  | 'midnight_cafe_counter'
  | 'golden_hour_studio'
  | 'vietnam_village_path'
  | 'vietnam_old_house'
  | 'bakery_shop_night'
  | 'alley_night_street'
  | 'old_tenement_courtyard'
  | 'hospital_room_window';

export type ColorGradeId = 'warm_noir' | 'golden_hour' | 'cool_rain' | 'warm_nostalgia' | 'daylight_crisp';

export type RenderMode = 'hybrid_svg' | 'procedural_legacy';

export type VisemeId = 'rest' | 'closed' | 'ah' | 'oh' | 'ee' | 'fv';

export type PropTypeId =
  | 'steaming_mug'
  | 'folded_note'
  | 'enamel_tea_cup'
  | 'folded_letter'
  | 'bread_bag'
  | 'bread_loaf'
  | 'cash_bills'
  | 'vintage_bicycle'
  | 'unpaid_bills'
  | 'custom_svg';

export type HandPose = 'relaxed' | 'open' | 'cup_grip' | 'push_flat' | 'wave' | 'fist';

export interface EmotionKeyframe {
  time: number;
  emotion: EmotionId;
  intensity?: number; // 0..1
  lookAt?: { type: 'world'; x: number; y: number } | { type: 'character'; id: string } | { type: 'prop'; id: string };
  headTiltOffset?: number; // degrees
}

export interface MotionSegment {
  start: number;
  end: number;
  clip: MotionClipId;
  /** Optional root travel from startPos to endPos during this segment */
  fromPos?: Vec2;
  toPos?: Vec2;
  blendIn?: number; // seconds
  facing?: 1 | -1;
  speed?: number;
  /** Optional per-segment view angle (front, three_quarter, side_profile) */
  viewMode?: CharacterViewMode;
  /** Optional per-segment costume/visibility switches for multi-act stories */
  skinOverride?: SkinId;
  helmet?: boolean;
  backpack?: boolean;
  scars?: boolean;
  hidden?: boolean;
}

export interface CharacterSvgOverrides {
  outfit?: string;
  helmet?: string;
  backpack?: string;
  hair?: string;
}

export interface CharacterInstance {
  id: string;
  name: string;
  rigStyle?: RigStyleId;
  skin: SkinId;
  hairStyle: HairStyleId;
  glasses?: boolean;
  helmet?: boolean;
  backpack?: boolean;
  scars?: boolean;
  scale?: number;
  basePos: Vec2;
  /** Depth plane for z-sorting & parallax (0.8..1.05 typical for actors) */
  zDepth: number;
  seated?: boolean;
  initialFacing: 1 | -1;
  initialViewMode?: CharacterViewMode;
  /** Optional external SVG asset ID overrides from AssetRegistry */
  svgOverrides?: CharacterSvgOverrides;
  motions: MotionSegment[];
  emotions: EmotionKeyframe[];
}

export interface SpeechBubbleSegment {
  id: string;
  speakerId: string;
  start: number;
  end: number;
  text: string;
  offset?: Vec2;
  tailSide?: 'left' | 'center' | 'right';
}

export interface NarrationCaption {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface SplitScreenConfig {
  /** Timestamp in the scene to render in the top panel */
  topTime: number;
  /** Timestamp in the scene to render in the bottom panel */
  bottomTime: number;
  /** Vertical focal offset for top/bottom panels (default centers hero plane) */
  topOffsetY?: number;
  bottomOffsetY?: number;
  topLabel?: string;
  bottomLabel?: string;
}

export type PropKeyframeMode = 'world' | 'held_right' | 'held_left' | 'slide';

export interface PropTrackSegment {
  start: number;
  end: number;
  mode: PropKeyframeMode;
  holderId?: string;
  fromPos?: Vec2;
  toPos?: Vec2;
  easing?: EasingName;
  handOffset?: Vec2;
  driveHandIK?: boolean;
  rotation?: number;
  steamIntensity?: number;
  hidden?: boolean;
}

export interface PropInstance {
  id: string;
  type: PropTypeId;
  /** Optional external SVG asset ID from AssetRegistry */
  svgAssetId?: string;
  zDepth: number;
  scale?: number;
  tracks: PropTrackSegment[];
}

export type CameraTransitionType = 'cut' | 'crossfade' | 'dip_warm' | 'whip_zoom' | 'ease_glide';

export interface CameraKeyframeState {
  x: number;
  y: number;
  zoom: number;
  roll?: number;
}

export interface CameraShot {
  id: string;
  label: string;
  start: number;
  end: number;
  from: CameraKeyframeState;
  to: CameraKeyframeState;
  easing?: EasingName;
  /** Use Remotion spring physics for punch-in/settle curve */
  springCamera?: boolean;
  transition?: CameraTransitionType;
  transitionDuration?: number;
  handheldAmount?: number;
  bgBlur?: number;
  /** Optional per-shot environment & lighting grade for multi-location stories */
  environment?: EnvironmentId;
  grade?: ColorGradeId;
  rainIntensity?: number;
  /** Optional cinematic horizontal split-screen montage config */
  splitScreen?: SplitScreenConfig;
  /** Optional smooth fade-to-black duration at end of shot (seconds) */
  fadeToBlack?: number;
}

export interface LightingConfig {
  grade: ColorGradeId;
  keyLightPos: Vec2;
  keyLightColor: string;
  keyLightIntensity: number;
  ambientColor: string;
  rimLightColor: string;
  rimLightIntensity: number;
  rainIntensity: number;
  dustMotes: number;
  vignetteStrength: number;
}

export interface SceneDocument {
  schemaVersion: '1.0.0';
  id: string;
  title: string;
  subtitle?: string;
  fps: number;
  duration: number;
  width: number;
  height: number;
  environment: EnvironmentId;
  lighting: LightingConfig;
  characters: CharacterInstance[];
  props: PropInstance[];
  speechBubbles?: SpeechBubbleSegment[];
  narrationCaptions?: NarrationCaption[];
  cameraShots: CameraShot[];
}

export interface CharacterRigPose {
  id: string;
  name: string;
  rigStyle: RigStyleId;
  viewMode: CharacterViewMode;
  hidden: boolean;
  activeSkin: SkinId;
  helmet: boolean;
  backpack: boolean;
  scars: boolean;
  root: Vec2;
  facing: 1 | -1;
  scale: number;
  zDepth: number;
  seated: boolean;
  torsoLean: number;
  hipOffsetY: number;
  shoulderShrug: number;
  headTilt: number;
  headTurn: number;
  headNodOffsetY: number;
  hairSway: number;
  coatSway: number;
  joints: {
    pelvis: Vec2;
    chest: Vec2;
    neck: Vec2;
    headCenter: Vec2;
    shoulderBack: Vec2;
    elbowBack: Vec2;
    handBack: Vec2;
    shoulderFront: Vec2;
    elbowFront: Vec2;
    handFront: Vec2;
    hipBack: Vec2;
    kneeBack: Vec2;
    footBack: Vec2;
    hipFront: Vec2;
    kneeFront: Vec2;
    footFront: Vec2;
  };
  handBackPose: HandPose;
  handFrontPose: HandPose;
  emotion: ResolvedEmotionState;
  activeClip: MotionClipId;
}

export interface ResolvedEmotionState {
  primary: EmotionId;
  intensity: number;
  blinkAmount: number;
  eyelidTop: number;
  eyelidBottom: number;
  pupilOffset: Vec2;
  browLeftY: number;
  browRightY: number;
  browLeftAngle: number;
  browRightAngle: number;
  mouthCurve: number;
  mouthOpen: number;
  mouthWidth: number;
  blushOpacity: number;
  underEyeOpacity: number;
  postureSlump: number;
  /** Procedural lip-sync viseme driven by active speech track */
  viseme?: VisemeId;
}

export interface ResolvedPropState {
  id: string;
  type: PropTypeId;
  svgAssetId?: string;
  pos: Vec2;
  rotation: number;
  scale: number;
  zDepth: number;
  onSurface: boolean;
  surfaceY: number;
  holderId?: string;
  steamIntensity: number;
  hidden?: boolean;
}

export interface ResolvedShotTransition {
  active: boolean;
  type: CameraTransitionType;
  progress: number; // 0 -> 1 across transition window
  prevShotEndTime: number;
}

export interface ResolvedCameraState {
  shotId: string;
  shotLabel: string;
  x: number;
  y: number;
  zoom: number;
  roll: number;
  bgBlur: number;
  shotProgress: number;
  usedRemotionSpring?: boolean;
  transition?: ResolvedShotTransition;
  environment?: EnvironmentId;
  grade?: ColorGradeId;
  rainIntensity?: number;
  splitScreen?: SplitScreenConfig;
  /** 0..1 fade-to-black overlay alpha at end of shot */
  fadeToBlackAlpha?: number;
}

export interface RenderOptions {
  renderMode?: RenderMode;
  enableTransitions?: boolean;
  enableFilmGrain?: boolean;
  showGrid?: boolean;
  showSkeleton?: boolean;
  showCameraGuides?: boolean;
  environmentOverride?: EnvironmentId;
  gradeOverride?: ColorGradeId;
  skinOverrides?: Record<string, SkinId>;
  emotionOverrides?: Record<string, EmotionId>;
  /** Live custom SVG override per character socket (e.g., user uploaded hat/outfit) */
  customSvgOverrides?: Record<string, CharacterSvgOverrides>;
}

export interface ComposedFrameTelemetry {
  timeSec: number;
  frameIndex: number;
  renderMode: RenderMode;
  mountedSvgAssets: number;
  camera: ResolvedCameraState;
  characters: Array<{
    id: string;
    name: string;
    emotion: EmotionId;
    viseme: VisemeId;
    clip: MotionClipId;
    root: Vec2;
    handFront: Vec2;
  }>;
  props: Array<{
    id: string;
    type: PropTypeId;
    pos: Vec2;
    holderId?: string;
  }>;
}
