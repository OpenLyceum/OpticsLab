# OpticsLab — Implementation Notes

Notes for maintainers. The physics is described for educators in [model.md](./model.md).

## Architecture

Four screens (Intro, Lab, Presets, Diffraction) are thin subclasses of one shared stack under
`src/common/`. `src/main.ts` builds two carousel lists, `standardComponents` (Intro, Lab, Presets;
`fiberOptic` only when `?enabledOpticalFiber` is true, the default) and `diffractionComponents`
(gratings plus a few sources, aperture, detector, flat mirror, line blocker, track), and passes
them to each screen. `IntroModel`, `LabModel` and `DiffractionModel` add nothing to
`RayTracingCommonModel`; only `PresetsModel` adds state (`selectedPresetProperty`).

```
src/common/model/
  RayTracingCommonModel.ts     owns one OpticsScene; seeds maxRayDepth from the query parameter
  ComponentFactory.ts          carousel key → new element
  optics/
    OpticsScene.ts             elements, settings Properties, invalidate()/simulate() with a cached TraceResult
    RayTracer.ts               BFS over rays: depth / brightness / segment caps, view modes, truncation
    OpticsTypes.ts             OpticalElement contract, SimulationRay, TraceResult, ViewMode
    Geometry.ts, SpatialIndex.ts
    elementSerialization.ts, CommandHistory.ts
  glass/  mirrors/  light-sources/  blockers/  gratings/  detectors/  fiber/  guides/
src/common/view/
  RayTracingCommonView.ts      MVT, carousel, edit panel, tools, preference sync, per-frame simulate
  ElementRegistry.ts           the only model-type → view / edit-controls dispatch
  RayPropagationView.ts        CanvasNode that strokes TracedSegment[]
  BaseOpticalElementView.ts    drag, handles, rebuild
  edit-controls/, glass/, mirrors/, light-sources/, …   one view per element family
src/presets/model/PresetScenes.ts   the eleven preset scene builders
src/preferences/                    opticsLabQueryParameters, OpticsLabPreferencesModel
```

The view calls `scene.simulate()` each frame. `OpticsScene` re-traces only when it is dirty (an
element or setting changed) or a detector is acquiring; otherwise it returns the cached result.
The only per-frame model work in `step(dt)` is `DetectorElement.stepAcquisition(dt)`. Model y is up;
`RayTracingCommonView` flips it with an inverted `ModelViewTransform2`.

## Key design decisions

- **One registry.** `ElementRegistry.ts` maps every model type to its view and edit controls;
  `OpticalElementViewFactory.ts` and `EditControlFactory.ts` are thin wrappers. Subclass order
  matters: specific prisms are tested before the generic `Glass`.
- **OpticalElement contract.** Elements implement `emitRays`, `checkRayIntersection`,
  `onRayIncident`, `serialize` and `dispose`. A new element also needs a `deserializeElement`
  branch in `elementSerialization.ts`: scene JSON load, element duplication
  (`OpticsScene` clones through it) and PhET-iO state all go through that function.
- **Two max-depth defaults.** `DEFAULT_MAX_RAY_DEPTH` (200) is the tracer/scene fallback;
  `QUERY_DEFAULT_MAX_RAY_DEPTH` (50) is what the sim actually starts with, because
  `RayTracingCommonModel` passes `maximumLightRayDepth` into the scene. Keep both in range
  1 – 500.
- **Preferences mirror scene Properties.** `OpticsLabPreferencesModel` initializes every
  preference from `opticsLabQueryParameters.ts`; `RayTracingCommonView` syncs `gridSpacing` and
  `maxRayDepth` bidirectionally with the scene and pushes `snapToGrid`, `partialReflectionEnabled`
  and `lensRimBlocking` one way. Snapping can then be changed per screen. Reset All leaves the
  preferences alone and returns the screen's snapping to the preference. The scene's own
  `partialReflectionEnabledProperty` defaults to true, but the preference (default false) wins at
  startup.
- **Segment cap.** `MAX_TOTAL_SEGMENTS` (50 000) stops a resonant cavity (two mirrors plus a
  splitter at high density) from flooding the BFS queue. The queue uses an index pointer, not
  `shift()`, to keep the loop linear.
- **Touching glass.** `RayTracer` collects every surface within 1 µm of the nearest hit. When they are
  all glass, one element refracts the ray with the product of the index ratios of all of them
  (`BaseGlass.onRayIncident`), as ray-optics does; elements are ordered by scene index so that
  neighbouring rays share a path key. Any other element at that point (a mirror on a prism face)
  takes precedence over the glass. The fibre's core and cladding end faces rely on this.
- **Image detection follows optical paths.** In images and observer modes, `RayTracer` compares
  adjacent rays (by `rayIndex`) only within one source and one optical path. `pathKey` is a hash
  of the elements each ray hit and the branch it took at every split, so a Fresnel reflection or a
  grating order never sits between two transmitted neighbours. Three consecutive rays meeting near
  one point make an image, classified as in ray-optics: virtual image, real image or virtual
  object. Rays that leave a source untouched are skipped, so the object is not marked as an image.
  Only terminal segments are used in images mode, so an intermediate image between two lenses is
  not marked (upstream marks it).
