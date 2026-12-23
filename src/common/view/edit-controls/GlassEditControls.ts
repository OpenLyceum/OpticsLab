/**
 * GlassEditControls.ts
 *
 * Edit-panel control builders for glass and lens element types:
 * SphericalLens, IdealLens, BaseGlass (generic refractive-index control),
 * and the typed fixed-shape prisms (EquilateralPrism, RightAnglePrism,
 * PorroPrism, SlabGlass, ParallelogramPrism, DovePrism).
 */

import type { ReadOnlyProperty } from "scenerystack/axon";
import { Range } from "scenerystack/dot";
import { StringManager } from "../../../i18n/StringManager.js";
import {
  CONSTRAINED_CURVATURE_MAX,
  CONSTRAINED_CURVATURE_MIN,
  CONSTRAINED_LENS_RADIUS_MIN,
  DIMENSIONAL_GLASS_HEIGHT_MAX_M,
  DIMENSIONAL_GLASS_HEIGHT_MIN_M,
  DIMENSIONAL_GLASS_SIZE_DELTA,
  DIMENSIONAL_GLASS_WIDTH_MAX_M,
  DIMENSIONAL_GLASS_WIDTH_MIN_M,
  PRISM_SIZE_DELTA,
  PRISM_SIZE_MAX_M,
  PRISM_SIZE_MIN_M,
  REFRACTIVE_INDEX_DELTA,
  REFRACTIVE_INDEX_MAX,
  REFRACTIVE_INDEX_MIN,
  SPHERICAL_CURVATURE_MAX,
  SPHERICAL_CURVATURE_MIN,
  SPHERICAL_R1_FALLBACK,
  SPHERICAL_R2_FALLBACK,
  SPHERICAL_RADIUS_MAX,
  SPHERICAL_RADIUS_MIN,
} from "../../../OpticsLabConstants.js";
import type { SignConvention } from "../../../preferences/OpticsLabPreferencesModel.js";
import type { BaseGlass } from "../../model/glass/BaseGlass.js";
import type { DovePrism } from "../../model/glass/DovePrism.js";
import type { EquilateralPrism } from "../../model/glass/EquilateralPrism.js";
import type { FixedShapePrism } from "../../model/glass/FixedShapePrism.js";
import type { HalfPlaneGlass } from "../../model/glass/HalfPlaneGlass.js";
import type { IdealLens } from "../../model/glass/IdealLens.js";
import type { ParallelogramPrism } from "../../model/glass/ParallelogramPrism.js";
import type { PorroPrism } from "../../model/glass/PorroPrism.js";
import type { RightAnglePrism } from "../../model/glass/RightAnglePrism.js";
import type { SlabGlass } from "../../model/glass/SlabGlass.js";
import type { SphericalLens } from "../../model/glass/SphericalLens.js";
import {
  buildAngleControl,
  buildEditControl,
  buildFocalLengthControl,
  buildSegmentAngleControl,
  buildSegmentLengthControl,
  excludeGap,
  limitTo,
  minimumRadius,
  radiansToDegrees360,
  segmentAngleDeg,
  segmentLength,
} from "./EditControlHelpers.js";
import { type EditControl, type EditControlsResult, toEditControlsResult } from "./EditControlsResult.js";

// ── Private helpers ───────────────────────────────────────────────────────────

/** Angle control for any prism with an absolute rotation. */
function buildRotationControl(
  element: BaseGlass & { readonly rotation: number; setRotation(angle: number): void },
  triggerRebuild: () => void,
): EditControl {
  return buildAngleControl(
    element,
    () => radiansToDegrees360(element.rotation),
    (deg) => element.setRotation(deg * (Math.PI / 180)),
    triggerRebuild,
  );
}

/** Refractive-index control shared by every glass element. */
function buildRefractiveIndexControl(element: BaseGlass, triggerRebuild: () => void): EditControl {
  return buildEditControl({
    element,
    label: StringManager.getInstance().getControlStrings().refractiveIndexStringProperty,
    range: new Range(REFRACTIVE_INDEX_MIN, REFRACTIVE_INDEX_MAX),
    delta: REFRACTIVE_INDEX_DELTA,
    read: () => element.refIndex,
    write: (v) => {
      element.refIndex = v;
    },
    triggerRebuild,
  });
}

