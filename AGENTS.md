# AGENTS.md — OpticsLab

Sim-specific context for AI assistants. General SceneryStack guidance: [OpenLyceum/.github/AGENTS.md](https://github.com/OpenLyceum/.github/blob/main/AGENTS.md).

## Project

Geometric optics simulation: ray tracing through lenses, mirrors, beam splitters, gratings, and detectors. Users build scenes from a component carousel and edit element parameters. Four screens share the ray-tracing stack under `src/common/`:

- **Intro** — guided subset of components
- **Lab** — full toolbox
- **Presets** — curated demonstration scenes
- **Diffraction** — gratings-focused carousel

**Upstream reference:** `../Baseline/OpticsLab/ray-optics` (OpenLyceum/Baseline); not part of the shipped sim.

Physics for educators: `doc/model.md`. Architecture: `doc/implementation-notes.md`.

## Key files

| Area | Location |
|---|---|
| Shared screen | `src/common/RayTracingCommonScreen.ts` |
| Scene model | `src/common/model/RayTracingCommonModel.ts`, `optics/OpticsScene.ts`, `RayTracer.ts` |
| Elements | `src/common/model/{glass,mirrors,light-sources,blockers,gratings,detectors}/` |
| Views | `src/common/view/RayTracingCommonView.ts`, `OpticalElementViewFactory.ts`, `RayPropagationView.ts`, `OpticsLabScreenSummaryContent.ts` |
| Screens | `src/intro/`, `src/lab/`, `src/presets/`, `src/diffraction/` — each `<Name>Screen.ts` + `model/` + `view/` |
| Presets | `src/presets/model/PresetScenes.ts`, `src/presets/view/PresetsScreenView.ts` |
| Serialization | `src/common/model/optics/elementSerialization.ts`, `CommandHistory.ts` |
| Colors / constants | `OpticsLabColors.ts`, `OpticsLabConstants.ts`, `src/i18n/StringManager.ts` |

## Model

`RayTracingCommonModel` owns an `OpticsScene` containing all optical elements. Light is **geometric rays** (straight segments between interactions) — no propagating wave phase except at **gratings**.

| Concept | Meaning |
|---|---|
| `OpticsScene` | container for lenses, mirrors, prisms, splitters, blockers, gratings, detectors |
| Ray mode | `"rays"` or `"extended"` (query param) |
| `rayDensity` / `maxRayDepth` | tracing cost controls |
| Snell / mirror / thin-lens / grating rules | per-element interaction models |
| `DetectorElement.stepAcquisition(dt)` | only per-frame model work in `step(dt)` |

Ray brightness tracks s/p polarization energy; weak rays are dropped to keep the tree tractable.

## Accessibility

Follows the shared [OpenLyceum accessibility convention](https://github.com/OpenLyceum/Baton/blob/main/ACCESSIBILITY.md).
All four screens share `RayTracingCommonView`, which registers `OpticsLabScreenSummaryContent`
via the `screenSummaryContent` super-option and orders the PDOM through a wrapper `Node`'s
`pdomOrder`. A11y strings live under the top-level `a11y` key in each locale JSON: one group per screen
(`a11y.intro`, `lab`, `presets`, `diffraction`, each holding its `screenSummary`; `RayTracingCommonView`
takes a `screenKey` option to pick it) plus `a11y.common` for text shared by all screens. Read them via
`StringManager.getA11yStrings()` (whole tree) or `getCommonA11yStrings()`. Current-details follows the scene group count Property
and the selected element, including its localized component name.

## Compliance carve-outs

None. This sim follows the template, the compliance audit and the skill probes without approved deviations.

## Testing

| Path | Purpose |
|---|---|
| `vitest.config.ts` | `happy-dom` environment, `setupFiles`, `execArgv: ["--expose-gc"]` |
| `tests/setup.ts` | Canvas 2D mock + `init({ name: "…" })` before SceneryStack imports |
| `tests/**/*.test.ts` | Model/physics unit tests |
| `tests/memory-leak.test.ts` | WeakRef + `forceGC` dispose regression — expanded for dynamic element add/remove |

Actual specs:

- `tests/detector-acquisition.test.ts` — acquisition cancels when the scene changes
- `tests/drag-interactions.test.ts` — element drag constraints
- `tests/duplicate-element.test.ts` — scene and serialization invariants
- `tests/image-detection.test.ts` — image markers by optical path, partial reflection, no source marker
- `tests/memory-leak.test.ts` — WeakRef / GC dispose regression
- `tests/physics-invariants.test.ts` — exit refraction, grating truncation, fiber bend loss
- `tests/review-regressions.test.ts` — ideal-lens sign, deserialization, arc bounds, source ids
- `tests/touching-glass.test.ts` — glass in contact, thin gaps, fibre acceptance
- `tests/undo-redo.test.ts` — undo across delete and restore, screen reset
- `tests/preset-scenes.test.ts` — presets show what their names say
- `tests/common/view/edit-controls.test.ts` — slider sweeps and undo steps
- `tests/browser/*.spec.ts` — Playwright keyboard specs (`npm run test:browser`)
- `tests/fuzz/fuzz.spec.ts` — Playwright smoke (not part of `npm test`)

Run `npm test`. CI runs the suite when a `test` script is present.

## Commands

`npm run icons` first runs `generate-svg-icon` (`scripts/opticsToSVG.ts`) through the `preicons` hook, so the icon SVG is regenerated before rasterizing. The other scripts are the fleet set in `.github/AGENTS.md`.

## Development notes

- Model classes must not import from view. Boolean properties use verb prefixes (`is`, `has`, `show`).

`npm test` runs about 500 tests in around 10 seconds.
