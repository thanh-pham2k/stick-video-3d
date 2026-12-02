import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AssetLibraryView } from './components/AssetLibraryView';
import { SceneJsonView } from './components/SceneJsonView';
import { type StagePlaybackMode, StageViewport } from './components/StageViewport';
import { TimelineDock } from './components/TimelineDock';
import { type BenchmarkReport, type QAKeyframeInfo, VisualQAView } from './components/VisualQAView';
import { BEAN_SKIN_REGISTRY } from './engine/beanCharacterFactory';
import { SKIN_REGISTRY } from './engine/characterFactory';
import { EMOTION_LIST } from './engine/emotionEngine';
import { ENVIRONMENT_CATALOG } from './engine/environmentFactory';
import { COLOR_GRADE_CATALOG } from './engine/lightingVfx';
import { composeSceneFrame } from './engine/sceneComposer';
import type {
  ColorGradeId,
  EmotionId,
  EnvironmentId,
  RenderMode,
  RenderOptions,
  SceneDocument,
  SkinId,
} from './engine/types';
import { DEMO_PRESETS, HYBRID_POC_SCENE } from './scenes/goldenDemo';

type WorkspaceTab = 'stage' | 'library' | 'json' | 'qa';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('stage');
  const [scene, setScene] = useState<SceneDocument>(HYBRID_POC_SCENE);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [stageMode, setStageMode] = useState<StagePlaybackMode>('vector');
  const [renderMode, setRenderMode] = useState<RenderMode>('hybrid_svg');

  // Interactive non-destructive director overrides
  const [showGrid, setShowGrid] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [envOverride, setEnvOverride] = useState<EnvironmentId | undefined>(undefined);
  const [gradeOverride, setGradeOverride] = useState<ColorGradeId | undefined>(undefined);
  const [skinOverrides, setSkinOverrides] = useState<Record<string, SkinId>>({});
  const [emotionOverrides, setEmotionOverrides] = useState<Record<string, EmotionId | ''>>({});

  // Server MP4, Benchmark & QA Keyframes state
  const [mp4Url, setMp4Url] = useState<string | null>(null);
  const [mp4SizeBytes, setMp4SizeBytes] = useState<number>(0);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [keyframes, setKeyframes] = useState<QAKeyframeInfo[]>([]);
  const [beforeAfterUrl, setBeforeAfterUrl] = useState<string | null>(null);
  const [benchmark, setBenchmark] = useState<BenchmarkReport | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const fetchRenderStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/render-status');
      if (!res.ok) return;
      const data = await res.json();
      setMp4Url(data.mp4Url ?? null);
      setMp4SizeBytes(data.mp4SizeBytes ?? 0);
      setUpdatedAt(data.updatedAt ?? null);
      setKeyframes(data.keyframes ?? []);
      setBeforeAfterUrl(data.beforeAfterUrl ?? null);
      setBenchmark(data.benchmark ?? null);
      setIsRendering(Boolean(data.rendering));
    } catch {
      // Static fallback if API is unreachable during preview
    }
  }, []);

  useEffect(() => {
    fetchRenderStatus();
  }, [fetchRenderStatus]);

  // Smooth deterministic playback loop
  useEffect(() => {
    if (!isPlaying || activeTab !== 'stage' || stageMode !== 'vector') return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) * playbackRate;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        return next >= scene.duration ? next % scene.duration : next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, activeTab, stageMode, playbackRate, scene.duration]);

  const handleSwitchPreset = (nextScene: SceneDocument) => {
    setScene(nextScene);
    setEnvOverride(undefined);
    setGradeOverride(undefined);
    setSkinOverrides({});
    setEmotionOverrides({});
    setCurrentTime(0);
    setStageMode('vector');
    setIsPlaying(true);
  };

  // Compose effective scene with any active quick-swap overrides for MP4 export
  const buildEffectiveScene = useCallback((): SceneDocument => {
    return {
      ...scene,
      environment: envOverride ?? scene.environment,
      lighting: {
        ...scene.lighting,
        grade: gradeOverride ?? scene.lighting.grade,
      },
      characters: scene.characters.map((ch) => ({
        ...ch,
        skin: skinOverrides[ch.id] ?? ch.skin,
      })),
    };
  }, [scene, envOverride, gradeOverride, skinOverrides]);

  const handleTriggerRender = async (width: 720 | 1080 = 720) => {
    setIsRendering(true);
    setRenderError(null);
    try {
      const effectiveScene = buildEffectiveScene();
      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene: effectiveScene, width, renderMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Render failed');
      }
      setMp4Url(data.mp4Url);
      setMp4SizeBytes(data.mp4SizeBytes);
      setUpdatedAt(new Date().toISOString());
      setKeyframes(data.keyframes ?? []);
    } catch (e) {
      setRenderError(e instanceof Error ? e.message : 'Render failed');
    } finally {
      setIsRendering(false);
    }
  };

  const renderOptions: RenderOptions = useMemo(() => {
    const cleanEmotions: Record<string, EmotionId> = {};
    for (const [k, v] of Object.entries(emotionOverrides)) {
      if (v) cleanEmotions[k] = v;
    }
    return {
      renderMode,
      showGrid,
      showSkeleton,
      environmentOverride: envOverride,
      gradeOverride,
      skinOverrides,
      emotionOverrides: cleanEmotions,
    };
  }, [renderMode, showGrid, showSkeleton, envOverride, gradeOverride, skinOverrides, emotionOverrides]);

  const { svg, telemetry } = useMemo(
    () => composeSceneFrame(scene, currentTime, renderOptions),
    [scene, currentTime, renderOptions]
  );

  const handleStepFrame = (delta: number) => {
    setIsPlaying(false);
    setCurrentTime((t) => {
      const next = t + delta / scene.fps;
      if (next < 0) return scene.duration - 1 / scene.fps;
      if (next >= scene.duration) return 0;
      return next;
    });
  };

  const handleJumpToTime = (t: number) => {
    setActiveTab('stage');
    setStageMode('vector');
    setIsPlaying(false);
    setCurrentTime(Math.max(0, Math.min(scene.duration - 0.01, t)));
  };

  const navItems: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'stage', label: 'Stage' },
    { id: 'library', label: 'Asset Library' },
    { id: 'json', label: 'Scene JSON' },
    { id: 'qa', label: 'Visual QA' },
  ];

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0D0F14] text-[#E6E9F0]">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="h-14 px-6 border-b border-[#1E2330] bg-[#10131A] flex items-center justify-between gap-8 shrink-0">
        <span className="text-[15px] font-bold tracking-tight text-white whitespace-nowrap shrink-0 font-['Plus_Jakarta_Sans']">
          Kinetica Director
        </span>

        <nav className="flex items-center gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-white' : 'text-[#8C95AA] hover:text-[#D6DDF0]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-amber-500" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={isRendering}
            onClick={() => {
              setActiveTab('qa');
              handleTriggerRender(720);
            }}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0D0F14] bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isRendering && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            {isRendering ? 'Rendering MP4...' : 'Render MP4'}
          </button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {activeTab === 'stage' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[276px_1fr_276px] overflow-hidden">
              {/* Left Rail: Demo Presets, Camera Shots & Scene Controls */}
              <aside className="hidden lg:flex flex-col border-r border-[#1E2330] bg-[#10131A] overflow-y-auto p-4 space-y-5">
                {/* Scene Preset Switcher */}
                <div className="pb-4 border-b border-[#1C212E]">
                  <h2 className="text-xs font-semibold text-white mb-2">Demo Storyboard</h2>
                  <div className="space-y-1.5">
                    {DEMO_PRESETS.map((preset) => {
                      const active = scene.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSwitchPreset(preset.scene)}
                          className={`w-full px-2.5 py-2 rounded-md text-left border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1D2434] border-amber-500/60 text-white'
                              : 'bg-[#141720] border-[#212736] text-[#9AA3B8] hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-semibold truncate">{preset.label}</div>
                          <div className="text-[10px] text-[#7E889F] mt-0.5 truncate">{preset.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Camera Director Shots */}
                <div>
                  <div className="flex items-baseline justify-between mb-2">
                    <h2 className="text-xs font-semibold text-white">Camera Director</h2>
                    <span className="text-[11px] font-mono text-[#6E7890]">{scene.cameraShots.length} shots</span>
                  </div>
                  <div className="space-y-1">
                    {scene.cameraShots.map((shot) => {
                      const active = telemetry.camera.shotId === shot.id;
                      return (
                        <button
                          key={shot.id}
                          type="button"
                          onClick={() => {
                            setStageMode('vector');
                            setCurrentTime(shot.start + 0.05);
                          }}
                          className={`w-full px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1D2434] text-white'
                              : 'text-[#9AA3B8] hover:bg-[#161B27] hover:text-[#E6E9F0]'
                          }`}
                        >
                          <div className="text-xs font-medium truncate">{shot.label}</div>
                          <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#6E7890] mt-0.5 tabular-nums">
                            <span>{shot.start.toFixed(1)}s – {shot.end.toFixed(1)}s</span>
                            <span aria-hidden="true">·</span>
                            <span>{shot.from.zoom.toFixed(1)}x→{shot.to.zoom.toFixed(1)}x</span>
                            {shot.transition && shot.transition !== 'cut' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-400/80">{shot.transition}</span>
                              </>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Environment & Lighting Override */}
                <div className="pt-4 border-t border-[#1C212E] space-y-3">
                  <div className="flex items-baseline justify-between">
                    <h2 className="text-xs font-semibold text-white">Environment & Grade</h2>
                    {(envOverride || gradeOverride) && (
                      <button
                        type="button"
                        onClick={() => {
                          setEnvOverride(undefined);
                          setGradeOverride(undefined);
                        }}
                        className="text-[10px] text-amber-400 hover:underline cursor-pointer"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#7E889F] mb-1">2.5D Set</label>
                    <select
                      value={envOverride ?? ''}
                      onChange={(e) => setEnvOverride((e.target.value || undefined) as EnvironmentId | undefined)}
                      className="w-full px-2.5 py-1.5 text-xs bg-[#161A24] border border-[#252C3D] rounded-md text-[#E6E9F0] focus:outline-none focus:border-amber-500/70"
                    >
                      <option value="">Follow Shot Timeline</option>
                      {ENVIRONMENT_CATALOG.map((env) => (
                        <option key={env.id} value={env.id}>
                          {env.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#7E889F] mb-1">Color Grade</label>
                    <select
                      value={gradeOverride ?? ''}
                      onChange={(e) => setGradeOverride((e.target.value || undefined) as ColorGradeId | undefined)}
                      className="w-full px-2.5 py-1.5 text-xs bg-[#161A24] border border-[#252C3D] rounded-md text-[#E6E9F0] focus:outline-none focus:border-amber-500/70"
                    >
                      <option value="">Follow Shot Timeline</option>
                      {COLOR_GRADE_CATALOG.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* QA Overlays */}
                <div className="pt-4 border-t border-[#1C212E] space-y-2.5">
                  <h2 className="text-xs font-semibold text-white">Viewport Overlays</h2>
                  <label className="flex items-center justify-between text-xs text-[#A5AFC4] cursor-pointer py-1">
                    <span>Rule-of-Thirds & Safe Area</span>
                    <input
                      type="checkbox"
                      checked={showGrid}
                      onChange={(e) => setShowGrid(e.target.checked)}
                      className="accent-amber-500"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-[#A5AFC4] cursor-pointer py-1">
                    <span>2-Bone IK Skeleton Overlay</span>
                    <input
                      type="checkbox"
                      checked={showSkeleton}
                      onChange={(e) => setShowSkeleton(e.target.checked)}
                      className="accent-amber-500"
                    />
                  </label>
                </div>
              </aside>

              {/* Center Stage Anchor */}
              <section className="min-h-0 flex flex-col bg-[#0B0D12]">
                <StageViewport
                  scene={scene}
                  renderOptions={renderOptions}
                  renderMode={renderMode}
                  svgMarkup={svg}
                  telemetry={telemetry}
                  duration={scene.duration}
                  fps={scene.fps}
                  isPlaying={isPlaying}
                  playbackRate={playbackRate}
                  stageMode={stageMode}
                  mp4Url={mp4Url}
                  mp4SizeBytes={mp4SizeBytes}
                  onTogglePlay={() => setIsPlaying((p) => !p)}
                  onStepFrame={handleStepFrame}
                  onReset={() => {
                    setCurrentTime(0);
                    setIsPlaying(true);
                  }}
                  onChangeRate={setPlaybackRate}
                  onChangeStageMode={setStageMode}
                  onChangeRenderMode={setRenderMode}
                />
              </section>

              {/* Right Rail: Cast Skin Swapper & Frame Inspector */}
              <aside className="hidden lg:flex flex-col border-l border-[#1E2330] bg-[#10131A] overflow-y-auto p-4 space-y-6">
                <div>
                  <h2 className="text-xs font-semibold text-white mb-3">Cast & Live Skin Swap</h2>
                  <div className="space-y-4">
                    {scene.characters.map((ch) => {
                      const liveChar = telemetry.characters.find((c) => c.id === ch.id);
                      const isBean = ch.rigStyle === 'vinnobrain_bean';
                      const skinOptions = isBean ? Object.values(BEAN_SKIN_REGISTRY) : Object.values(SKIN_REGISTRY);
                      return (
                        <div key={ch.id} className="pb-4 border-b border-[#1A1F2B] last:border-b-0 last:pb-0 space-y-2">
                          <div className="flex items-baseline justify-between">
                            <span className="text-xs font-semibold text-[#E6E9F0]">{ch.name}</span>
                            <span className="text-[11px] font-mono text-amber-400">
                              {liveChar?.emotion ?? 'neutral'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] font-mono text-[#7E889F]">
                            <span className="truncate">Clip: {liveChar?.clip ?? 'idle'}</span>
                            <span className="shrink-0 ml-2 text-[#9AA3B8]">
                              viseme: {liveChar?.viseme ?? 'rest'}
                            </span>
                          </div>
                          <div>
                            <label className="block text-[10px] text-[#7E889F] mb-1">Interchangeable Skin</label>
                            <select
                              value={skinOverrides[ch.id] ?? ''}
                              onChange={(e) =>
                                setSkinOverrides((prev) => {
                                  const next = { ...prev };
                                  if (!e.target.value) {
                                    delete next[ch.id];
                                  } else {
                                    next[ch.id] = e.target.value as SkinId;
                                  }
                                  return next;
                                })
                              }
                              className="w-full px-2 py-1.5 text-xs bg-[#161A24] border border-[#252C3D] rounded-md text-[#E6E9F0] focus:outline-none focus:border-amber-500/70"
                            >
                              <option value="">Follow Timeline</option>
                              {skinOptions.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] text-[#7E889F] mb-1">Emotion Override</label>
                            <select
                              value={emotionOverrides[ch.id] ?? ''}
                              onChange={(e) =>
                                setEmotionOverrides((prev) => ({
                                  ...prev,
                                  [ch.id]: e.target.value as EmotionId | '',
                                }))
                              }
                              className="w-full px-2 py-1.5 text-xs bg-[#161A24] border border-[#252C3D] rounded-md text-[#E6E9F0] focus:outline-none focus:border-amber-500/70"
                            >
                              <option value="">Follow Timeline</option>
                              {EMOTION_LIST.map((em) => (
                                <option key={em.id} value={em.id}>
                                  {em.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Live Frame Coordinates (Tabular Inspector) */}
                <div className="pt-4 border-t border-[#1C212E]">
                  <h2 className="text-xs font-semibold text-white mb-2.5">Frame Inspector</h2>
                  <dl className="space-y-1.5 text-xs font-mono tabular-nums">
                    <div className="flex justify-between">
                      <dt className="text-[#7E889F]">Render Mode</dt>
                      <dd className="text-amber-400">{telemetry.renderMode}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#7E889F]">SVG Assets</dt>
                      <dd className="text-[#D6DDF0]">{telemetry.mountedSvgAssets} mounted</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#7E889F]">Remotion Spring</dt>
                      <dd className="text-[#D6DDF0]">{telemetry.camera.usedRemotionSpring ? 'Active' : 'Easing'}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#7E889F]">Zoom / Roll</dt>
                      <dd className="text-[#D6DDF0]">
                        {telemetry.camera.zoom.toFixed(2)}x · {telemetry.camera.roll.toFixed(1)}°
                      </dd>
                    </div>
                    {telemetry.props.map((pr) => (
                      <div key={pr.id} className="flex justify-between">
                        <dt className="text-[#7E889F] truncate mr-2">{pr.id}</dt>
                        <dd className="text-[#D6DDF0] shrink-0">
                          {Math.round(pr.pos.x)}, {Math.round(pr.pos.y)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </aside>
            </div>

            {/* Bottom Interactive Multi-Track Timeline */}
            <TimelineDock
              scene={scene}
              currentTime={currentTime}
              onSeek={(t) => {
                setStageMode('vector');
                setCurrentTime(t);
              }}
            />
          </div>
        )}

        {activeTab === 'library' && <AssetLibraryView />}

        {activeTab === 'json' && (
          <SceneJsonView
            scene={scene}
            onApplyScene={(next) => {
              setScene(next);
              setEnvOverride(undefined);
              setGradeOverride(undefined);
              setSkinOverrides({});
              setEmotionOverrides({});
              setCurrentTime(0);
            }}
          />
        )}

        {activeTab === 'qa' && (
          <VisualQAView
            keyframes={keyframes}
            mp4Url={mp4Url}
            mp4SizeBytes={mp4SizeBytes}
            updatedAt={updatedAt}
            beforeAfterUrl={beforeAfterUrl}
            benchmark={benchmark}
            isRendering={isRendering}
            renderError={renderError}
            onTriggerRender={handleTriggerRender}
            onJumpToTime={handleJumpToTime}
          />
        )}
      </main>
    </div>
  );
}