/** Rebuild the arc path of a lens from its aperture endpoints, keeping its thickness and radii. */
function rebuildLensPath(element: SphericalLens): void {
  const { d, r1, r2 } = element.getDR1R2();
  element.createLensWithDR1R2(d, r1, r2);
}

/** The surface controls followed by length, angle and refractive index. */
function assembleLensControls(
  element: SphericalLens,
  triggerRebuild: () => void,
  surfaceControls: EditControl[],
): EditControlsResult {
  return toEditControlsResult(
    ...surfaceControls,
    buildSegmentLengthControl(element, triggerRebuild, {
      // A surface cannot span more than its own diameter.
      getMaxLength: () => {
        const { r1, r2 } = element.getDR1R2();
        return (2 * Math.min(Math.abs(r1), Math.abs(r2))) / (1 + 1e-9);
      },
      afterResize: () => rebuildLensPath(element),
    }),
    buildAngleControl(
      element,
      () => segmentAngleDeg(element.p1, element.p2),
      (deg) => {
        element.rotate((deg - segmentAngleDeg(element.p1, element.p2)) * (Math.PI / 180));
        rebuildLensPath(element);
      },
      triggerRebuild,
    ),
    buildRefractiveIndexControl(element, triggerRebuild),
  );
}

/** Smallest radius either surface of a lens can have with its current aperture. */
function minimumLensRadius(element: SphericalLens): number {
  return minimumRadius(segmentLength(element.p1, element.p2));
}

/** Curvature κ = 1/R (m⁻¹). A flat surface (R = ∞) has κ = 0. */
function toCurvature(radius: number): number {
  return Number.isFinite(radius) && radius !== 0 ? 1 / radius : 0;
}

function toRadius(curvature: number): number {
  return curvature === 0 ? Infinity : 1 / curvature;
}

// ── Exported builders ─────────────────────────────────────────────────────────

export function buildSphericalLensControls(
  element: SphericalLens,
  triggerRebuild: () => void,
  signConvention: SignConvention,
  useCurvatureDisplay: boolean,
): EditControlsResult {
  const controlStrings = StringManager.getInstance().getControlStrings();
  // In Real-is-Positive mode, R₂ is negated for display.
  const isRIP = signConvention === "realIsPositive";

  // Each slider moves only its arc apex, like the curvature drag handles.
  const buildSurface = (surface: "r1" | "r2", label: ReadOnlyProperty<string>, fallback: number): EditControl => {
    const sign = surface === "r2" && isRIP ? -1 : 1;
    const read = () => sign * element.getDR1R2()[surface];
    const write = (radius: number): void => {
      element.applyRadiusKeepingCorners(surface, sign * radius);
    };
    if (useCurvatureDisplay) {
      const getMax = () => 1 / minimumLensRadius(element);
      return buildEditControl({
        element,
        label,
        range: new Range(SPHERICAL_CURVATURE_MIN, SPHERICAL_CURVATURE_MAX),
        delta: 0.05,
        read: () => toCurvature(read()),
        write: (kappa) => write(toRadius(kappa)),
        triggerRebuild,
        limit: limitTo(() => -getMax(), getMax),
      });
    }
    return buildEditControl({
      element,
      label,
      range: new Range(SPHERICAL_RADIUS_MIN, SPHERICAL_RADIUS_MAX),
      delta: 0.1,
      decimalPlaces: 2,
      read,
      write,
      triggerRebuild,
      fallback,
      limit: excludeGap(() => minimumLensRadius(element)),
    });
  };

  const labels = useCurvatureDisplay
    ? {
        r1: controlStrings.kappa1LeftSurfaceStringProperty,
        r2: isRIP ? controlStrings.kappa2RightRIPStringProperty : controlStrings.kappa2RightSurfaceStringProperty,
      }
    : {
        r1: controlStrings.r1LeftSurfaceStringProperty,
        r2: isRIP ? controlStrings.r2RightRIPStringProperty : controlStrings.r2RightSurfaceStringProperty,
      };
  return assembleLensControls(element, triggerRebuild, [
    buildSurface("r1", labels.r1, SPHERICAL_R1_FALLBACK),
    buildSurface("r2", labels.r2, SPHERICAL_R2_FALLBACK),
  ]);
}

