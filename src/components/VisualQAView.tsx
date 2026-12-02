import React, { useState } from 'react';
import { CheckCircle2, Download, Film, RefreshCw, X } from 'lucide-react';

export interface QAKeyframeInfo {
  id: string;
  time: number;
  label: string;
  file: string;
}

export interface BenchmarkModeStats {
  mode: string;
  avgComposeMs: number;
  avgRasterMs: number;
  avgTotalMs: number;
  avgSvgKb: number;
  avgMountedSvgAssets: number;
  estimatedFpsHeadless: number;
}

export interface BenchmarkReport {
  generatedAt: string;
  sceneId: string;
  externalAssetsLoaded: number;
  registryBytes: number;
  before: BenchmarkModeStats;
  after: BenchmarkModeStats;
  comparisonImage: string;
}

interface VisualQAViewProps {
  keyframes: QAKeyframeInfo[];
  mp4Url: string | null;
  mp4SizeBytes: number;
  updatedAt: string | null;
  beforeAfterUrl: string | null;
  benchmark: BenchmarkReport | null;
  isRendering: boolean;
  renderError: string | null;
  onTriggerRender: (width: 720 | 1080) => void;
  onJumpToTime: (timeSec: number) => void;
}

const QA_ROUNDS = [
  {
    round: 'Round 1–3 · Vin No Brain Bean Rig & Reference Verification',
    findings:
      'Calibrated spherical ivory head (zero neck), rounded bean torso, Bézier stick arms, straight standing IK legs, bold Vietnamese speech bubbles, and weathered ochre courtyard against CEXRH56kpI4.',
  },
  {
    round: 'Round 4 · Hybrid SVG + Remotion POC Inspection (Before vs After)',
    findings:
      'Loaded 12 external .svg assets via SvgAssetLoader + AssetRegistry (Pivot/Socket + deterministic ID Namespacing), added Vietnamese procedural lip-sync visemes, Remotion spring() camera punch-ins, and crossfade / dip_warm transitions. Caught two layout defects on visual inspection: Mother speech bubble clipping Son hair and foreground held enamel tea cup z-sorting behind Mother sleeve (zDepth 1.04). Fixed by splitting foreground props (zDepth > 1.0) above foreground actors and lifting bubble clearance.',
  },
];

const QA_CHECKLIST = [
  {
    area: 'External SVG Loader, Pivot/Socket & ID Namespacing',
    detail: '12 standalone .svg assets (outfits, helmet, rucksack, headscarf, props, backgrounds) mounted cleanly onto IK sockets with zero gradient/clipPath ID collisions.',
    verified: true,
  },
  {
    area: 'Procedural IK + Lip-Sync Visemes Kept Parametric',
    detail: '2-bone IK limbs, eye-gaze tracking, auto-blinking, and 6-viseme Vietnamese speech lip-sync animate dynamically inside the Hybrid SVG rig.',
    verified: true,
  },
  {
    area: 'Remotion Spring Camera & Smooth Shot Transitions',
    detail: 'Real Remotion spring() / interpolate() punch-ins, whip_zoom, dip_warm, and dual-layer crossfade transitions run identically in @remotion/player and headless MP4.',
    verified: true,
  },
  {
    area: 'Cinematic Lighting & Optical Polish',
    detail: 'Diagonal afternoon sun shafts, top-right optical sun bloom halo, drifting dust motes, and subtle 12fps analog film grain (100% Resvg safe, zero feGaussianBlur).',
    verified: true,
  },
];

