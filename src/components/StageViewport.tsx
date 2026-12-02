import React from 'react';
import { Player } from '@remotion/player';
import {
  Clapperboard,
  Download,
  Film,
  Layers,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { ComposedFrameTelemetry, RenderMode, RenderOptions, SceneDocument } from '../engine/types';
import { KineticaRemotionComposition } from '../remotion/KineticaRemotionComposition';

export type StagePlaybackMode = 'vector' | 'remotion' | 'mp4';

interface StageViewportProps {
  scene: SceneDocument;
  renderOptions: RenderOptions;
  renderMode: RenderMode;
  svgMarkup: string;
  telemetry: ComposedFrameTelemetry;
  duration: number;
  fps: number;
  isPlaying: boolean;
  playbackRate: number;
  stageMode: StagePlaybackMode;
  mp4Url: string | null;
  mp4SizeBytes: number;
  onTogglePlay: () => void;
  onStepFrame: (delta: number) => void;
  onReset: () => void;
  onChangeRate: (rate: number) => void;
  onChangeStageMode: (mode: StagePlaybackMode) => void;
  onChangeRenderMode: (mode: RenderMode) => void;
}

function formatTimecode(sec: number, fps: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const frames = Math.floor((clamped % 1) * fps);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(frames).padStart(2, '0')}`;
}

export const StageViewport: React.FC<StageViewportProps> = ({
  scene,
  renderOptions,
  renderMode,
  svgMarkup,
  telemetry,
  duration,
  fps,
  isPlaying,
  playbackRate,
  stageMode,
  mp4Url,
  mp4SizeBytes,
  onTogglePlay,
  onStepFrame,
  onReset,
  onChangeRate,
  onChangeStageMode,
  onChangeRenderMode,
}) => {
  const durationInFrames = Math.max(1, Math.round(scene.duration * scene.fps));

  return (
    <div className="flex flex-col items-center justify-between h-full px-6 py-4 min-h-0">
      {/* Stage Top Bar: Playback Mode + Before/After Engine Toggle */}
      <div className="w-full max-w-[600px] flex items-center justify-between gap-3 mb-3 shrink-0">
        <div className="flex items-center gap-1 p-1 bg-[#151821] border border-[#222736] rounded-lg">
          <button
            type="button"
            onClick={() => onChangeStageMode('vector')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              stageMode === 'vector'
                ? 'bg-[#23293A] text-white'
                : 'text-[#8C95AA] hover:text-[#E6E9F0]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Vector
          </button>
          <button
            type="button"
            onClick={() => onChangeStageMode('remotion')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              stageMode === 'remotion'
                ? 'bg-[#23293A] text-amber-300'
                : 'text-[#8C95AA] hover:text-[#E6E9F0]'
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            Remotion
          </button>
          <button
            type="button"
            onClick={() => onChangeStageMode('mp4')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              stageMode === 'mp4'
                ? 'bg-[#23293A] text-white'
                : 'text-[#8C95AA] hover:text-[#E6E9F0]'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            MP4
          </button>
        </div>

        {/* Before / After Live Comparison Switch */}
        {stageMode !== 'mp4' ? (
          <div className="flex items-center gap-1 p-1 bg-[#151821] border border-[#222736] rounded-lg">
            <button
              type="button"
              onClick={() => onChangeRenderMode('hybrid_svg')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                renderMode === 'hybrid_svg'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-[#7F889E] hover:text-[#E6E9F0]'
              }`}
            >
              Hybrid SVG
            </button>
            <button
              type="button"
              onClick={() => onChangeRenderMode('procedural_legacy')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                renderMode === 'procedural_legacy'
                  ? 'bg-[#252C3D] text-white'
                  : 'text-[#7F889E] hover:text-[#E6E9F0]'
              }`}
            >
              Legacy Before
            </button>
          </div>
        ) : (
          <div className="text-xs text-[#8C95AA] font-mono tabular-nums truncate">
            {telemetry.camera.shotLabel}
          </div>
        )}
      </div>

      {/* 9:16 Vertical Video Stage */}
      <div className="relative flex-1 w-full flex items-center justify-center min-h-0">
        <div className="relative h-full max-h-[640px] aspect-[9/16] bg-[#08090D] rounded-xl overflow-hidden border border-[#242A3A] shadow-2xl shadow-black/50">
          {stageMode === 'vector' ? (
            <div
              className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          ) : stageMode === 'remotion' ? (
            <Player
              component={KineticaRemotionComposition}
              inputProps={{
                scene,
                renderOptions,
                showChapterPill: true,
              }}
              durationInFrames={durationInFrames}
              fps={scene.fps}
              compositionWidth={scene.width}
              compositionHeight={scene.height}
              controls
              loop
              autoPlay
              style={{ width: '100%', height: '100%' }}
            />
          ) : mp4Url ? (
            <video
              key={mp4Url}
              src={mp4Url}
              controls
              playsInline
              loop
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#8C95AA]">
              <Film className="w-8 h-8 mb-3 text-[#5E677D]" />
              <p className="text-sm text-[#E6E9F0] font-medium mb-1">No MP4 rendered yet</p>
              <p className="text-xs leading-relaxed">
                Click Render MP4 in the top bar to export a deterministic H.264 vertical video.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Transport Controls */}
      <div className="w-full max-w-[600px] flex items-center justify-between gap-4 mt-3 pt-3 border-t border-[#1C212E] shrink-0">
        {stageMode === 'vector' ? (
          <>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onReset}
                title="Jump to start"
                className="p-2 rounded-md text-[#9AA3B8] hover:text-white hover:bg-[#1A1F2D] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onStepFrame(-1)}
                title="Previous frame"
                className="p-2 rounded-md text-[#9AA3B8] hover:text-white hover:bg-[#1A1F2D] transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-[#0D0F14] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => onStepFrame(1)}
                title="Next frame"
                className="p-2 rounded-md text-[#9AA3B8] hover:text-white hover:bg-[#1A1F2D] transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums text-[#C8D0E0]">
              <span>
                {formatTimecode(telemetry.timeSec, fps)}
                <span className="text-[#5E677D]"> / {formatTimecode(duration, fps)}</span>
              </span>
              <span className="text-[#5E677D]">·</span>
              <span className="text-[#8C95AA]">F{String(telemetry.frameIndex).padStart(3, '0')}</span>
              <span className="text-[#5E677D]">·</span>
              <span className="text-amber-400/90">{telemetry.mountedSvgAssets} SVG</span>
            </div>

            <div className="flex items-center gap-1">
              {[0.5, 1].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onChangeRate(rate)}
                  className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                    playbackRate === rate
                      ? 'bg-[#23293A] text-amber-400'
                      : 'text-[#7F889E] hover:text-[#E6E9F0]'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </>
        ) : stageMode === 'remotion' ? (
          <div className="w-full flex items-center justify-between text-xs text-[#8C95AA] tabular-nums">
            <span className="text-[#D6DDF0] font-medium">
              @remotion/player · Spring Camera + Shot Transitions
            </span>
            <span className="font-mono text-[#7E889F]">
              {scene.width}×{scene.height} · {scene.fps} fps · {durationInFrames} frames
            </span>
          </div>
        ) : (
          <div className="w-full flex items-center justify-between text-xs text-[#8C95AA]">
            <div className="flex items-center gap-2 tabular-nums">
              <span>9:16 H.264 MP4</span>
              <span aria-hidden="true">·</span>
              <span>30 fps</span>
              {mp4SizeBytes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{(mp4SizeBytes / (1024 * 1024)).toFixed(2)} MB</span>
                </>
              )}
            </div>
            {mp4Url && (
              <a
                href={mp4Url}
                download="hybrid-poc-demo.mp4"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1D2230] hover:bg-[#272E40] text-[#E6E9F0] font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download MP4
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
