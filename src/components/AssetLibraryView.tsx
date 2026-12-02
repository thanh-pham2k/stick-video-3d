import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { MOTION_CLIP_CATALOG } from '../engine/animationEngine';
import { getSvgRegistryStats, listSvgAssets, registerSvgAsset } from '../engine/assetRegistry';
import { BEAN_SKIN_REGISTRY } from '../engine/beanCharacterFactory';
import { SKIN_REGISTRY } from '../engine/characterFactory';
import { EMOTION_LIST } from '../engine/emotionEngine';
import { ENVIRONMENT_CATALOG } from '../engine/environmentFactory';
import { COLOR_GRADE_CATALOG } from '../engine/lightingVfx';
import { composeSceneFrame } from '../engine/sceneComposer';
import type { SocketId } from '../engine/svgAssetLoader';
import type {
  CharacterSvgOverrides,
  CharacterViewMode,
  ColorGradeId,
  EmotionId,
  EnvironmentId,
  HairStyleId,
  MotionClipId,
  RenderMode,
  RigStyleId,
  SceneDocument,
  SkinId,
} from '../engine/types';

const BEAN_HAIR_OPTIONS: Array<{ id: HairStyleId; label: string }> = [
  { id: 'combed_side_part', label: 'Combed Side-Part' },
  { id: 'spiky_bangs', label: 'Spiky Bangs' },
  { id: 'mother_headscarf', label: 'Mother Headscarf' },
];

const EDITORIAL_HAIR_OPTIONS: Array<{ id: HairStyleId; label: string }> = [
  { id: 'espresso_bob', label: 'Espresso Bob' },
  { id: 'tousled_crop', label: 'Tousled Crop' },
  { id: 'sleek_bun', label: 'Sleek Bun' },
  { id: 'wavy_part', label: 'Wavy Part' },
];