export const VisualQAView: React.FC<VisualQAViewProps> = ({
  keyframes,
  mp4Url,
  mp4SizeBytes,
  updatedAt,
  beforeAfterUrl,
  benchmark,
  isRendering,
  renderError,
  onTriggerRender,
  onJumpToTime,
}) => {
  const [selectedFrame, setSelectedFrame] = useState<QAKeyframeInfo | null>(null);

  return (
    <div className="h-full overflow-y-auto px-8 py-6">
      <div className="max-w-[1260px] mx-auto space-y-8">
        {/* Top Export & Artifact Summary */}
        <section className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#1E2330]">
          <div>
            <h2 className="text-base font-semibold text-white">Visual QA · Hybrid SVG + Remotion Benchmark & MP4</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#8C95AA] mt-1 tabular-nums">
              <span>Codec: H.264 (yuv420p)</span>
              <span aria-hidden="true">·</span>
              <span>9:16 Vertical @ 30 fps</span>
              {mp4SizeBytes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{(mp4SizeBytes / (1024 * 1024)).toFixed(2)} MB</span>
                </>
              )}
              {updatedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Rendered {new Date(updatedAt).toLocaleTimeString()}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {mp4Url && (
              <a
                href={mp4Url}
                download="hybrid-poc-demo.mp4"
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E6E9F0] bg-[#181D29] hover:bg-[#232A3B] border border-[#272F42] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download MP4
              </a>
            )}
            <button
              type="button"
              disabled={isRendering}
              onClick={() => onTriggerRender(720)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0D0F14] bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRendering ? 'animate-spin' : ''}`} />
              {isRendering ? 'Rendering MP4...' : 'Re-Render 720p MP4'}
            </button>
          </div>
        </section>

        {renderError && (
          <div className="px-4 py-3 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200">
            Render error: {renderError}
          </div>
        )}

        {/* Before vs After Comparison & Measured Benchmark */}
        {(beforeAfterUrl || benchmark) && (
          <section className="pb-6 border-b border-[#1E2330] space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                00. Before (Procedural Legacy) vs After (Hybrid SVG + Remotion)
              </h3>
              <span className="text-xs text-[#7E889F]">
                Top row: Legacy Procedural · Bottom row: Hybrid External SVG + Lip-Sync + Optical Bloom
              </span>
            </div>

            {beforeAfterUrl && (
              <div className="rounded-xl overflow-hidden border border-[#222736] bg-[#0B0D12]">
                <img
                  src={beforeAfterUrl}
                  alt="Before vs After Hybrid SVG Comparison"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block"
                />
              </div>
            )}

            {benchmark && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-[#202636] bg-[#12151E]">
                  <div className="text-xs font-semibold text-[#9AA3B8] mb-2">
                    BEFORE · Pure Procedural Legacy
                  </div>
                  <dl className="grid grid-cols-2 gap-y-1.5 text-xs font-mono tabular-nums">
                    <dt className="text-[#7E889F]">Compose Time</dt>
                    <dd className="text-right text-[#E6E9F0]">{benchmark.before.avgComposeMs} ms/f</dd>
                    <dt className="text-[#7E889F]">Resvg Raster</dt>
                    <dd className="text-right text-[#E6E9F0]">{benchmark.before.avgRasterMs} ms/f</dd>
                    <dt className="text-[#7E889F]">SVG Payload</dt>
                    <dd className="text-right text-[#E6E9F0]">{benchmark.before.avgSvgKb} KB</dd>
                    <dt className="text-[#7E889F]">External .svg Assets</dt>
                    <dd className="text-right text-[#9AA3B8]">{benchmark.before.avgMountedSvgAssets} / frame</dd>
                  </dl>
                </div>

                <div className="p-4 rounded-lg border border-amber-500/40 bg-[#141822]">
                  <div className="text-xs font-semibold text-amber-400 mb-2">
                    AFTER · Hybrid SVG + Remotion ({benchmark.externalAssetsLoaded} External .svg Files)
                  </div>
                  <dl className="grid grid-cols-2 gap-y-1.5 text-xs font-mono tabular-nums">
                    <dt className="text-[#7E889F]">Compose Time</dt>
                    <dd className="text-right text-emerald-400">{benchmark.after.avgComposeMs} ms/f</dd>
                    <dt className="text-[#7E889F]">Resvg Raster</dt>
                    <dd className="text-right text-[#E6E9F0]">{benchmark.after.avgRasterMs} ms/f</dd>
                    <dt className="text-[#7E889F]">SVG Payload</dt>
                    <dd className="text-right text-[#E6E9F0]">{benchmark.after.avgSvgKb} KB</dd>
                    <dt className="text-[#7E889F]">External .svg Assets</dt>
                    <dd className="text-right text-amber-300">{benchmark.after.avgMountedSvgAssets} / frame</dd>
                  </dl>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Extracted PNG Keyframes Grid */}
        <section>
          <div className="flex items-baseline justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">01. Extracted POC Render Keyframes (8 Story Beats)</h3>
            <span className="text-xs text-[#7E889F]">Click any frame to inspect full resolution or jump to timestamp</span>
          </div>

          {keyframes.length === 0 ? (
            <div className="p-10 rounded-xl border border-[#222736] bg-[#12151E] text-center">
              <Film className="w-7 h-7 text-[#5E677D] mx-auto mb-2" />
              <p className="text-sm text-[#D6DDF0] font-medium">No rendered keyframes found</p>
              <p className="text-xs text-[#858FA6] mt-1">
                Click Re-Render 720p MP4 to extract fresh PNG keyframes from the active scene.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {keyframes.map((kf) => (
                <div
                  key={kf.id}
                  className="group border border-[#202636] rounded-lg overflow-hidden bg-[#12151E] hover:border-[#343E57] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFrame(kf)}
                    className="block w-full aspect-[9/16] bg-[#090B10] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={`${kf.file}?v=${updatedAt ?? '1'}`}
                      alt={kf.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  </button>
                  <div className="p-3 border-t border-[#1D2230]">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-amber-400 tabular-nums">
                      <span>{kf.id.toUpperCase()}</span>
                      <button
                        type="button"
                        onClick={() => onJumpToTime(kf.time)}
                        className="text-[#8C95AA] hover:text-white underline-offset-2 hover:underline cursor-pointer"
                      >
                        t = {kf.time.toFixed(1)}s
                      </button>
                    </div>
                    <p className="text-xs text-[#D6DDF0] mt-1 leading-snug">{kf.label}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Visual QA Audit Log & Checklist */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-4 border-t border-[#1E2330]">
          <section>
            <h3 className="text-sm font-semibold text-white mb-4">02. Verified Visual QA Checklist</h3>
            <div className="divide-y divide-[#1C212E] border border-[#1E2330] rounded-lg bg-[#12151E]">
              {QA_CHECKLIST.map((item) => (
                <div key={item.area} className="p-3.5 flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-[#E6E9F0]">{item.area}</div>
                    <p className="text-xs text-[#8C95AA] mt-0.5 leading-relaxed">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-white mb-4">03. Iterative Visual Refinement Log</h3>
            <div className="divide-y divide-[#1C212E] border border-[#1E2330] rounded-lg bg-[#12151E]">
              {QA_ROUNDS.map((r) => (
                <div key={r.round} className="p-3.5">
                  <div className="text-xs font-semibold text-amber-400">{r.round}</div>
                  <p className="text-xs text-[#A5AFC4] mt-1 leading-relaxed">{r.findings}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Full-Resolution Frame Lightbox */}
      {selectedFrame && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setSelectedFrame(null)}
        >
          <div
            className="relative max-h-[90vh] flex flex-col items-center bg-[#12151E] border border-[#262D3F] rounded-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between gap-6 mb-3">
              <div className="text-xs text-[#E6E9F0] font-medium">
                {selectedFrame.label} · <span className="font-mono text-amber-400">t = {selectedFrame.time.toFixed(1)}s</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFrame(null)}
                className="p-1 text-[#8C95AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={`${selectedFrame.file}?v=${updatedAt ?? '1'}`}
              alt={selectedFrame.label}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] w-auto rounded-lg border border-[#222838]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
