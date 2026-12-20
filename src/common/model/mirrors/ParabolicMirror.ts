/**
 * ParabolicMirror.ts
 *
 * A parabolic mirror defined by two endpoints (p1, p2) and the vertex (p3).
 * The parabola is approximated by a series of line segments, and ray
 * intersection is tested against each segment. The local surface normal
 * is interpolated from the neighboring segment normals.
 */

import { PARABOLIC_MIRROR_SEGMENT_COUNT } from "../../../OpticsLabConstants.js";
import { ELEMENT_CATEGORY_MIRROR, ELEMENT_TYPE_PARABOLIC_MIRROR } from "../../../OpticsLabIdentifiers.js";
import { BaseElement } from "../optics/BaseElement.js";
import {
  type Bounds,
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

export class ParabolicMirror extends BaseElement {
  public readonly type = ELEMENT_TYPE_PARABOLIC_MIRROR;
  public readonly category: ElementCategory = ELEMENT_CATEGORY_MIRROR;

  public p1: Point;
  public p2: Point;
  /** Vertex of the parabola. */
  public p3: Point;

  public constructor(p1: Point, p2: Point, p3: Point) {
    super();
    this.p1 = p1;
    this.p2 = p2;
    this.p3 = p3;
  }

  /**
   * Compute the polyline approximation of the parabola in scene coordinates.
   * The parabola is defined so that its vertex is at p3, its axis is
   * perpendicular to the chord p1–p2 passing through p3, and it passes
   * through p1 and p2.
   */
  private computePoints(): Point[] {
    return sampleParabolaPoints(this.p1, this.p2, this.p3, PARABOLIC_MIRROR_SEGMENT_COUNT);
  }

  public getBounds(): Bounds {
    return pointsBounds(this.computePoints());
  }

  public override checkRayIntersection(ray: SimulationRay): IntersectionResult | null {
    const hit = rayPolylineIntersection(ray.origin, ray.direction, this.computePoints(), MIN_RAY_LENGTH_SQ);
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
    return { type: this.type, p1: this.p1, p2: this.p2, p3: this.p3 };
  }
}
