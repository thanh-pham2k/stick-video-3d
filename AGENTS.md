# AGENTS.md — Kinetica Director Production Playbook

> **Role**: Senior Animation Engineer, Art Director & Software Architect guide for producing new 9:16 storytelling videos using the Reusable 2.5D Animation Engine with minimal token spend and zero engine rewrites.

---

## 1. Architecture & Stack Decision

### Why Deterministic 2.5D SVG + `@resvg/resvg-js` + `ffmpeg`?

| Stack Evaluated | Strengths | Why Chosen / Not Chosen |
|---|---|---|
| **Three.js** | True 3D camera orbit, PBR lighting | Overengineered for stylized 2D/2.5D narrative shorts; requires GLTF rig/blendshape pipelines or risks plastic primitive avatars. |
| **Remotion** | React composition & deterministic frame model | Heavy headless Chromium dependency per render. **We adopted Remotion's core architectural insight** — pure deterministic frame rendering `composeSceneFrame(scene, timeSec)` — without the browser render overhead. |
| **PixiJS** | High-throughput WebGL sprite batching | Lacks lossless vector crispness under 2.5x facial close-up zooms and requires GPU/WebGL context for headless export. |
| **Modular 2.5D SVG Engine + Resvg + FFmpeg (Selected)** | Resolution-independent crisp vector rigs, unified Browser 60fps & Headless CLI MP4 renderer, zero WebGL flakiness, rapid iteration (~3s QA keyframes, ~25–45s full 14s MP4). | **Best balance of visual craft, low token cost, deterministic reproducibility, and extensibility.** |

### Modular Engine Map (`src/engine/`)

1. **`types.ts`** — Versioned `SceneDocument` JSON contract (`1.0.0`), rig poses, clips, emotions, props, camera shots, and lighting.
2. **`math.ts`** — Deterministic Mulberry32 PRNG, smooth 1D handheld noise, easing curves, and **2-Bone Analytical Inverse Kinematics (`solveTwoBoneIK`)**.
3. **`characterFactory.ts`** — Reusable articulated SVG rig with seamless 2-segment IK limbs, 3/4 ellipsoid facial geometry, and **4 interchangeable skins** (`ochre_trench`, `slate_hoodie`, `sage_blazer`, `crimson_bomber`) + **4 hairstyles** (`espresso_bob`, `tousled_crop`, `sleek_bun`, `wavy_part`).
4. **`emotionEngine.ts`** — **9 reusable emotion presets** (`neutral`, `exhausted`, `dejected`, `surprised`, `curious`, `warm_smile`, `touched`, `cheerful`, `determined`) with smooth crossfading, deterministic blinking, posture slump coupling, and world/character/prop `lookAt` pupil tracking.
5. **`animationEngine.ts`** — **12 reusable parametric motion clips** (`idle_breathe`, `slumped_sit`, `seated_attentive`, `walk_in`, `carry_walk`, `reach_place`, `slide_push`, `lean_counter`, `nod_warm`, `reach_pickup_hold`, `toast_cheers`, `wave_subtle`) with weighted clip blending and secondary hair/coat sway.
6. **`interactionEngine.ts`** — Two-pass physical prop solver: Pre-IK (`driveHandIK`) directs hands accurately onto sliding/pickup props; Post-IK locks carried props (`held_right` / `held_left`) directly to solved wrist sockets with grounded surface shadows.
7. **`environmentFactory.ts`** — Multi-depth 2.5D layered sets (`midnight_cafe_counter`, `golden_hour_studio`) with 1-point perspective projection, architectural furniture, and reusable props (`steaming_mug`, `folded_note`).
8. **`cameraDirector.ts`** — Multi-shot timeline with zoom/pan/roll curves, organic handheld micro-drift, and depth-based parallax projection (`z = 0.34` far, `0.72` mid, `1.0` hero, `1.24` foreground).
9. **`lightingVfx.ts`** — Lamp-locked volumetric light cones, deterministic diagonal rain sheets, drifting warm dust motes, and filmic color-grading overlays (`warm_noir`, `golden_hour`, `cool_rain`).
10. **`sceneComposer.ts`** — Pure deterministic compositor driving both the interactive React Studio and headless MP4 CLI renderer identically.

---

## 2. Producing a New Storytelling Video (Zero Engine Rewrite Workflow)

To create a brand-new 10–20s vertical video, **do NOT modify engine files unless a genuinely missing capability is required**. Instead:

1. **Duplicate the Scene JSON**: Copy `src/scenes/golden-demo.scene.json` to `src/scenes/<new-story>.scene.json`. Validate against `src/scenes/scene.schema.json`.
2. **Cast Characters from the Reusable Library**:
   - Pick any `skin` (`ochre_trench`, `slate_hoodie`, `sage_blazer`, `crimson_bomber`), `hairStyle`, `glasses`, `seated`, and `initialFacing`.
   - Never redraw a full character atlas — add a new entry to `SKIN_REGISTRY` in `characterFactory.ts` only if a new outfit color/style is required.
