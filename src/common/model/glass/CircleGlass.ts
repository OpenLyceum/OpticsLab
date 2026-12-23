/**
 * CircleGlass.ts
 *
 * A circular glass element defined by a center (p1) and a point on the
 * boundary (p2). Refracts rays at both entry and exit surfaces using
 * Snell's law with Fresnel partial reflections.
 */

import { DEFAULT_REFRACTIVE_INDEX } from "../../../OpticsLabConstants.js";
import { ELEMENT_TYPE_CIRCLE_GLASS } from "../../../OpticsLabIdentifiers.js";
import {
  type Bounds,
  circle,
  distance,
  normalize,
  type Point,
  pointInCircle,
  rayCircleIntersections,
  subtract,
} from "../optics/Geometry.js";
import { MIN_RAY_LENGTH_SQ } from "../optics/OpticsConstants.js";
import type { IntersectionResult, SimulationRay } from "../optics/OpticsTypes.js";
import { BaseGlass } from "./BaseGlass.js";

export class CircleGlass extends BaseGlass {
  public readonly type = ELEMENT_TYPE_CIRCLE_GLASS;

  /** Center of the circle. */
  public p1: Point;
  /** A point on the circle boundary. */
  public p2: Point;

  public constructor(p1: Point, p2: Point, refIndex = DEFAULT_REFRACTIVE_INDEX) {
    super(refIndex);
    this.p1 = p1;
    this.p2 = p2;
  }

  private get radius(): number {
    return distance(this.p1, this.p2);
  }

  public override getBounds(): Bounds {
    const r = this.radius;
    return { minX: this.p1.x - r, minY: this.p1.y - r, maxX: this.p1.x + r, maxY: this.p1.y + r };
  }

  public override checkRayIntersection(ray: SimulationRay): IntersectionResult | null {
    const r = this.radius;
    const hits = rayCircleIntersections(ray.origin, ray.direction, circle(this.p1, r));
    for (const hit of hits) {
      const dSq = (hit.point.x - ray.origin.x) ** 2 + (hit.point.y - ray.origin.y) ** 2;
      if (dSq < MIN_RAY_LENGTH_SQ) {
        continue;
      }
      const outwardNormal = normalize(subtract(hit.point, this.p1));
      return { point: hit.point, t: hit.t, element: this, normal: outwardNormal };
    }
    return null;
  }

  /**
   * Returns 1 when the ray is traveling inside the circle (glass→air),
   * -1 when outside (air→glass). The sample is the midpoint of the segment
   * up to the hit: a point on the circumference is not inside (`pointInCircle`
   * is strict), so testing the ray origin mis-labels the exit.
   */
  public getIncidentType(ray: SimulationRay, surfacePoint: Point): number {
    return pointInCircle(this.incidentSample(ray, surfacePoint), circle(this.p1, this.radius)) ? 1 : -1;
  }

  public serialize(): Record<string, unknown> {
    return { type: this.type, p1: this.p1, p2: this.p2, refIndex: this.refIndex };
  }
}
