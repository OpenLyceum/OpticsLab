# Code review: 2026-12-20

Scope: automated gates plus targeted source review of the ray tracer (`RayTracer.ts`),
image detection, the preferences-to-scene wiring, and listener lifecycle in
`RayTracingCommonView`. This was not a full release CRC: there was no browser run (`?ea`,
`?fuzz`, `?stringTest`, `?showPointerAreas`, axe), no heap comparison, and no designer sign-off.

Revision: `66be677` on `main`, 2 commits ahead of `origin/main` (not pushed). Node v26.13.0,
which matches `devEngines`. No source changes were made. Scratch probe tests were deleted after
use.

## Gates

| Check | Result |
| --- | --- |
| `npm run lint` (Biome, `--error-on-warnings`) | pass, 181 files |
| `npm run check` (app, scripts, tests) | pass |
| `npm run check:architecture` | pass: 167 modules, 1182 deps, 0 violations |
| `npm run check:unused` (Knip) | pass |
| `npm test` | pass: 9 files, 489 tests, 9.2 s |
| `npm run build` | pass: one 3.06 MB JS chunk (1.03 MB gzip), 3.4 MB `dist/` |
| `check-repo-compliance.sh OpticsLab` | pass, with no WARN or FAIL lines |
| `check-template-drift.sh OpticsLab` | no drift |

Source greps found no `TODO`/`FIXME`, no native `Number.toFixed`, no stray `Sim*` names, no
uncommented `!` assertions, and no setTimeout/setInterval driving model time. `stepTimer` is used
for deferred deletes. The one `window.setTimeout` revokes a download object URL.

## Findings

### 1. Turning on partial reflection removes real-image markers (confirmed)

`RayTracer.detectImages()` groups terminal segments by `sourceId` and sorts them by `rayIndex`.
It then calls an image a match when three *consecutive* segments converge.
With Fresnel partial reflection on, the reflected branch of a ray keeps its parent's
`rayIndex`. Each ray that hits the lens therefore adds a second terminal segment with the same
index, and that segment sits between adjacent transmitted rays and breaks the chain.

Probe: a point source at (−4, 0) and a `BiconvexLens` (aperture 0.4 m, R = 2 m, n = 1.5),
traced in `images` mode at ray density 1:

| partialReflection | images found |
| --- | --- |
| false | source marker and real image at (3.965, 0). Thin-lens prediction: 4.0. |
| true | source marker only. The lens image is gone. |

With aperture 1 m and R = 1 m, partial reflection also added a spurious *virtual* image inside
the lens at (0.025, −0.222). The preference defaults to off (`?partialReflectionEnabled=false`),
so the default experience is unaffected. When a student turns it on, image markers vanish or
move to the wrong place.

Suggested fix: give each branch its own sort key, or run image detection per branch lineage
(for example, assign a branch path or child index in `processRayEntry`). Add a regression test
in `tests/review-regressions.test.ts` that asserts the lens image survives with
`partialReflectionEnabled: true`.

### 2. Every light source is reported as a "real image" (confirmed)

In every `images`-mode probe, the light source position came back as a `real` image. Rays
that leave the source without touching anything are terminal, and adjacent rays meet at their
common origin, where `rpd = 0` makes the result "real". `ImageOverlayNode` draws every entry,
so the object gets a real-image marker.

The tracer is inconsistent here. Sources emit rays with `isNew: true`
(`BaseLightSource.ts:110`, `ContinuousSpectrumSource.ts:96`). `recordEscapedRay()` and
`processExtendedRay()` use that flag to skip back-extensions of unscattered rays, but
`detectImages()` ignores it. Fix: skip `isFromSource` (depth-0) terminal segments in
`detectImages()`. The pinned upstream `ray-optics` clone is not fetched locally
(`Baseline/OpticsLab/` holds only `README.md`), so upstream behaviour was not compared.

### 3. UI text uses CSS font strings instead of `PhetFont` (convention)

`OpticsLabConstants.ts` §24 defines `FONT_9PX` … `FONT_BOLD_13PX` as `"Npx sans-serif"`
strings. They are passed as `font:` to scenery `Text`/`RichText` in 13 places, including
`ToolsPanel.ts`, `DetectorChartPanel.ts` and `PresetsScreenView.ts`. The CRC convention is
`PhetFont` (or a shared `PhetFont` constant). Canvas `ctx.font` is the only exception. Replace
the constants with `new PhetFont(n)` / `new PhetFont({ size, weight: "bold" })`.

### 4. Reset All on one screen changes grid preferences on every screen (design note)

`RayTracingCommonView` links the global `snapToGrid`, `gridSpacing` and `maxRayDepth`
preferences to each screen's scene with `syncBidirectional`. The Reset All button calls
`model.reset()` and then resets the global grid preferences, so resetting Lab also resets the
grid and max-depth settings shown on Intro, Presets and Diffraction. That may be intended,
because they are preferences, but it is a cross-screen side effect worth confirming with the
designer.

### 5. Maintainability

- Listener lifecycle: `RayTracingCommonView` registers listeners on scene emitters and on global
  preference Properties (`syncBidirectional`, the partial-reflection and rim-blocking links)
  and never removes them. That is acceptable because the ScreenView is never disposed, but
  record it in `doc/implementation-notes.md`. Per-element views do pair their registrations
  through `disposeEmitter`.
