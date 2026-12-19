# Implementation Notes - OpticsLab

Developer-facing notes on the architecture. The physics is documented for educators in
[model.md](./model.md).

## Architecture Overview

OpticsLab is a four-screen SceneryStack geometric-optics sim. Shared ray tracing lives under
`src/common/`; each screen wires a thin model/view pair and a component carousel list in `main.ts`.

```
src/common/model/
  ├─ RayTracingCommonModel.ts    scene handle, preferences hooks
  ├─ optics/
  │   ├─ OpticsScene.ts          elements[], settings, invalidate/simulate, JSON, PhET-iO group
  │   ├─ RayTracer.ts            BFS queue, max depth, brightness cutoff, view modes
  │   ├─ OpticsTypes.ts          OpticalElement contract, SimulationRay, TraceResult
  │   ├─ Geometry.ts             intersections, Snell/Fresnel helpers
  │   ├─ SpatialIndex.ts         accelerate intersection queries
  │   ├─ elementSerialization.ts / CommandHistory.ts
  │   └─ BaseElement.ts, OpticalElementPhetioObject.ts
  ├─ glass/          BaseGlass (Snell + Fresnel + Cauchy), lenses, prisms, slabs, …
  ├─ mirrors/        flat, arc, parabolic, ideal curved, beam splitter, …
  ├─ light-sources/  beam, point, arc, continuous spectrum, single ray, …
  ├─ blockers/       line blocker, aperture
  ├─ gratings/       transmission/reflection + gratingRayInteraction
  ├─ detectors/      DetectorElement, acquisition buffers
  └─ fiber/          FiberOpticElement

src/common/view/
  ├─ RayTracingCommonView.ts     MVT, carousel, edit panel, simulate each frame
  ├─ RayPropagationView.ts       CanvasNode draws TracedSegment[]
  ├─ ElementRegistry.ts          ONLY dispatch: guard → createView → buildEditControls
  ├─ OpticalElementViewFactory.ts / EditControlFactory.ts   thin wrappers
  ├─ ComponentCarousel.ts        toolbox → new element constructors
  ├─ BaseOpticalElementView.ts   drag, handles, rebuildEmitter
  └─ {glass,mirrors,light-sources,…}/   one view node per element family

src/intro/ IntroModel, IntroScreenView, IntroScreen
src/lab/   LabModel, LabScreenView, LabScreen
src/presets/ PresetsModel, PresetScenes, PresetsScreenView, PresetsScreen
src/diffraction/ DiffractionModel, DiffractionScreenView, DiffractionScreen

src/OpticsLabConstants.ts / OpticsLabColors.ts / OpticsLabIdentifiers.ts
src/preferences/ OpticsLabPreferencesModel, opticsLabQueryParameters
```

Data flows Model → View through AXON `Property` objects and `OpticsScene` invalidation; the view
calls `scene.simulate()` when dirty. Model classes must not import from view.

## Key design decisions

- **Single registry.** `ElementRegistry.ts` is the only place mapping model types to view nodes and
  edit controls; **subclass order matters** (specific prisms before generic `Glass`).
- **Cached trace.** `OpticsScene.invalidate()` marks stale; `simulate()` runs `RayTracer` and caches
  `TraceResult`. Detectors clear on each full trace.
- **OpticalElement contract.** `emitRays`, `checkRayIntersection`, `onRayIncident`, `serialize`,
  `dispose` — new elements must add a `deserializeElement` branch in `elementSerialization.ts` or
  JSON load fails. Serialization decodes typed scene elements and `CommandHistory` preserves typed
  edit commands.
- **Preferences initialized from query parameters.** `OpticsLabPreferencesModel` initializes every
  preference Property (`snapToGrid`, `gridSpacing`, `signConvention`, `partialReflectionEnabled`,
  `useCurvatureDisplay`, `lensRimBlocking`, `maxRayDepth`) from `src/preferences/opticsLabQueryParameters.ts`.
- **Polarization channels.** Rays carry separate s and p brightness; Fresnel and beam splitters preserve
  the bookkeeping convention documented in `BaseGlass.refractRay()`.
- **Coordinates.** Model y-up; view y-down via inverted `ModelViewTransform2` in `RayTracingCommonView`.

## Model / view design

