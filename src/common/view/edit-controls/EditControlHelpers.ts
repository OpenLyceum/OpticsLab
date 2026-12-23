/**
 * EditControlHelpers.ts
 *
 * Shared utilities for building edit-panel controls. Every control is made by
 * buildEditControl(), which keeps the slider and the model in step, limits the
 * slider to values the element accepts, and records one undo step per
 * interaction. The rest are common controls and segment helpers.  All symbols are
 * re-used across the per-element-family control builders.
 */

import { NumberProperty, type ReadOnlyProperty } from "scenerystack/axon";
import { Dimension2, Range, roundToInterval } from "scenerystack/dot";
import { NumberControl, type NumberControlOptions, SpectrumSliderTrack, VisibleColor } from "scenerystack/scenery-phet";
import { Tandem } from "scenerystack/tandem";
import { StringManager } from "../../../i18n/StringManager.js";
import OpticsLabColors from "../../../OpticsLabColors.js";
import {
  ARC_MIRROR_CURVATURE_MAX,
  ARC_MIRROR_CURVATURE_MIN,
  ARC_MIRROR_RADIUS_MAX,
  ARC_MIRROR_RADIUS_MIN,
  ELEMENT_ANGLE_MAX_DEG,
  ELEMENT_ANGLE_MIN_DEG,
  FOCAL_LENGTH_MAX_M,
  FOCAL_LENGTH_MIN_M,
  FOCAL_LENGTH_STEP_M,
  FONT_11PX,
  SEGMENT_LENGTH_MAX,
  SEGMENT_LENGTH_MIN,
  SLIDER_THUMB_HEIGHT,
  SLIDER_THUMB_WIDTH,
  SLIDER_TRACK_HEIGHT,
  SLIDER_TRACK_WIDTH,
  WAVELENGTH_CONTROL_DELTA,
  WAVELENGTH_MAX_NM,
  WAVELENGTH_MIN_NM,
} from "../../../OpticsLabConstants.js";
import type { BaseElement } from "../../model/optics/BaseElement.js";
import type { Point } from "../../model/optics/Geometry.js";
import { SymmetricWavelengthThumb } from "../SymmetricWavelengthThumb.js";
import { createDragHistoryHooks } from "../ViewHelpers.js";
import type { EditControl } from "./EditControlsResult.js";

// ── Module-level constants ────────────────────────────────────────────────────

const SLIDER_TRACK_SIZE = new Dimension2(SLIDER_TRACK_WIDTH, SLIDER_TRACK_HEIGHT);
const SLIDER_THUMB_SIZE = new Dimension2(SLIDER_THUMB_WIDTH, SLIDER_THUMB_HEIGHT);
const LABEL_FONT = FONT_11PX;

// ── Value limits ──────────────────────────────────────────────────────────────

/**
 * Maps a requested slider value to one the element accepts. `previous` is the current value when the
 * request is a step from it (arrow keys and buttons), or null when the pointer names a position.
 */
type ValueLimit = (value: number, previous: number | null) => number;

/**
 * Excludes the values strictly between −halfWidth and +halfWidth, where the quantity has no meaning (a
 * zero focal length, a radius smaller than the half-aperture). A pointer lands on the edge on its own
 * side of zero. A step stops at the near edge, and a further step inward crosses to the far edge, so
 * both signs can be reached with the arrow keys.
 */
export function excludeGap(getHalfWidth: () => number): ValueLimit {
  return (value, previous) => {
    const halfWidth = getHalfWidth();
    if (Math.abs(value) >= halfWidth) {
      return value;
    }
    if (previous === null) {
      return value < 0 ? -halfWidth : halfWidth;
    }
    const side = previous < 0 ? -1 : 1;
    const isAtEdge = Math.abs(previous) <= halfWidth * (1 + 1e-9);
    const isInward = value * side < previous * side;
    return (isAtEdge && isInward ? -side : side) * halfWidth;
  };
}

/** Limits a value to a range whose ends may depend on the element. */
export function limitTo(getMin: () => number, getMax: () => number): ValueLimit {
  return (value) => Math.max(getMin(), Math.min(getMax(), value));
}

/** A slider value that can hold only what its limit allows, however it is set. */
class LimitedNumberProperty extends NumberProperty {
  /** Undefined only while the superclass constructor runs. */
  private readonly limit: ValueLimit | undefined;
  private isLimited = true;

  public constructor(value: number, range: Range, limit: ValueLimit, tandem: Tandem) {
    super(value, { range, tandem });
    this.limit = limit;
  }

  public override get value(): number {
    return super.value;
  }

  public override set value(value: number) {
    this.set(value);
  }

  public override set(value: number): void {
    super.set(this.limit && this.isLimited ? this.range.constrainValue(this.limit(value, this.value)) : value);
  }