- `scene.resetAll()` does not reset `partialReflectionEnabledProperty` or
  `lensRimBlockingProperty`. That is correct: those are driven one-way from preferences, and
  resetting them would desync from the Preferences checkboxes, since the scene default is `true`
  and the preference default is `false`. The mismatched construction default is a trap,
  though. Make the scene default `false`, or seed it from the preference.
- `AGENTS.md` drift: it says about 430 tests taking about a minute; the actual count is 489
  tests in 9 s.

- Large files: `CarouselIcons.ts` (1052 lines) and `RayTracingCommonView.ts` (872 lines),
  followed by `OpticsLabConstants.ts` (746), `ViewHelpers.ts` (733) and `GlassEditControls.ts`
  (687). The view mixes element lifecycle, keyboard delete, detector clearing, preference sync
  and layout. Extracting element-view lifecycle into its own class would help.
- `RayTracer.processObservedGroup()` and `findImagesInSequence()` repeat the three-ray
  convergence loop with different real/virtual rules. Observer mode checks `rpd < segLenSq`;
  images mode does not. Unify them, or document why they differ.
- Correction: the parabola sampling and arc radius/membership duplicates from
  `doc/deterministic-review-trial-2026-11-02.md` were already consolidated by its 2026-11-02
  follow-up. What remained was the ray-hit loops (the parabolic polyline loop in two mirrors, the arc
  loop in `ArcMirror` and `DetectorElement`) and an identical reflection block in four mirrors.
- Bundle: a single 3 MB chunk. That is in line with other SceneryStack sims, but worth checking
  against FourierOptics.

### 6. Repository housekeeping

- `main` is 2 commits ahead of `origin/main` (`3bad452` docs refresh, `66be677` CREDITS/template
  stamp).
- `origin/chore/template-sync` (`940cc8f`) is not merged and has no open PR. It is probably
  superseded by `ddea4a9 chore: sync template-owned files`. Confirm, then delete it.

## Not covered

Browser-only checks (`?ea`, fuzz, `listenerOrder=random`, string tests, pointer areas, keyboard
fuzz, axe), heap snapshots, performance play-through, and sign-offs for the model,
implementation notes and credits.

## Resolution (branch `fix/image-detection-and-review-cleanups`)

Upstream reference: the pinned `ray-optics` baseline was fetched
(`Baseline/scripts/fetch-baselines.sh --only OpticsLab/ray-optics`) and `src/core/Simulator.js` was
read for the image rules.

- **Findings 1 and 2.** `RayTracer` now gives every child ray a `pathKey`, a hash of the element hit
  and the branch taken (0 for the primary ray, i + 1 for `newRays[i]`). Images and observer modes
  group segments by source and `pathKey` before comparing neighbours. This matches upstream, which
  breaks a chain when consecutive rays hit different objects and starts partial reflections as a
  new chain (`gap`). Images mode skips rays that leave a source untouched. Observer mode still
  draws observer rays to a directly viewed source but records no image there. Upstream does
  record one at the source, so this is a deliberate change. With partial reflection on, the thick
  lens now shows its real image (x = 1.415) and a faint front-surface reflection image
  (x ≈ 0.24; brightness 0.005; convex-mirror estimate 0.29), instead of a spurious image inside the
  glass.
- **Finding 3.** The `FONT_*` constants in `OpticsLabConstants.ts` are now `PhetFont` instances. The
  names and the 13 call sites are unchanged.
- **Duplicated image loop.** Both modes use one adjacent-ray walker (`forEachAdjacentRayCrossing`),
  one classifier (`makeImage`, using the upstream three-way rule: virtual image / real image /
  virtual object) and one distance-based de-duplication. Observer mode previously reported a
  virtual object as "virtual"; `ImageOverlayNode` already had a "VO" marker for it. Terminal
  segments in images mode never produce a virtual object.
- **Geometry duplication.** New `Geometry.ts` helpers `rayPolylineIntersection`,
  `rayArcIntersection` and `normalFacingRay` replace the copied loops in `ParabolicMirror`,
  `AperturedParabolicMirror` (whose aperture is now an `accept` callback), `ArcMirror`,
  `DetectorElement`, `ApertureElement` and `BaseSegmentElement`. The new
  `mirrors/specularReflection.ts` replaces the identical `onRayIncident` bodies of the four
  mirrors.
- **Tests.** The new `tests/image-detection.test.ts` has 7 cases. Five of them fail against the
  previous `RayTracer.ts`. The full suite has 496 passing tests; lint, typecheck, architecture, Knip,
  build and compliance all pass.
- **Still open.**
  - Images mode uses terminal segments only, so an intermediate real image between two lenses is
    not marked (upstream marks it).
  - A grating's branch number is its position in `newRays`, and orders below
    `GRATING_MIN_DIFFRACTION_INTENSITY` are skipped. Near a sinc² null, adjacent rays can therefore
    put different orders under the same branch. Keying the branch by order `m` would fix this.
  - The R / V / VO marker labels in `ImageOverlayNode` are hardcoded, not in `strings_en.json`.
    No help text explains the markers. The VO marker can now appear in observer mode.
  - Findings 4 to 6 are untouched.
