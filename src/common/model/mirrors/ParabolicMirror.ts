/**
 * ParabolicMirror.ts
 *
 * A parabolic mirror defined by two endpoints (p1, p2) and the vertex (p3).
 * Rays are intersected with the exact curve and reflected about its true
 * normal, so rays parallel to the axis all meet at the focus.
 */

import { ELEMENT_CATEGORY_MIRROR, ELEMENT_TYPE_PARABOLIC_MIRROR } from "../../../OpticsLabIdentifiers.js";
import { BaseElement } from "../optics/BaseElement.js";
import { type Bounds, type Point, parabolaBounds, rayParabolaIntersection } from "../optics/Geometry.js";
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

  public getBounds(): Bounds {
    return parabolaBounds(this.p1, this.p2, this.p3);
  }

  public override checkRayIntersection(ray: SimulationRay): IntersectionResult | null {
    const hit = rayParabolaIntersection(ray.origin, ray.direction, this.p1, this.p2, this.p3, MIN_RAY_LENGTH_SQ);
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