3. **Block Motions & Prop Interactions**:
   - Chain reusable clips in `character.motions[]` with `start`, `end`, `blendIn`, and optional `fromPos`/`toPos`.
   - Attach props in `props[]` using `mode: "held_right" | "slide" | "world"`. Enable `driveHandIK: true` whenever a character's hand must push or reach a prop on a surface.
4. **Direct Emotions & Gaze**:
   - Keyframe `character.emotions[]` with `emotion`, `intensity`, and `lookAt` (`{ "type": "character", "id": "..." }` or `{ "type": "prop", "id": "..." }`).
5. **Direct Camera Shots**:
   - Define 4–6 shots in `cameraShots[]` mixing wide establishes (`zoom: 1.0–1.15`), medium two-shots (`1.25–1.4`), and intimate close-ups (`1.85–2.15`, `bgBlur: 0.65`).
   - Avoid slicing a secondary character's face on frame edges during solo close-ups.
6. **Run Fast Visual QA Loop (Keyframes First)**:
   ```bash
   npx tsx scripts/render-video.ts --keyframes-only --scene=src/scenes/<new-story>.scene.json
   ```
   Inspect `public/qa-frames/contact_sheet.png` and individual `kf_01.png..kf_08.png` frames **visually** before committing to a full MP4 render.
7. **Render Final MP4**:
   ```bash
   npx tsx scripts/render-video.ts --width=720 --scene=src/scenes/<new-story>.scene.json
   # Or full 1080x1920 vertical HD:
   npx tsx scripts/render-video.ts --width=1080 --scene=src/scenes/<new-story>.scene.json
   ```

---

## 3. Visual QA Checklist (Verified Across 3 Rounds on Golden Demo)

- [x] **Proportions & Silhouette**: Natural neck length tucked cleanly into collars; seamless 2-bone IK limbs with zero elbow/knee polygon cuts; back hair tapers cleanly behind jawline.
- [x] **Perspective & Grounding**: Characters' shoes and furniture rest squarely on the 1-point perspective floor with soft ambient occlusion contact shadows; seated legs tuck cleanly beneath the bistro tabletop without clipping.
- [x] **Physical Prop Contact**: Steaming mug stays locked to Mina's grip during entry, rests squarely at `y=1092` on the tabletop during the slide with synchronized shadow, and transitions cleanly into Leo's fingers during lift & toast.
- [x] **Lighting & Parallax Consistency**: Brass pendant volumetric light cones share the exact `z = 0.72` parallax layer as the lamp domes so beams never detach during close-up zooms; floor light pool fades smoothly via radial gradient.
- [x] **Camera Framing & Safe Zones**: Solo close-ups frame the hero cleanly without half-cropped faces on frame edges; vertical 9:16 composition keeps faces and props comfortably inside Shorts/Reels UI safe zones.
- [x] **Emotional Readability (Silent Test)**: Story arc (`exhausted` → `surprised` → `curious` → `touched` → `warm_smile` → `cheerful`) reads unmistakably from posture, eye-gaze, brows, and mouth alone without audio.

---

## 4. Current Limitations & Next Roadmap

### Current Limitations
1. **No Audio / TTS / Foley Yet**: Intentionally deferred per project scope; silent visual storytelling is verified first.
2. **2.5D Profile Range**: Characters are rigged for expressive 3/4 left/right facing (`facing: 1 | -1`); full 360° turnaround (pure back-view walking away) is not yet modeled.
3. **Resvg Filter Constraint**: Nested SVG `<feGaussianBlur>` filters inside transformed groups trigger panics in `@resvg/resvg-js`; atmospheric DOF and bokeh are currently rendered via layered radial gradients and alpha separation veils instead of true optical Gaussian lens blur.
4. **Hard Cuts Between Shots**: Camera transitions currently execute crisp cinematic cuts (`cut`); crossfade / whip-pan motion-blur compositing across shot boundaries is scheduled for Phase 2.

### Recommended Next Roadmap
- **Phase 2 (Expanded Asset Library)**: Add 2 new environments (`rainy_bus_stop`, `cozy_desk_lamp`), seated-to-standing transition clip, two-handed cup cradle IK, and speech-driven lip-sync viseme channel in `emotionEngine.ts`.
- **Phase 3 (Optical Post-Processing)**: Optional FFmpeg post-pass for subtle film grain, crossfade shot transitions, and light bloom.
- **Phase 4 (Audio & Batch Pipeline)**: Align kinetic captions, TTS timing markers, and subtle ambient rain/café foley tracks directly to Scene JSON beat timestamps.