/**
 * Controls for a lens with one adjustable surface radius whose sign is fixed
 * by the lens type. The slider shows the positive magnitude (or curvature
 * 1/|R|); the stored radius keeps the sign it had when the panel opened.
 */
function buildFixedSignSurfaceControls(
  element: SphericalLens,
  triggerRebuild: () => void,
  surface: "r1" | "r2",
  fallbackRadius: number,
  useCurvatureDisplay: boolean,
): EditControlsResult {
  const controlStrings = StringManager.getInstance().getControlStrings();
  const sign: 1 | -1 = element.getDR1R2()[surface] >= 0 ? 1 : -1;
  const readMagnitude = () => sign * element.getDR1R2()[surface];
  const writeMagnitude = (magnitude: number): void => {
    element.applyRadiusKeepingCorners(surface, sign * magnitude);
  };
  const surfaceControl = useCurvatureDisplay
    ? buildEditControl({
        element,
        label: controlStrings.curvatureStringProperty,
        range: new Range(CONSTRAINED_CURVATURE_MIN, CONSTRAINED_CURVATURE_MAX),
        delta: 0.01,
        read: () => 1 / readMagnitude(),
        write: (kappa) => writeMagnitude(1 / kappa),
        triggerRebuild,
        fallback: 1 / Math.abs(fallbackRadius),
        limit: limitTo(
          () => CONSTRAINED_CURVATURE_MIN,
          () => 1 / minimumLensRadius(element),
        ),
      })
    : buildEditControl({
        element,
        label: controlStrings.radiusOfCurvatureStringProperty,
        range: new Range(CONSTRAINED_LENS_RADIUS_MIN, SPHERICAL_RADIUS_MAX),
        delta: 0.1,
        decimalPlaces: 2,
        read: readMagnitude,
        write: writeMagnitude,
        triggerRebuild,
        fallback: Math.abs(fallbackRadius),
        limit: limitTo(
          () => minimumLensRadius(element),
          () => SPHERICAL_RADIUS_MAX,
        ),
      });
  return assembleLensControls(element, triggerRebuild, [surfaceControl]);
}

/**
 * Controls for symmetric lenses (BiconvexLens, BiconcaveLens).
 * Shows a single "Radius of Curvature" slider (positive magnitude) instead of
 * separate R₁ / R₂ sliders, since both surfaces are always equal-magnitude.
 * The sign is fixed by lens type (r1 > 0 biconvex, r1 < 0 biconcave).
 */
export function buildSymmetricLensControls(
  element: SphericalLens,
  triggerRebuild: () => void,
  _signConvention: SignConvention,
  useCurvatureDisplay: boolean,
): EditControlsResult {
  return buildFixedSignSurfaceControls(element, triggerRebuild, "r1", SPHERICAL_R1_FALLBACK, useCurvatureDisplay);
}

/**
 * Controls for plano lenses (PlanoConvexLens, PlanoConcaveLens).
 * Shows only the R₂ (curved surface) slider — the R₁ surface is always flat
 * (Infinity) and is not user-adjustable. The sign is fixed by lens type
 * (r2 < 0 plano-convex, r2 > 0 plano-concave).
 */
export function buildPlanoLensControls(
  element: SphericalLens,
  triggerRebuild: () => void,
  _signConvention: SignConvention,
  useCurvatureDisplay: boolean,
): EditControlsResult {
  return buildFixedSignSurfaceControls(element, triggerRebuild, "r2", SPHERICAL_R2_FALLBACK, useCurvatureDisplay);
}

export function buildIdealLensControls(element: IdealLens, triggerRebuild: () => void): EditControlsResult {
  return toEditControlsResult(
    buildFocalLengthControl(element, triggerRebuild),
    buildSegmentLengthControl(element, triggerRebuild),
    buildSegmentAngleControl(element, triggerRebuild),
  );
}

/** Refractive index + angle + length for HalfPlaneGlass (boundary segment p1–p2). */
export function buildHalfPlaneGlassControls(element: HalfPlaneGlass, triggerRebuild: () => void): EditControlsResult {
  return toEditControlsResult(
    buildRefractiveIndexControl(element, triggerRebuild),
    buildSegmentAngleControl(element, triggerRebuild),
    buildSegmentLengthControl(element, triggerRebuild),
  );
}