- **Pointer vs keyboard drag reparenting.** `RayTracingCommonView` reparents nodes onto the carousel
  overlay drag layer only on pointer `isPressed` (dropped tools return to the carousel); keyboard
  drags do not reparent elements, avoiding PDOM focus blur and hotkey reentry during keyboard
  movement (`tests/browser/keyboard-drag.spec.ts`).
- **Single-Path background grid.** `RayTracingCommonView` maintains the background grid as a single
  `Path` whose `Shape` is rebuilt on spacing or bounds changes, rather than replacing `GridNode`
  instances whose transform-Property listeners never unlink.
- `RayPropagationView` batches canvas strokes; wavelength → RGB is a documented carve-out (physical
  tinting, not UI theme tokens).
- **Undo history and teardown.** `CommandHistory` / `BatchPropertyCommand` support undoable
  property edits on elements. Drag/edit history holds `WeakRef` callbacks instead of strongly
  retaining `view.rebuild()`, and dynamic view rebuilds call `disposeSubtree` (`ViewHelpers.ts`),
  so disposed element views stay garbage-collectible.
- `OpticsLabNamespace.register()` exposes classes to the browser console for debugging.

## Accessibility

All four screens share `RayTracingCommonView`, which registers `OpticsLabScreenSummaryContent` with
live `currentDetailsContent` over the scene element count and the selected element's localized
component name (`tests/screen-summary.test.ts`). `OpticsLabKeyboardHelpContent` documents only keys
bound by the view's listeners. Draggable element bodies (`ViewHelpers.ts`) and chrome controls
(`ComponentCarousel`, `EditContainerNode`, `InfoDialogNode`, `ToolsPanel`) carry localized
`accessibleName`s.

## Disposal conventions

`OpticalElement.dispose()` clears element-owned listeners. Scene rebuilds and carousel drops
dispose removed elements; `RayTracingCommonView` coordinates teardown when elements leave the scene
(and is a sim-lifetime `ScreenView` base, carved out from per-instance disposal). Dynamic element
views, `DetectorChartPanel`, `RayPropagationView`, and undo-history callbacks are covered by
`tests/memory-leak.test.ts`.

## Testing

Requires **Node ≥ 26**.

`npm test` (Vitest, `--expose-gc`):

- `tests/detector-acquisition.test.ts` — detector acquisition cancellation on scene changes
- `tests/drag-interactions.test.ts` — element drag constraints and undo history
- `tests/duplicate-element.test.ts` — scene and serialization invariants
- `tests/physics-invariants.test.ts` — exit refraction, grating truncation, fiber bend loss
- `tests/review-regressions.test.ts` — ideal-lens sign, typed deserialization, arc bounds, source ids
- `tests/screen-summary.test.ts` — live optics bench screen summary
- `tests/common/model/optics/curved-geometry.test.ts`, `tests/common/view/glass-edit-controls.test.ts` — curved-element geometry and glass edit controls
- `tests/memory-leak.test.ts` — WeakRef/GC regression covering factory-built elements/views, `DetectorView`/`DetectorChartPanel`, `RayPropagationView`, and undo history after view disposal

Additional checks and suites:

- `npm run test:browser` — Playwright browser specs (`tests/browser/keyboard-drag.spec.ts`)
- `npm run test:soak` — headless (`tests/soak/headless.soak.ts`) and browser (`tests/soak/browser.spec.ts`) memory soak suites
- `npm run test:fuzz` / `npm run test:fuzz:quick` — Playwright fuzz smoke (`tests/fuzz/fuzz.spec.ts`)
- `npm run lint && npm run check && npm run check:architecture && npm run check:unused && npm run test:architecture && npm run build` — Biome lint, TypeScript checks, dependency-cruiser, Knip, architecture/plugin tests (`tests/architecture.node-test.ts`, `tests/biome-plugins.node-test.ts`), and production build.

## Multi-screen simulations

Four screens share `RayTracingCommonModel` / `RayTracingCommonView` with different carousels and
backgrounds (`main.ts`: `standardComponents` vs `diffractionComponents`). See
[SceneryStackTemplate `doc/multi-screen.md`](https://github.com/OpenLyceum/SceneryStackTemplate/blob/main/doc/multi-screen.md)
for StringManager screen names and per-screen folders.
