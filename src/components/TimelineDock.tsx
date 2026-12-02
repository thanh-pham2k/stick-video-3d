import React, { useRef } from 'react';
import type { SceneDocument } from '../engine/types';

interface TimelineDockProps {
  scene: SceneDocument;
  currentTime: number;
  onSeek: (timeSec: number) => void;
}

export const TimelineDock: React.FC<TimelineDockProps> = ({ scene, currentTime, onSeek }) => {
  const trackAreaRef = useRef<HTMLDivElement>(null);

  const handlePointerEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = trackAreaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * scene.duration);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    handlePointerEvent(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    handlePointerEvent(e);
  };

  const playheadPct = Math.max(0, Math.min(100, (currentTime / scene.duration) * 100));
  const ticks = Array.from({ length: Math.ceil(scene.duration) + 1 }, (_, i) => i);

  return (
    <div className="border-t border-[#1E2330] bg-[#11141C] select-none shrink-0">
      <div className="grid grid-cols-[152px_1fr]">
        {/* Left Track Labels */}
        <div className="border-r border-[#1E2330] text-[11px] text-[#858FA6]">
          <div className="h-7 px-3 flex items-center justify-between border-b border-[#1A1F2B] font-mono text-[10px] text-[#687289]">
            <span>Timeline</span>
            <span>{scene.duration.toFixed(1)}s</span>
          </div>
          <div className="h-8 px-3 flex items-center border-b border-[#181C27] text-[#C5CDDF] font-medium">
            Camera Shots
          </div>
          {scene.characters.map((ch) => (
            <div
              key={ch.id}
              className="h-8 px-3 flex items-center border-b border-[#181C27] truncate"
            >
              {ch.name} · Motion
            </div>
          ))}
          <div className="h-7 px-3 flex items-center text-[#7E889F]">Props · Interaction</div>
        </div>

        {/* Right Interactive Scrubbable Tracks */}
        <div
          ref={trackAreaRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          className="relative cursor-ew-resize overflow-hidden"
        >
          {/* Time Ruler */}
          <div className="relative h-7 border-b border-[#1A1F2B] bg-[#0E1118]">
            {ticks.map((sec) => {
              const left = (sec / scene.duration) * 100;
              if (left > 99.5) return null;
              return (
                <div
                  key={sec}
                  style={{ left: `${left}%` }}
                  className="absolute top-0 bottom-0 border-l border-[#232938] pl-1 pt-1 text-[10px] font-mono text-[#626C82] tabular-nums"
                >
                  {sec}s
                </div>
              );
            })}
          </div>

          {/* Camera Shots Track */}
          <div className="relative h-8 border-b border-[#181C27]">
            {scene.cameraShots.map((shot, idx) => {
              const left = (shot.start / scene.duration) * 100;
              const width = ((shot.end - shot.start) / scene.duration) * 100;
              const isActive = currentTime >= shot.start && currentTime < shot.end;
              return (
                <div
                  key={shot.id}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  className={`absolute top-1 bottom-1 px-2 flex items-center text-[11px] truncate border-r border-[#0D0F14] rounded-sm transition-colors ${
                    isActive
                      ? 'bg-amber-500/25 text-amber-200 border border-amber-500/45'
                      : idx % 2 === 0
                        ? 'bg-[#1D2333] text-[#B7C0D4]'
                        : 'bg-[#181E2C] text-[#A2ACC2]'
                  }`}
                >
                  <span className="truncate">{shot.label}</span>
                </div>
              );
            })}
          </div>

          {/* Character Motion Tracks */}
          {scene.characters.map((ch) => (
            <div key={ch.id} className="relative h-8 border-b border-[#181C27]">
              {ch.motions.map((seg, i) => {
                const left = (seg.start / scene.duration) * 100;
                const width = ((seg.end - seg.start) / scene.duration) * 100;
                return (
                  <div
                    key={`${ch.id}_${i}`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                    className="absolute top-1 bottom-1 px-2 flex items-center text-[10px] font-mono text-[#9CB2D6] bg-[#162030] border-r border-[#0D0F14] rounded-sm truncate"
                  >
                    <span className="truncate">{seg.clip}</span>
                  </div>
                );
              })}
            </div>
          ))}

          {/* Props Interaction Track */}
          <div className="relative h-7">
            {scene.props[0]?.tracks.map((tr, i) => {
              const left = (tr.start / scene.duration) * 100;
              const width = ((tr.end - tr.start) / scene.duration) * 100;
              return (
                <div
                  key={`prop_${i}`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  className="absolute top-1 bottom-1 px-2 flex items-center text-[10px] font-mono text-[#D5B28C] bg-[#241E1A] border-r border-[#0D0F14] rounded-sm truncate"
                >
                  <span className="truncate">
                    {tr.mode}
                    {tr.holderId ? ` (${tr.holderId})` : ''}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Playhead Indicator Line */}
          <div
            style={{ left: `${playheadPct}%` }}
            className="absolute top-0 bottom-0 w-px bg-amber-400 pointer-events-none z-10"
          >
            <div className="w-2.5 h-2.5 -ml-[4.5px] bg-amber-400 rotate-45 -mt-1" />
          </div>
        </div>
      </div>
    </div>
  );
};
