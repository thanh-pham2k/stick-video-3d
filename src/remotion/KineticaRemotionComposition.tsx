/**
 * Remotion Composition Wrapper for Kinetica Director
 * Uses genuine Remotion primitives (`AbsoluteFill`, `useCurrentFrame`, `useVideoConfig`, `spring`, `interpolate`)
 * to play back Hybrid SVG + Remotion Spring scenes deterministically inside `@remotion/player`
 * with exact frame parity to the headless Resvg + FFmpeg MP4 exporter.
 */

import React, { useMemo } from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { composeSceneFrame } from '../engine/sceneComposer';
import type { RenderOptions, SceneDocument } from '../engine/types';

export interface KineticaRemotionProps {
  scene: SceneDocument;
  renderOptions?: RenderOptions;
  showChapterPill?: boolean;
}

export const KineticaRemotionComposition: React.FC<KineticaRemotionProps> = ({
  scene,
  renderOptions = {},
  showChapterPill = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeSec = frame / fps;

  const composed = useMemo(
    () => composeSceneFrame(scene, timeSec, renderOptions),
    [scene, timeSec, renderOptions]
  );

  // Subtle Remotion spring intro reveal for optional subtle shot-card overlay
  const introSpring = spring({
    frame,
    fps,
    durationInFrames: 24,
    config: { damping: 16, stiffness: 130, mass: 0.8 },
  });
  const introOpacity = interpolate(frame, [0, 12, 58, 72], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const introY = interpolate(introSpring, [0, 1], [18, 0]);

  return (
    <AbsoluteFill style={{ backgroundColor: '#090A0D', overflow: 'hidden' }}>
      <div
        style={{ width: '100%', height: '100%' }}
        dangerouslySetInnerHTML={{ __html: composed.svg }}
      />
      {showChapterPill && introOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: 48,
            bottom: 132,
            opacity: introOpacity,
            transform: `translateY(${introY}px)`,
            background: 'rgba(13, 15, 20, 0.72)',
            border: '1px solid rgba(255, 224, 156, 0.28)',
            borderRadius: 12,
            padding: '12px 20px',
            color: '#FAF6EE',
            fontFamily: 'Plus Jakarta Sans, sans-serif',
            backdropFilter: 'blur(6px)',
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '0.02em' }}>
            {scene.title}
          </div>
          <div style={{ fontSize: 13, color: '#E2C99A', marginTop: 2 }}>
            Hybrid SVG Assets · Remotion Spring Camera
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