export const AssetLibraryView: React.FC = () => {
  const [rigStyle, setRigStyle] = useState<RigStyleId>('vinnobrain_bean');
  const [renderMode, setRenderMode] = useState<RenderMode>('hybrid_svg');
  const [viewMode, setViewMode] = useState<CharacterViewMode>('front');
  const [skin, setSkin] = useState<SkinId>('soldier_olive');
  const [hair, setHair] = useState<HairStyleId>('combed_side_part');
  const [helmet, setHelmet] = useState(true);
  const [backpack, setBackpack] = useState(true);
  const [scars, setScars] = useState(true);
  const [glasses, setGlasses] = useState(false);
  const [emotion, setEmotion] = useState<EmotionId>('warm_smile');
  const [clip, setClip] = useState<MotionClipId>('stand_calm_front');
  const [env, setEnv] = useState<EnvironmentId>('vietnam_old_house');
  const [grade, setGrade] = useState<ColorGradeId>('warm_nostalgia');
  const [previewTime, setPreviewTime] = useState(0);

  // External SVG registry & upload state
  const [registryTick, setRegistryTick] = useState(0);
  const [uploadSocket, setUploadSocket] = useState<SocketId>('head_crown');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [sandboxSvgOverrides, setSandboxSvgOverrides] = useState<CharacterSvgOverrides>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const svgAssets = useMemo(() => {
    void registryTick;
    return listSvgAssets();
  }, [registryTick]);

  const registryStats = useMemo(() => {
    void registryTick;
    return getSvgRegistryStats();
  }, [registryTick]);

  const handleUploadSvgFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      if (!raw.includes('<svg')) {
        setUploadNotice('File does not contain a valid <svg> root element.');
        return;
      }
      const cleanId = `custom_${file.name.replace(/\.svg$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`;
      const parsed = registerSvgAsset(cleanId, raw, {
        label: file.name,
        category: 'custom',
        socket: uploadSocket,
        isCustom: true,
      });
      setRegistryTick((t) => t + 1);
      // Immediately preview mounted on the target character socket
      setSandboxSvgOverrides((prev) => {
        const next = { ...prev };
        if (uploadSocket === 'head_crown') {
          setHelmet(true);
          next.helmet = parsed.id;
        } else if (uploadSocket === 'torso_center') {
          next.outfit = parsed.id;
        } else if (uploadSocket === 'head_center') {
          next.hair = parsed.id;
        } else if (uploadSocket === 'back_pack') {
          setBackpack(true);
          setViewMode('side_profile');
          next.backpack = parsed.id;
        }
        return next;
      });
      setUploadNotice(
        `Mounted "${parsed.label}" (${parsed.declaredIds.length} IDs namespaced, pivot ${parsed.pivot.x},${parsed.pivot.y}) on ${uploadSocket}.`
      );
    } catch {
      setUploadNotice('Could not read the selected SVG file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSwitchRig = (next: RigStyleId) => {
    setRigStyle(next);
    if (next === 'vinnobrain_bean') {
      setSkin('soldier_olive');
      setHair('combed_side_part');
      setClip('stand_calm_front');
      setEnv('vietnam_old_house');
      setGrade('warm_nostalgia');
    } else {
      setSkin('ochre_trench');
      setHair('espresso_bob');
      setClip('wave_subtle');
      setEnv('midnight_cafe_counter');
      setGrade('warm_noir');
    }
  };

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setPreviewTime((t) => (t + dt) % 4.0);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const previewScene: SceneDocument = useMemo(
    () => ({
      schemaVersion: '1.0.0',
      id: 'library_rig_preview',
      title: 'Rig Preview',
      fps: 30,
      duration: 4.0,
      width: 1080,
      height: 1920,
      environment: env,
      lighting: {
        grade,
        keyLightPos: { x: 540, y: 480 },
        keyLightColor: '#FFE1A0',
        keyLightIntensity: 0.95,
        ambientColor: '#1B263B',
        rimLightColor: '#FFD59A',
        rimLightIntensity: 0.85,
        rainIntensity: env === 'midnight_cafe_counter' ? 0.65 : 0.0,
        dustMotes: 0.45,
        vignetteStrength: 0.55,
      },
      characters: [
        {
          id: 'preview_actor',
          name: 'Actor Rig',
          rigStyle,
          initialViewMode: viewMode,
          skin,
          hairStyle: hair,
          glasses,
          helmet,
          backpack,
          scars,
          svgOverrides: sandboxSvgOverrides,
          scale: rigStyle === 'vinnobrain_bean' ? 1.24 : 1.0,
          basePos: { x: 540, y: rigStyle === 'vinnobrain_bean' ? 1540 : 1478 },
          zDepth: 1.02,
          seated:
            rigStyle !== 'vinnobrain_bean' &&
            (clip === 'slumped_sit' || clip === 'seated_attentive' || clip === 'reach_pickup_hold' || clip === 'toast_cheers'),
          initialFacing: 1,
          motions: [{ start: 0, end: 4.0, clip, viewMode, helmet, backpack, scars }],
          emotions: [{ time: 0, emotion, intensity: 1.0 }],
        },
      ],
      props: [
        {
          id: 'preview_tea_cup',
          type: 'enamel_tea_cup',
          svgAssetId: 'enamel_tea_cup',
          zDepth: 1.06,
          scale: 1.0,
          tracks: [
            {
              start: 0,
              end: 4.0,
              mode: 'held_right',
              holderId: 'preview_actor',
              handOffset: { x: 18, y: -12 },
              steamIntensity: 0.9,
              hidden: rigStyle !== 'vinnobrain_bean',
            },
          ],
        },
      ],
      cameraShots: [
        {
          id: 'preview_cam',
          label: 'Studio Turntable',
          start: 0,
          end: 4.0,
          from: { x: 540, y: rigStyle === 'vinnobrain_bean' ? 1140 : 1020, zoom: 1.24 },
          to: { x: 540, y: rigStyle === 'vinnobrain_bean' ? 1140 : 1020, zoom: 1.24 },
          handheldAmount: 0.05,
        },
      ],
    }),
    [rigStyle, viewMode, skin, hair, glasses, helmet, backpack, scars, emotion, clip, env, grade, sandboxSvgOverrides]
  );

  const { svg, telemetry } = useMemo(
    () => composeSceneFrame(previewScene, previewTime, { renderMode }),
    [previewScene, previewTime, renderMode]
  );

  const activeSkinLabel =
    rigStyle === 'vinnobrain_bean'
      ? (BEAN_SKIN_REGISTRY[skin]?.label ?? skin)
      : (SKIN_REGISTRY[skin]?.label ?? skin);

  return (
    <div className="h-full overflow-y-auto px-8 py-6">
      <div className="max-w-[1260px] mx-auto grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-8 items-start">
        {/* Live Rig Preview Stage */}
        <div className="lg:sticky lg:top-0">
          <div className="flex items-center justify-between mb-3 gap-2">
            <h2 className="text-base font-semibold text-white">Live Hybrid Sandbox</h2>
            <div className="flex items-center gap-1 p-0.5 bg-[#151821] border border-[#222736] rounded-md">
              <button
                type="button"
                onClick={() => setRenderMode('hybrid_svg')}
                className={`px-2 py-0.5 text-[11px] rounded cursor-pointer ${
                  renderMode === 'hybrid_svg' ? 'bg-amber-500/20 text-amber-300' : 'text-[#7F889E]'
                }`}
              >
                Hybrid SVG
              </button>
              <button
                type="button"
                onClick={() => setRenderMode('procedural_legacy')}
                className={`px-2 py-0.5 text-[11px] rounded cursor-pointer ${
                  renderMode === 'procedural_legacy' ? 'bg-[#252C3D] text-white' : 'text-[#7F889E]'
                }`}
              >
                Legacy
              </button>
            </div>
          </div>
          <div className="aspect-[9/16] max-h-[580px] mx-auto bg-[#08090D] rounded-xl overflow-hidden border border-[#242A3A]">
            <div
              className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs font-mono text-[#8C95AA] tabular-nums">
            <span className="truncate">{activeSkinLabel} · {clip}</span>
            <span className="text-amber-400 shrink-0 ml-2">{telemetry.mountedSvgAssets} SVG mounted</span>
          </div>
        </div>

        {/* Modular Catalog Sections */}
        <div className="space-y-8">
          {/* 00. External SVG Asset Registry & Upload */}
          <section className="pb-6 border-b border-[#1E2330]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  00. External SVG Asset Registry (Pivot / Socket + ID Namespacing)
                </h3>
                <p className="text-xs text-[#7E889F] mt-0.5 tabular-nums">
                  {registryStats.total} standalone .svg files loaded ({(registryStats.totalBytes / 1024).toFixed(1)} KB total) · Drop in artist SVGs from Figma/Illustrator without rewriting engine code.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={uploadSocket}
                  onChange={(e) => setUploadSocket(e.target.value as SocketId)}
                  className="px-2.5 py-1.5 text-xs bg-[#161A24] border border-[#252C3D] rounded-md text-[#E6E9F0]"
                >
                  <option value="head_crown">Socket: head_crown</option>
                  <option value="torso_center">Socket: torso_center</option>
                  <option value="head_center">Socket: head_center</option>
                  <option value="back_pack">Socket: back_pack</option>
                </select>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".svg,image/svg+xml"
                  onChange={handleUploadSvgFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0D0F14] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload .svg
                </button>
              </div>
            </div>

            {uploadNotice && (
              <div className="mb-3 px-3 py-2 rounded-md bg-[#182230] border border-amber-500/40 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>{uploadNotice}</span>
                {Object.keys(sandboxSvgOverrides).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSandboxSvgOverrides({});
                      setUploadNotice(null);
                    }}
                    className="text-amber-400 hover:underline shrink-0 cursor-pointer"
                  >
                    Reset Overrides
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {svgAssets.map((asset) => {
                const thumbSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${asset.viewBox.x} ${asset.viewBox.y} ${asset.viewBox.width} ${asset.viewBox.height}" width="100%" height="100%">${asset.innerContent}</svg>`;
                return (
                  <div
                    key={asset.id}
                    className="p-2.5 rounded-lg border border-[#222736] bg-[#141720] flex flex-col justify-between"
                  >
                    <div
                      className="h-16 w-full mb-2 rounded bg-[#0E1118] border border-[#1D2230] p-1.5 flex items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full"
                      dangerouslySetInnerHTML={{ __html: thumbSvg }}
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#E6E9F0] truncate">{asset.label}</div>
                      <div className="text-[10px] font-mono text-[#7E889F] mt-0.5 tabular-nums truncate">
                        {asset.socket} · pivot ({Math.round(asset.pivot.x)},{Math.round(asset.pivot.y)})
                      </div>
                      <div className="text-[10px] font-mono text-[#65708A] tabular-nums">
                        {asset.declaredIds.length} IDs · {(asset.rawByteSize / 1024).toFixed(1)} KB
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 01. Rig Archetype, View Modes & Skins */}
          <section className="pb-6 border-b border-[#1E2330]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-sm font-semibold text-white">01. Character Factory — Rigs, Profiles & Skins</h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSwitchRig('vinnobrain_bean')}
                  className={`px-3 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                    rigStyle === 'vinnobrain_bean'
                      ? 'bg-[#22283A] border-amber-500/70 text-white'
                      : 'bg-[#141720] border-[#222736] text-[#9AA3B8]'
                  }`}
                >
                  Vin No Brain Bean Rig
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchRig('editorial_stylized')}
                  className={`px-3 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                    rigStyle === 'editorial_stylized'
                      ? 'bg-[#22283A] border-amber-500/70 text-white'
                      : 'bg-[#141720] border-[#222736] text-[#9AA3B8]'
                  }`}
                >
                  Editorial Articulated Rig
                </button>
              </div>
            </div>

            {rigStyle === 'vinnobrain_bean' ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                  {Object.values(BEAN_SKIN_REGISTRY).map((s) => {
                    const active = skin === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSkin(s.id)}
                        className={`p-3 rounded-lg text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1C2232] border-amber-500/70 text-white'
                            : 'bg-[#141720] border-[#222736] text-[#B8C1D4] hover:border-[#343C52]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-2.5">
                          <span className="w-4 h-4 rounded-sm border border-black/40" style={{ background: s.torsoPrimary }} />
                          <span className="w-4 h-4 rounded-sm border border-black/40" style={{ background: s.headBase }} />
                          <span className="w-4 h-4 rounded-sm border border-black/40" style={{ background: s.hairColor }} />
                        </div>
                        <div className="text-xs font-semibold truncate">{s.label}</div>
                        <div className="text-[11px] text-[#7E889F] mt-0.5 truncate">{s.roleTag}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {(['front', 'three_quarter', 'side_profile'] as CharacterViewMode[]).map((vm) => (
                    <button
                      key={vm}
                      type="button"
                      onClick={() => setViewMode(vm)}
                      className={`px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        viewMode === vm
                          ? 'bg-[#22283A] border-amber-500/60 text-amber-300'
                          : 'bg-[#141720] border-[#222736] text-[#9AA3B8] hover:text-white'
                      }`}
                    >
                      View: {vm.replace('_', ' ')}
                    </button>
                  ))}
                  {BEAN_HAIR_OPTIONS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setHair(h.id)}
                      className={`px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        hair === h.id
                          ? 'bg-[#22283A] border-amber-500/60 text-white'
                          : 'bg-[#141720] border-[#222736] text-[#9AA3B8] hover:text-white'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHelmet((v) => !v)}
                    className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                      helmet ? 'bg-[#22283A] border-amber-500/60 text-amber-300' : 'bg-[#141720] border-[#222736] text-[#9AA3B8]'
                    }`}
                  >
                    Pith Helmet: {helmet ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBackpack((v) => !v)}
                    className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                      backpack ? 'bg-[#22283A] border-amber-500/60 text-amber-300' : 'bg-[#141720] border-[#222736] text-[#9AA3B8]'
                    }`}
                  >
                    Backpack (Side): {backpack ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScars((v) => !v)}
                    className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                      scars ? 'bg-[#22283A] border-amber-500/60 text-amber-300' : 'bg-[#141720] border-[#222736] text-[#9AA3B8]'
                    }`}
                  >
                    Battle Scars: {scars ? 'On' : 'Off'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                  {Object.values(SKIN_REGISTRY).map((s) => {
                    const active = skin === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSkin(s.id)}
                        className={`p-3 rounded-lg text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1C2232] border-amber-500/70 text-white'
                            : 'bg-[#141720] border-[#222736] text-[#B8C1D4] hover:border-[#343C52]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-2.5">
                          <span className="w-4 h-4 rounded-sm border border-black/40" style={{ background: s.topPrimary }} />
                          <span className="w-4 h-4 rounded-sm border border-black/40" style={{ background: s.pantsPrimary }} />
                          <span className="w-4 h-4 rounded-sm border border-black/40" style={{ background: s.skinBase }} />
                        </div>
                        <div className="text-xs font-semibold truncate">{s.label}</div>
                        <div className="text-[11px] text-[#7E889F] mt-0.5 truncate">{s.roleTag}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {EDITORIAL_HAIR_OPTIONS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setHair(h.id)}
                      className={`px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        hair === h.id
                          ? 'bg-[#22283A] border-amber-500/60 text-white'
                          : 'bg-[#141720] border-[#222736] text-[#9AA3B8] hover:text-white'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setGlasses((g) => !g)}
                    className={`px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      glasses
                        ? 'bg-[#22283A] border-amber-500/60 text-amber-300'
                        : 'bg-[#141720] border-[#222736] text-[#9AA3B8] hover:text-white'
                    }`}
                  >
                    Glasses: {glasses ? 'On' : 'Off'}
                  </button>
                </div>
              </>
            )}
          </section>

          {/* 02. Reusable Motion Clips */}
          <section className="pb-6 border-b border-[#1E2330]">
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">02. Animation Engine — Parametric Motion Clips</h3>
              <span className="text-xs text-[#7E889F]">{MOTION_CLIP_CATALOG.length} Clips · 2-Bone IK</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {MOTION_CLIP_CATALOG.map((item) => {
                const active = clip === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setClip(item.id)}
                    className={`p-3 rounded-lg text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1C2232] border-amber-500/70 text-white'
                        : 'bg-[#141720] border-[#222736] text-[#C5CDDF] hover:border-[#343C52]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{item.label}</span>
                      <span className="text-[10px] text-[#7E889F] shrink-0">{item.category}</span>
                    </div>
                    <p className="text-[11px] text-[#858FA6] mt-1 line-clamp-2">{item.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 03. Emotion Engine */}
          <section className="pb-6 border-b border-[#1E2330]">
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">03. Emotion Engine — Facial, Gaze & Lip-Sync Visemes</h3>
              <span className="text-xs text-[#7E889F]">{EMOTION_LIST.length} Presets · 6 Lip-Sync Visemes</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {EMOTION_LIST.map((em) => {
                const active = emotion === em.id;
                return (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => setEmotion(em.id)}
                    className={`p-2.5 rounded-lg text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1C2232] border-amber-500/70 text-white'
                        : 'bg-[#141720] border-[#222736] text-[#C5CDDF] hover:border-[#343C52]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{em.label}</div>
                    <div className="text-[11px] text-[#858FA6] mt-0.5 truncate">{em.description}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 04. Environments & Color Grades */}
          <section>
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">04. Environment Factory & Lighting Grades</h3>
              <span className="text-xs text-[#7E889F]">4-Layer 2.5D Parallax + External SVG Sets</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              {ENVIRONMENT_CATALOG.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setEnv(e.id)}
                  className={`p-3.5 rounded-lg text-left border transition-colors cursor-pointer ${
                    env === e.id
                      ? 'bg-[#1C2232] border-amber-500/70 text-white'
                      : 'bg-[#141720] border-[#222736] text-[#C5CDDF] hover:border-[#343C52]'
                  }`}
                >
                  <div className="text-xs font-semibold">{e.label}</div>
                  <p className="text-[11px] text-[#858FA6] mt-1 leading-relaxed">{e.description}</p>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_GRADE_CATALOG.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGrade(g.id)}
                  className={`px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    grade === g.id
                      ? 'bg-[#22283A] border-amber-500/60 text-white'
                      : 'bg-[#141720] border-[#222736] text-[#9AA3B8] hover:text-white'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