/** Generic refractive-index-only control for plain Glass and CircleGlass. */
export function buildRefractiveIndexControls(element: BaseGlass, triggerRebuild: () => void): EditControlsResult {
  return toEditControlsResult(buildRefractiveIndexControl(element, triggerRebuild));
}

/** Size + angle + refractive index for a fixed-shape prism. */
function buildFixedShapePrismControls(
  element: FixedShapePrism,
  sizeLabel: ReadOnlyProperty<string>,
  getSize: () => number,
  setSize: (v: number) => void,
  triggerRebuild: () => void,
): EditControlsResult {
  return toEditControlsResult(
    buildEditControl({
      element,
      label: sizeLabel,
      range: new Range(PRISM_SIZE_MIN_M, PRISM_SIZE_MAX_M),
      delta: PRISM_SIZE_DELTA,
      read: getSize,
      write: setSize,
      triggerRebuild,
    }),
    buildRotationControl(element, triggerRebuild),
    buildRefractiveIndexControl(element, triggerRebuild),
  );
}

export function buildEquilateralPrismControls(
  element: EquilateralPrism,
  triggerRebuild: () => void,
): EditControlsResult {
  return buildFixedShapePrismControls(
    element,
    StringManager.getInstance().getControlStrings().sizeStringProperty,
    () => element.size,
    (v) => element.setSize(v),
    triggerRebuild,
  );
}

function buildLegLengthPrismControls(
  element: RightAnglePrism | PorroPrism,
  triggerRebuild: () => void,
): EditControlsResult {
  return buildFixedShapePrismControls(
    element,
    StringManager.getInstance().getControlStrings().legLengthStringProperty,
    () => element.legLength,
    (v) => element.setLegLength(v),
    triggerRebuild,
  );
}

export function buildRightAnglePrismControls(element: RightAnglePrism, triggerRebuild: () => void): EditControlsResult {
  return buildLegLengthPrismControls(element, triggerRebuild);
}

export function buildPorroPrismControls(element: PorroPrism, triggerRebuild: () => void): EditControlsResult {
  return buildLegLengthPrismControls(element, triggerRebuild);
}

/** Width + height + angle + refractive index for a DimensionalGlass element. */
function buildDimensionalGlassControls(
  element: SlabGlass | ParallelogramPrism | DovePrism,
  triggerRebuild: () => void,
): EditControlsResult {
  const controlStrings = StringManager.getInstance().getControlStrings();
  return toEditControlsResult(
    buildEditControl({
      element,
      label: controlStrings.widthStringProperty,
      range: new Range(DIMENSIONAL_GLASS_WIDTH_MIN_M, DIMENSIONAL_GLASS_WIDTH_MAX_M),
      delta: DIMENSIONAL_GLASS_SIZE_DELTA,
      read: () => element.width,
      write: (v) => element.setWidth(v),
      triggerRebuild,
    }),
    buildEditControl({
      element,
      label: controlStrings.heightStringProperty,
      range: new Range(DIMENSIONAL_GLASS_HEIGHT_MIN_M, DIMENSIONAL_GLASS_HEIGHT_MAX_M),
      delta: DIMENSIONAL_GLASS_SIZE_DELTA,
      read: () => element.height,
      write: (v) => element.setHeight(v),
      triggerRebuild,
    }),
    buildRotationControl(element, triggerRebuild),
    buildRefractiveIndexControl(element, triggerRebuild),
  );
}

export function buildSlabGlassControls(element: SlabGlass, triggerRebuild: () => void): EditControlsResult {
  return buildDimensionalGlassControls(element, triggerRebuild);
}

export function buildParallelogramPrismControls(
  element: ParallelogramPrism,
  triggerRebuild: () => void,
): EditControlsResult {
  return buildDimensionalGlassControls(element, triggerRebuild);
}

export function buildDovePrismControls(element: DovePrism, triggerRebuild: () => void): EditControlsResult {
  return buildDimensionalGlassControls(element, triggerRebuild);
}
