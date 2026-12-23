/**
 * AperturedParabolicMirror.ts
 *
 * A parabolic mirror with a centered aperture (hole). Rays hitting within
 * the aperture half-width of the mirror's axis pass through unimpeded;
 * rays outside the aperture are reflected parabolically.
 *
 * Geometry matches ParabolicMirror exactly. The additional field
 * `apertureHalfWidth` (metres) controls the radius of the central opening,
 * measured along the chord direction from the chord midpoint.
 */

import { APERTURED_MIRROR_MAX_APERTURE_FRACTION, PARABOLIC_MIRROR_SEGMENT_COUNT } from "../../../OpticsLabConstants.js";
import { ELEMENT_CATEGORY_MIRROR, ELEMENT_TYPE_APERTURED_PARABOLIC_MIRROR } from "../../../OpticsLabIdentifiers.js";
import { BaseElement } from "../optics/BaseElement.js";
import {
  type Bounds,
  distance,
  type Point,
  parabolaBounds,
  rayParabolaIntersection,
  sampleParabolaPoints,
} from "../optics/Geometry.js";
import { MIN_RAY_LENGTH_SQ } from "../optics/OpticsConstants.js";
import type {
  ElementCategory,
  IntersectionResult,
  RayInteractionResult,
  SimulationRay,
} from "../optics/OpticsTypes.js";
import { specularReflection } from "./specularReflection.js";

export class AperturedParabolicMirror extends BaseElement {
  public readonly type = ELEMENT_TYPE_APERTURED_PARABOLIC_MIRROR;
  public readonly category: ElementCategory = ELEMENT_CATEGORY_MIRROR;

  public p1: Point;
  public p2: Point;
  /** Vertex of the parabola (constrained to perpendicular bisector of p1–p2). */
  public p3: Point;
  /** Half-width (metres) of the central aperture, measured along the chord. */
  public apertureHalfWidth: number;

  public constructor(p1: Point, p2: Point, p3: Point, apertureHalfWidth: number) {
    super();
    this.p1 = p1;
    this.p2 = p2;
    this.p3 = p3;
    this.apertureHalfWidth = apertureHalfWidth;
  }

  /**
   * Sample the parabola in scene coordinates for drawing. Ray tracing uses the exact curve.
   */
  public computePoints(): Point[] {
    return sampleParabolaPoints(this.p1, this.p2, this.p3, PARABOLIC_MIRROR_SEGMENT_COUNT);
  }

  public getBounds(): Bounds {
    return parabolaBounds(this.p1, this.p2, this.p3);
  }

  public override checkRayIntersection(ray: SimulationRay): IntersectionResult | null {
    const halfAperture = distance(this.p1, this.p2) / 2;
    // Clamp aperture to half the mirror width so it never fully blocks reflection
    const effectiveHalfWidth = Math.min(this.apertureHalfWidth, halfAperture * APERTURED_MIRROR_MAX_APERTURE_FRACTION);
    // Hits within the central aperture pass straight through.
    const hit = rayParabolaIntersection(
      ray.origin,
      ray.direction,
      this.p1,
      this.p2,
      this.p3,
      MIN_RAY_LENGTH_SQ,
      effectiveHalfWidth,
    );
    return hit ? { ...hit, element: this } : null;
  }

  public override onRayIncident(
    ray: SimulationRay,
    intersection: IntersectionResult,
    _config?: unknown,
  ): RayInteractionResult {
    return specularReflection(ray, intersection);
  }

  public serialize(): Record<string, unknown> {
    return {
      type: this.type,
      p1: this.p1,
      p2: this.p2,
      p3: this.p3,
      apertureHalfWidth: this.apertureHalfWidth,
    };
  }
}
