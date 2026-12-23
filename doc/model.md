# OpticsLab — Model

The physics behind OpticsLab, for educators. Architecture and code notes for developers are in
[implementation-notes.md](./implementation-notes.md).

## Overview

OpticsLab is a **geometric optics** bench: light is a set of **rays**, straight segments between
interactions. There is no propagating wave (no phase carried through space), so interference and
diffraction appear only as the discrete orders of a **grating**. Students drag light sources,
lenses, prisms, mirrors, beam splitters, blockers, apertures, tracks, optical fibres and detectors
from a carousel, edit each element's parameters, and watch the ray tree update.

Four screens share the same ray tracer:

- **Intro** and **Lab** — free scene building with the full non-grating toolbox (the two screens
  currently offer the same carousel).
- **Presets** — a combo box loads one of eleven curated scenes (empty, convex-lens focus, mirror
  reflection, prism refraction, biconcave diverging, plano-convex focus, parabolic-mirror focus,
  beam splitter, oblique glass slab, microscope, telescope), which can then be edited.
- **Diffraction** — a reduced carousel with transmission and reflection gratings, sources,
  aperture, detector, flat mirror, line blocker and track.

What students can observe or measure: refraction and total internal reflection at glass surfaces,
dispersion of white light through a prism, real and virtual images (extended-ray and image view
modes), the focusing of lenses and curved mirrors, grating orders, fibre guiding and bend loss,
and the intensity profile recorded by a detector.

## Quantities and units

Model space uses **metres**, y up; 100 view pixels per metre at default zoom. Air is n = 1.

| Quantity | Symbol | Units | Default / range |
|---|---|---|---|
| Position | (x, y) | m | grid spacing 1 m (0.1 – 2 m) |
| Wavelength | λ | nm | per ray; drives dispersion and display colour |
| Refractive index at 589 nm | n₀ | — | 1.5 (1 – 3) |
| Cauchy coefficient | B | µm² | 0.004 (0 disables dispersion) |
| Focal length (ideal lens / mirror) | f | m | 1.0 |
| Beam-splitter transmission | T | — | 0.5 (0 – 1) |
| Grating period, duty cycle | d, a/d | m, — | per grating |
| Brightness (s, p) | B_s, B_p | — | unpolarized sources split 50/50 |
| Ray density | — | — | 0.5 (0.2 – 5) |
| Maximum ray depth | — | interactions | 50 at startup (1 – 500, `maximumLightRayDepth`) |
| Detector bins | — | — | 50 (5 – 200); acquisition window 2 s |
| Observer radius | r | m | 0.12 |

## Governing equations

**Snell's law.** At an interface between indices n₁ and n₂, n₁ sin θ₁ = n₂ sin θ₂, applied in
vector form in `BaseGlass.refractRay()`. When no real transmitted direction exists the ray is
**totally internally reflected**.

**Fresnel partial reflection.** When the *partial reflection* preference is on (it is **off** by
default), each refraction also spawns a reflected ray whose s and p powers follow the Fresnel
equations. Reflected rays with combined brightness below 0.01 are not spawned.

**Dispersion (Cauchy).** For a ray of wavelength λ (in nm):

```
n(λ) = n₀ + B · (n₀ − 1)/0.5 · (1/λ² − 1/λ₀²)        (B in µm², λ in µm, λ₀ = 0.589 µm)
```

The index shown in the edit panel, n₀, is the index at the yellow sodium line (589 nm). The factor
(n₀ − 1)/0.5 gives every glass the same Abbe number (about 65), so a piece with n₀ = 1.00 behaves
exactly like air. With the defaults (n₀ = 1.5, B = 0.004 µm²) n is 1.513 at 400 nm and 1.497 at
700 nm, enough to fan white light in a prism.

**Glass in contact.** Where two pieces of glass touch, light passes directly from one index to the
other: two touching slabs of the same glass act as one thicker slab, and a cemented doublet refracts
at its inner surface with the ratio n₁/n₂. Any real gap, however thin, is traced as air (surfaces
within 1 µm count as touching). Where two pieces *overlap*, their indices multiply. A mirror, blocker,
detector, grating or ideal lens lying exactly on a glass face acts on the light inside the glass.

**Mirrors and beam splitters.** Mirrors obey the law of reflection. A beam splitter transmits a
fraction T of each polarization channel straight through and reflects 1 − T; it is a schematic
splitter, not a thin-film stack.

**Ideal thin lens and ideal curved mirror.** These map each incoming ray to an outgoing ray that
satisfies 1/f = 1/d_o + 1/d_i exactly at the element line; they do not trace Snell paths through
glass. The real lens shapes (spherical, biconvex, plano-concave, …) are traced with Snell's law
and show spherical aberration.

**Grating equation** (transmission and reflection gratings):

```
d (sin θ_m − sin θ_i) = m λ
```

Every order with |sin θ_m| < 1 is a candidate. Order m ≠ 0 gets the relative weight
sinc²(m · a/d) (duty cycle a/d); order 0 gets weight 1. Weights are normalized over all propagating
orders. Orders whose weight is below 0.001 are not traced; their share of the power is counted as
truncation rather than redistributed to the traced orders.

**Optical fibre.** A fibre is a core of index 1.62 inside a cladding of index 1.5, along a Catmull–Rom
centreline, so rays are guided by total internal reflection. Light enters the core directly from air
at the end face, so a straight fibre accepts a cone of half-angle asin √(n_core² − n_clad²), about 38°. Where the local bend radius R is
tighter than the critical radius R_c (default 0.5 m), outgoing rays are attenuated by
exp(−α (κ − κ_c)/κ_c) with κ = 1/R, κ_c = 1/R_c and α = 2.

**Termination.** A ray stops when it has interacted `maxRayDepth` times, when its combined s + p
brightness drops below 0.01, or when it is **absorbed** (detector, line blocker, aperture, a lens
rim when *lens rim blocking* is on). A trace is also capped at 50 000 segments so that resonant
mirror cavities cannot freeze the page. Power lost to depth or brightness cut-offs is reported as
truncation. Air and glass do not absorb.

## View modes

The ray tracer runs in one of four modes: **rays** (forward segments only), **extended** (adds
dashed backward extensions to locate virtual images), **images** (marks real and virtual image
points where rays converge) and **observer** (only rays that reach an observer disc are drawn).
The construction lines are pedagogical overlays and carry no power.

## Simplifications and assumptions

- **Geometric optics only.** No Huygens wavefronts, no interference or diffraction except grating
  orders; grating orders use a sinc² envelope, not a full multi-slit calculation.
- **Two-dimensional cross-sections.** Elements are 2D; out-of-plane tilt, vignetting and 3D
  aberrations are not modelled.
- **Dispersion** is a single-term Cauchy law with the same B for every glass element; it is not
  fitted to a catalogue glass.
- **Polarization** is bookkeeping only: two brightness channels used by Fresnel reflection. There
  are no polarizers or wave plates.
- **Detectors** record incident ray power into a spatial histogram, optionally accumulated over a
  2 s acquisition; there is no sensor noise, saturation or spectral response.
- Ray count is a sampling choice (ray density), so brightness on screen is qualitative; per-ray
  brightness is scaled so total luminosity does not change with density.

## References

- E. Hecht, *Optics*, 5th ed. — Snell's law, Fresnel coefficients, thin lenses, Cauchy dispersion,
  gratings.
- Upstream reference implementation: Yi-Ting Tu, *Ray Optics Simulation*
  ([ricktu288/ray-optics](https://github.com/ricktu288/ray-optics)), pinned in
  `../Baseline/OpticsLab/ray-optics`.