  /** Show the element's actual value as it is. */
  public setFromModel(value: number): void {
    this.isLimited = false;
    this.set(value);
    this.isLimited = true;
  }
}

// ── Control builder ───────────────────────────────────────────────────────────

/** Clamp a number to a range, replacing non-finite values with a fallback. */
function safeClamp(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

/** Number of decimal places to show for a given step size. */
function decimalPlacesForDelta(delta: number): number {
  const absoluteDelta = Math.abs(delta);
  if (absoluteDelta >= 1) {
    return 0;
  }
  if (absoluteDelta >= 0.1) {
    return 1;
  }
  return 2;
}

type EditControlSpec = {
  /** The element being edited; its state before and after each interaction is recorded for undo. */
  element: BaseElement;
  label: ReadOnlyProperty<string>;
  range: Range;
  delta: number;
  /** Digits shown in the readout. Defaults to the precision of `delta`. */
  decimalPlaces?: number;
  /** Current value in the element. */
  read: () => number;
  /** Apply an accepted slider value to the element. */
  write: (value: number) => void;
  triggerRebuild: () => void;
  /** Shown when `read` is not finite, e.g. the radius of a flat surface. */
  fallback?: number;
  /** Restricts the slider to values the element accepts. */
  limit?: ValueLimit;
  /** Undo-step description. */
  description?: string;
  tandem?: Tandem;
  /** Extra NumberControl options, built from the slider's Property. */
  createOptions?: (property: NumberProperty) => NumberControlOptions;
};

/** Build a labeled slider with a readout and arrow buttons that edits one quantity of an element. */
export function buildEditControl(spec: EditControlSpec): EditControl {
  const { element, label, range, delta, read, write, triggerRebuild } = spec;
  const tandem = spec.tandem ?? Tandem.OPTIONAL;
  const limit = spec.limit ?? ((value: number) => value);
  const readForDisplay = (): number => safeClamp(read(), range.min, range.max, spec.fallback ?? range.min);

  const property = new LimitedNumberProperty(readForDisplay(), range, limit, tandem.createTandem("numberProperty"));
  // While the slider writes to the model, the refresh that follows must not move the slider; while a
  // refresh moves the slider, the (clamped) slider value must not be written back to the model.
  let isWriting = false;
  let isRefreshing = false;
  property.lazyLink((value) => {
    if (isRefreshing) {
      return;
    }
    isWriting = true;
    write(value);
    triggerRebuild();
    isWriting = false;
  });

  const history = createDragHistoryHooks(spec.description ?? "Edit property", element);
  // Round before applying the limit, so that a limit between two steps can still be reached.
  const limitOptions = {
    constrainValue: (value: number) => range.constrainValue(limit(roundToInterval(value, delta), null)),
    pdomMapValue: limit,
  };
  const control = new NumberControl(label, property, range, {
    accessibleName: label,
    ...numberControlOptions(delta, spec.decimalPlaces ?? decimalPlacesForDelta(delta), tandem, limitOptions),
    startCallback: history.start,
    endCallback: history.end,
    ...spec.createOptions?.(property),
  });
  return {
    control,
    refresh: () => {
      if (isWriting) {
        return;
      }
      isRefreshing = true;
      property.setFromModel(readForDisplay());
      isRefreshing = false;
    },
  };
}

/** Wavelength control with a spectrum-coloured track and a symmetric thumb centred on the track. */
export function buildWavelengthControl(
  element: BaseElement & { wavelength: number },
  triggerRebuild: () => void,
): EditControl {
  const range = new Range(WAVELENGTH_MIN_NM, WAVELENGTH_MAX_NM);
  const tandem = Tandem.OPTIONAL;
  return buildEditControl({
    element,
    label: StringManager.getInstance().getControlStrings().wavelengthStringProperty,
    range,
    delta: WAVELENGTH_CONTROL_DELTA,
    read: () => element.wavelength,
    write: (v) => {
      element.wavelength = v;
    },
    triggerRebuild,
    description: "Edit wavelength",
    createOptions: (property) => ({
      accessibleName: StringManager.getInstance().getCommonA11yStrings().wavelengthStringProperty,
      numberDisplayOptions: { ...numberDisplayOptions(0), valuePattern: "{0} nm" },
      sliderOptions: {
        trackNode: new SpectrumSliderTrack(property, range, {
          valueToColor: VisibleColor.wavelengthToColor,
          size: SLIDER_TRACK_SIZE,
          tandem: tandem.createTandem("spectrumTrack"),
        }),
        thumbNode: new SymmetricWavelengthThumb(property),
        tandem: tandem.createTandem("slider"),
      },
    }),
  });
}

function numberDisplayOptions(decimalPlaces: number) {
  return {
    decimalPlaces,
    textOptions: { fill: OpticsLabColors.overlayValueFillProperty, font: LABEL_FONT },
    backgroundFill: OpticsLabColors.overlayInputBackgroundProperty,
    backgroundStroke: OpticsLabColors.overlayInputBorderProperty,
  };
}

/** How the slider turns pointer positions and keyboard steps into accepted values. */
type SliderLimitOptions = {
  constrainValue: (value: number) => number;
  pdomMapValue: (value: number, previous: number) => number;
};

/** NumberControl options shared by every control in the panel. */
function numberControlOptions(delta: number, decimalPlaces: number, tandem: Tandem, limitOptions: SliderLimitOptions) {
  return {
    delta,
    includeArrowButtons: true,
    soundGenerator: null,
    layoutFunction: NumberControl.createLayoutFunction4({ verticalSpacing: 4 }),
    titleNodeOptions: { fill: OpticsLabColors.overlayLabelFillProperty, font: LABEL_FONT },
    numberDisplayOptions: numberDisplayOptions(decimalPlaces),
    sliderOptions: {
      trackSize: SLIDER_TRACK_SIZE,
      thumbSize: SLIDER_THUMB_SIZE,
      tandem: tandem.createTandem("slider"),
      ...limitOptions,
    },
    tandem,
  };
}

// ── Shared segment helpers ────────────────────────────────────────────────────

/** An element defined by, or built around, a segment from p1 to p2. */
type SegmentElement = BaseElement & { p1: Point; p2: Point };

/** Euclidean length of a two-point segment in model space. */
export function segmentLength(p1: Point, p2: Point): number {
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

/** Angle of a segment in degrees, normalised to [0, 360). */
export function segmentAngleDeg(p1: Point, p2: Point): number {
  const deg = Math.atan2(p2.y - p1.y, p2.x - p1.x) * (180 / Math.PI);
  return ((deg % 360) + 360) % 360;
}

/** Rotate a segment to newAngleDeg while keeping its centre and length fixed. */
export function rotateSegment(p1: Point, p2: Point, newAngleDeg: number): { p1: Point; p2: Point } {
  const cx = (p1.x + p2.x) / 2;
  const cy = (p1.y + p2.y) / 2;
  const half = Math.hypot(p2.x - p1.x, p2.y - p1.y) / 2;
  const rad = newAngleDeg * (Math.PI / 180);
  return {
    p1: { x: cx - Math.cos(rad) * half, y: cy - Math.sin(rad) * half },
    p2: { x: cx + Math.cos(rad) * half, y: cy + Math.sin(rad) * half },
  };
}

/**
 * Rotate the direction segment about p1 (origin): p1 fixed, p2 moves on a circle
 * of radius |p2−p1|. Matches arc-source-style rotation around the source centre.
 */
function rotateSegmentAboutP1(p1: Point, p2: Point, newAngleDeg: number): { p1: Point; p2: Point } {
  let len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  if (len < 1e-10) {
    len = SEGMENT_LENGTH_MIN;
  }
  const rad = newAngleDeg * (Math.PI / 180);
  return {
    p1: { x: p1.x, y: p1.y },
    p2: { x: p1.x + Math.cos(rad) * len, y: p1.y + Math.sin(rad) * len },
  };
}

/** Resize a segment to newLength while keeping its centre and orientation fixed. */
function resizeSegment(p1: Point, p2: Point, newLength: number): { p1: Point; p2: Point } {
  const cx = (p1.x + p2.x) / 2;
  const cy = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  const ux = len > 1e-10 ? dx / len : 1;
  const uy = len > 1e-10 ? dy / len : 0;
  const half = newLength / 2;
  return {
    p1: { x: cx - ux * half, y: cy - uy * half },
    p2: { x: cx + ux * half, y: cy + uy * half },
  };
}

// ── Shared controls ───────────────────────────────────────────────────────────

/** Normalizes an angle in radians to degrees in [0, 360). */
export function radiansToDegrees360(rad: number): number {
  return (((rad * (180 / Math.PI)) % 360) + 360) % 360;
}

/** Build a 0–360° angle control. `read` and `write` use degrees. */
export function buildAngleControl(
  element: BaseElement,
  read: () => number,
  write: (deg: number) => void,
  triggerRebuild: () => void,
): EditControl {
  return buildEditControl({
    element,
    label: StringManager.getInstance().getControlStrings().angleStringProperty,
    range: new Range(ELEMENT_ANGLE_MIN_DEG, ELEMENT_ANGLE_MAX_DEG),
    delta: 1,
    read,
    write,
    triggerRebuild,
    description: "Rotate element",
  });
}

/** Angle control that rotates a p1/p2 segment around its centre while keeping the length fixed. */
export function buildSegmentAngleControl(element: SegmentElement, triggerRebuild: () => void): EditControl {
  return buildAngleControl(
    element,
    () => segmentAngleDeg(element.p1, element.p2),
    (deg) => {
      Object.assign(element, rotateSegment(element.p1, element.p2, deg));
    },
    triggerRebuild,
  );
}

/** Angle control that rotates p2 around p1 while keeping |p2−p1| fixed (single ray, continuous spectrum). */
export function buildDirectionAngleAboutP1Control(element: SegmentElement, triggerRebuild: () => void): EditControl {
  return buildAngleControl(
    element,
    () => segmentAngleDeg(element.p1, element.p2),
    (deg) => {
      Object.assign(element, rotateSegmentAboutP1(element.p1, element.p2, deg));
    },
    triggerRebuild,
  );
}

type SegmentLengthOptions = {
  /** Defaults to "Length". */
  label?: ReadOnlyProperty<string>;
  /** Longest segment the element accepts, when shorter than the slider's range. */
  getMaxLength?: () => number;
  /** Called after p1 and p2 change, to rebuild geometry derived from them. */
  afterResize?: () => void;
};

/** Length control for any element with p1/p2 endpoints; resizes about the centre. */
export function buildSegmentLengthControl(
  element: SegmentElement,
  triggerRebuild: () => void,
  options: SegmentLengthOptions = {},
): EditControl {
  const { getMaxLength } = options;
  return buildEditControl({
    element,
    label: options.label ?? StringManager.getInstance().getControlStrings().lengthStringProperty,
    range: new Range(SEGMENT_LENGTH_MIN, SEGMENT_LENGTH_MAX),
    delta: 0.05,
    read: () => segmentLength(element.p1, element.p2),
    write: (v) => {
      Object.assign(element, resizeSegment(element.p1, element.p2, v));
      options.afterResize?.();
    },
    triggerRebuild,
    ...(getMaxLength && { limit: limitTo(() => SEGMENT_LENGTH_MIN, getMaxLength) }),
    description: "Resize element",
  });
}

/** Focal-length control for the ideal lens and mirror. Zero is not a focal length, so it is skipped. */
export function buildFocalLengthControl(
  element: BaseElement & { focalLength: number },
  triggerRebuild: () => void,
): EditControl {
  return buildEditControl({
    element,
    label: StringManager.getInstance().getControlStrings().focalLengthStringProperty,
    range: new Range(FOCAL_LENGTH_MIN_M, FOCAL_LENGTH_MAX_M),
    delta: FOCAL_LENGTH_STEP_M,
    read: () => element.focalLength,
    write: (v) => {
      element.focalLength = v;
    },
    triggerRebuild,
    limit: excludeGap(() => FOCAL_LENGTH_STEP_M),
  });
}

/**
 * Smallest radius of curvature a surface can have: half its aperture, where it is a semicircle. The
 * tiny margin keeps rounding from putting the radius just below the limit, where the model rejects it.
 */
export function minimumRadius(aperture: number): number {
  return (aperture / 2) * (1 + 1e-9);
}

/** Radius (or curvature) control for a circular-arc mirror or detector. */
export function buildArcRadiusControl(
  element: SegmentElement & { getRadius(): number | null; setRadius(r: number): void },
  triggerRebuild: () => void,
  useCurvatureDisplay: boolean,
): EditControl {
  const controlStrings = StringManager.getInstance().getControlStrings();
  const readRadius = () => element.getRadius() ?? ARC_MIRROR_RADIUS_MAX;
  const getMinRadius = () => minimumRadius(segmentLength(element.p1, element.p2));
  if (useCurvatureDisplay) {
    // Curvature mode: κ = 1/R (m⁻¹)
    return buildEditControl({
      element,
      label: controlStrings.curvatureStringProperty,
      range: new Range(ARC_MIRROR_CURVATURE_MIN, ARC_MIRROR_CURVATURE_MAX),
      delta: 0.01,
      read: () => 1 / readRadius(),
      write: (kappa) => element.setRadius(1 / kappa),
      triggerRebuild,
      limit: limitTo(
        () => ARC_MIRROR_CURVATURE_MIN,
        () => 1 / getMinRadius(),
      ),
    });
  }
  return buildEditControl({
    element,
    label: controlStrings.radiusOfCurvatureStringProperty,
    range: new Range(ARC_MIRROR_RADIUS_MIN, ARC_MIRROR_RADIUS_MAX),
    delta: 0.1,
    decimalPlaces: 2,
    read: readRadius,
    write: (v) => element.setRadius(v),
    triggerRebuild,
    limit: limitTo(getMinRadius, () => ARC_MIRROR_RADIUS_MAX),
  });
}
