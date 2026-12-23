# Optics Lab

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

**[Launch the simulation](https://openlyceum.github.io/OpticsLab/)**

A web-based geometric optics simulation built with [SceneryStack](https://scenerystack.org/). Build scenes
with light sources, mirrors, lenses, beam splitters, and refracting interfaces.

## Features

Four screens (see `src/main.ts`):

- **Intro** — guided entry to the optical bench and component carousel
- **Lab** — open-ended scene building with the full standard component set
- **Presets** — load curated preset scenes from a combo box, then explore and edit
- **Diffraction** — transmission and reflection gratings plus a focused subset of supporting optics

Optical elements and tools (Intro / Lab / Presets unless noted):

- Ray, parallel-beam, divergent-beam, and point light sources
- Reflection at linear and curved mirrors; refraction at curved interfaces
- Ideal lenses and mirrors, spherical lenses, and beam splitters
- **Detectors** with live and acquired intensity charts and an Acquire control
- **Gratings** (transmission and reflection) on the Diffraction screen
- Tools panel: grid, ray density, measuring tape, protractor, extended rays, and related view options
- **Undo / redo** for add and remove element actions (keyboard shortcuts; see a11y strings)

- English, Spanish, and French UI, projector color profile, and PWA support
- Vitest unit tests for core optics model logic

## Quick Start

Requires **Node 26+** (run `nvm alias default 26` to select it locally). npm warns on
older Node, where scripts may fail. In Claude Code cloud sessions, `.claude/hooks/session-start.sh`
installs Node 26 and dependencies automatically.

```bash
npm install
npm run icons    # generate PNG icons from public/icons/icon.svg
npm start        # dev server → http://localhost:5173
```

## Scripts

| Command | Description |
|---|---|
| `npm start` / `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check + production build → `dist/` |
| `npm run build:single` | Type-check + self-contained single-file HTML build |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run Vitest unit tests (includes memory-leak suite) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:browser` | Run the sim's Playwright specs in `tests/browser/` |
| `npm run test:fuzz` | Playwright fuzz smoke: pointer (`?fuzz`) + keyboard (`?fuzzBoard`), with `?ea`, 30s each |
| `npm run test:fuzz -- 90` | Same fuzz for 90 seconds (`--duration 90` or `FUZZ_DURATION=90` also work) |
| `npm run test:fuzz:quick` | Shorter fuzz smoke (10s) |
| `npm run test:fuzz:long` | Longer fuzz smoke (300s) |
| `npm run test:soak` | By-hand leak soaks: headless, then browser |
| `npm run test:soak:headless` | Headless soak only (`tests/soak/headless.soak.ts`) |
| `npm run test:soak:browser` | Browser soak only (`tests/soak/browser.spec.ts`) |
| `npm run test:architecture` | Node tests of the dependency-cruiser and Biome plugin rules |
| `npm run check` | TypeScript type check (sources, scripts and tests) |
| `npm run watch` | TypeScript type check in watch mode |
| `npm run lint` | Biome check (warnings fail too) |
| `npm run check:unused` / `npm run knip` | Report unused files, exports, and dependencies (also a required CI step) |
| `npm run check:architecture` | dependency-cruiser layer and cycle rules on `src/` (also in pre-push, release and CI) |
| `npm run format` | Auto-format all files |
| `npm run fix` | Lint + auto-fix |
| `npm run icons` | Regenerate PNG icons from `public/icons/icon.svg` |
| `npm run preicons` | Runs before `icons`: regenerates `icon.svg` from the sim's artwork |
| `npm run release` | `check && lint && check:architecture && build && test`, then version patch + push tags |
| `npm run clean` | Remove `dist/` |
| `npm run generate-svg-icon` | Generate `public/icons/icon.svg` from optics script |

## Tech Stack

| Tool | Version | Purpose |
|---|---|---|
| [SceneryStack](https://scenerystack.org/) | ^3.0.0 | Simulation framework |
| [Vite](https://vitejs.dev/) | ^8 | Build tool + dev server |
| [TypeScript](https://www.typescriptlang.org/) | ^7 | Type-safe JavaScript |
| [Biome](https://biomejs.dev/) | ^2.5 | Linting + formatting |
| [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) | ^2 | PWA + service worker |

## License

GNU Affero General Public License v3.0 or later — see [OpenLyceum org license](https://github.com/OpenLyceum/.github/blob/main/LICENSE).

## Contributing

See [OpenLyceum contributing guidelines](https://github.com/OpenLyceum/.github/blob/main/CONTRIBUTING.md).
Report bugs via GitHub Issues; use org issue templates.
