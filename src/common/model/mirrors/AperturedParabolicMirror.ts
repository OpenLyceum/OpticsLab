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
  pointsBounds,
  rayPolylineIntersection,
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
   * Compute the polyline approximation of the parabola in scene coordinates.
   * Uses the same geometry sampler as ParabolicMirror.
   */
  public computePoints(): Point[] {
    return sampleParabolaPoints(this.p1, this.p2, this.p3, PARABOLIC_MIRROR_SEGMENT_COUNT);
  }

  public getBounds(): Bounds {
    return pointsBounds(this.computePoints());
  }

  /**
   * Returns the signed chord-axis coordinate of a hit point (positive toward p2).
   * Used to determine whether the hit falls within the aperture.
   */
  private chordCoord(p: Point): number {
    const chordMidX = (this.p1.x + this.p2.x) / 2;
    const chordMidY = (this.p1.y + this.p2.y) / 2;
    const chordLen = distance(this.p1, this.p2);
    if (chordLen < 1e-10) {
      return 0;
    }
    const tangentX = (this.p2.x - this.p1.x) / chordLen;
    const tangentY = (this.p2.y - this.p1.y) / chordLen;
    return (p.x - chordMidX) * tangentX + (p.y - chordMidY) * tangentY;
  }

  public override checkRayIntersection(ray: SimulationRay): IntersectionResult | null {
    const halfAperture = distance(this.p1, this.p2) / 2;
    // Clamp aperture to half the mirror width so it never fully blocks reflection
    const effectiveHalfWidth = Math.min(this.apertureHalfWidth, halfAperture * APERTURED_MIRROR_MAX_APERTURE_FRACTION);
    // Hits within the central aperture pass straight through.
    const hit = rayPolylineIntersection(
      ray.origin,
      ray.direction,
      this.computePoints(),
      MIN_RAY_LENGTH_SQ,
      (hitPoint) => Math.abs(this.chordCoord(hitPoint)) >= effectiveHalfWidth,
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