- **Grating truncation is not renormalized.** Faint grating orders add to `truncation` instead of
  boosting the traced orders (`tests/physics-invariants.test.ts`).
- **Tracks are guides, not optics.** `TrackElement` never interacts with rays; elements snap to it
  within 0.15 m and break free beyond 0.3 m.

## Rendering and view details

- `RayPropagationView` batches strokes into 20 alpha buckets and skips segments below alpha
  0.005. Wavelength → RGB is a physical tint, not a theme colour.
- **Pointer vs keyboard drag.** `RayTracingCommonView` reparents an element onto the carousel's
  drag layer only while the pointer `isPressedProperty` is true (so a drop on the carousel deletes
  it). Keyboard drags never reparent, which would blur PDOM focus and re-enter hotkeys
  (`tests/browser/keyboard-drag.spec.ts`).
- **Grid as one `Path`.** The background grid is a single `Path` whose shape is rebuilt on spacing
  or bounds changes. scenery-phet's `GridNode` links to its transform Property and never unlinks,
  so replacing `GridNode`s leaked every old grid.
- **Undo acts on the model.** `CommandHistory` keeps up to 100 commands. Every drag and edit-panel
  interaction records the element's whole state before and after (`BaseElement.captureState()`, through
  `createDragHistoryHooks` in `ViewHelpers.ts`), so one interaction is one undo step. Commands never
  refer to views: deleting an element destroys its view and undoing the delete makes a new one.
  `historyAppliedEmitter` fires after each undo or redo, and `RayTracingCommonView` then rebuilds
  whatever views exist, which also refreshes the edit panel and invalidates the trace.
- **Edit sliders show accepted values.** `buildEditControl` (`EditControlHelpers.ts`) builds every
  slider in the edit panel. Its `limit` maps a requested value to one the element accepts, so a radius
  stops at half the aperture and a focal length skips zero, by pointer and by keyboard.
- `SceneSVGExporter.ts` backs the view's "download SVG" button. The app icon is generated
  separately by `scripts/opticsToSVG.ts` (the `preicons` hook of `npm run icons`).
- `OpticsLabNamespace.register()` exposes model and view classes on the console for debugging.

## Accessibility

All four screens share `RayTracingCommonView`, which registers `OpticsLabScreenSummaryContent`;
its current-details text follows the scene element count and the selected element's localized
name. A11y strings live under `a11y.<screen>` and `a11y.common` in each locale JSON;
`RayTracingCommonView` picks the screen group via its `screenKey` option. Global shortcuts are
declared in `OpticsLabHotkeys.ts`, and `OpticsLabKeyboardHelpContent` documents only keys the view
actually binds. Element bodies (`ViewHelpers.ts`) and chrome (`ComponentCarousel`,
`EditContainerNode`, `InfoDialogNode`, `ToolsPanel`) carry localized `accessibleName`s; the preset
combo box announces the loaded preset.

## Testing

`npm test` (Vitest) runs about 500 tests in around 10 seconds:

- `tests/physics-invariants.test.ts` — exit refraction, grating truncation, fibre bend loss.
- `tests/review-regressions.test.ts` — ideal-lens sign, typed deserialization, arc bounds, source
  ids.
- `tests/image-detection.test.ts` — image markers with partial reflection, no marker on the source,
  plane-mirror, ideal-lens and parabolic-mirror image positions.
- `tests/touching-glass.test.ts` — slabs in contact, thin gaps, mirror on glass, fibre acceptance,
  n = 1 as air.
- `tests/undo-redo.test.ts` — undo across delete and restore on a full screen view, screen reset.
- `tests/preset-scenes.test.ts` — the microscope forms the images it should.
- `tests/common/model/optics/curved-geometry.test.ts` — curved-element intersections.
- `tests/duplicate-element.test.ts`, `tests/drag-interactions.test.ts` — scene/serialization
  invariants, drag constraints and undo.
- `tests/detector-acquisition.test.ts` — acquisition cancels when the scene changes.
- `tests/screen-summary.test.ts`, `tests/common/view/glass-edit-controls.test.ts` — screen summary
  and glass edit controls.
- `tests/common/view/edit-controls.test.ts` — every slider: one undo step, a full sweep, and a value
  that matches the element.
- `tests/memory-leak.test.ts` — factory-built element views, `DetectorView` /
  `DetectorChartPanel`, `RayPropagationView`, and undo history after view disposal.

Outside `npm test`: `npm run test:browser` (Playwright, `tests/browser/keyboard-build.spec.ts`,
`keyboard-drag.spec.ts` and `keyboard-shortcuts.spec.ts`), `npm run test:soak` (`tests/soak/headless.soak.ts`,
`tests/soak/browser.spec.ts`) and the fuzz smoke `tests/fuzz/fuzz.spec.ts`.

## Known gaps

- Intro and Lab receive the same `standardComponents` list, so the Intro screen is not yet a
  reduced, guided toolbox.
