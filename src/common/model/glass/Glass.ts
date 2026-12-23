/**
 * Glass.ts
 *
 * A glass element whose boundary is a closed path of line segments and/or
 * circular arcs. Rays crossing any edge are refracted by Snell's law.
 * Inside/outside determination uses the test-ray parity approach from
 * ../Baseline/OpticsLab/ray-optics/src/core/sceneObjs/glass/Glass.js.
 *
 * Path format:
 *   path[i].arc === false (or undefined): regular vertex.
 *     If both path[i] and path[i+1] are non-arc, the edge i→i+1 is a line.
 *   path[i].arc === true: arc control point.
 *     The triple (path[i-1], path[i], path[i+1]) defines a circular arc
 *     from the previous vertex through the control point to the next vertex.
 */

import { DEFAULT_CAUCHY_B, DEFAULT_REFRACTIVE_INDEX } from "../../../OpticsLabConstants.js";
import { ELEMENT_TYPE_GLASS } from "../../../OpticsLabIdentifiers.js";
import {
  arcBounds,
  type Bounds,
  circle,
  distance,
  distanceSquared,
  linesIntersection,
  type Point,
  perpendicularBisector,
  point,
  pointsBounds,
  rayCircleIntersections,
  raySegmentIntersection,
  segment,
  segmentNormal,
  subtract,
} from "../optics/Geometry.js";
import { MIN_RAY_LENGTH_SQ } from "../optics/OpticsConstants.js";
import type { IntersectionResult, SimulationRay } from "../optics/OpticsTypes.js";
import { BaseGlass } from "./BaseGlass.js";

/** Ignore only a parity-probe hit that is numerically the sample point itself. */
const PARITY_MIN_DISTANCE_M = 1e-12;

/**
 * Arcs with a larger radius (metres) are treated as straight. Their sagitta is under a micrometre, and
 * the rounding error of a circle intersection would grow to the size of the minimum ray length.
 */
const FLAT_ARC_RADIUS_M = 1e6;

export interface GlassPathPoint {
  x: number;
  y: number;
  arc?: boolean;
  /** When true, the edge from this vertex to the next non-arc vertex is a flat aperture-rim edge. */
  isApertureEdge?: boolean;
}

/** Centre of the arc p1→p3→p2, or null when it is flat enough to treat as a line. */
function arcCenter(p1: Point, p2: Point, p3: Point): Point | null {
  const center = linesIntersection(perpendicularBisector(segment(p1, p3)), perpendicularBisector(segment(p2, p3)));
  return center && distance(center, p3) <= FLAT_ARC_RADIUS_M ? center : null;
}

/**
 * Check whether a candidate point q on a circle lies on the arc from p1
 * through control point p3 to p2 (rather than on the complementary arc).
 *
 * Strategy: q is on the correct arc iff q and p3 lie on the same side of
 * the chord p1→p2.  The signed area (cross product) of the chord vector
 * with each offset vector gives the side.  Matching signs → same side.
 *
 * Previous implementation used linesIntersection(chord, p3→q), which
 * returned null (and unconditionally accepted the hit) when those two
 * lines happened to be parallel — misclassifying complementary-arc hits
 * for lens shapes whose chord and control vector are nearly collinear.
 */
function isHitOnArc(q: Point, p1: Point, p2: Point, p3: Point): boolean {
  const chordDx = p2.x - p1.x;
  const chordDy = p2.y - p1.y;
  // Signed area: positive on left side of chord, negative on right.
  const sideP3 = chordDx * (p3.y - p1.y) - chordDy * (p3.x - p1.x);
  const sideQ = chordDx * (q.y - p1.y) - chordDy * (q.x - p1.x);
  // Points exactly on the chord line are accepted (degenerate flat arc).
  if (Math.abs(sideP3) < 1e-10 || Math.abs(sideQ) < 1e-10) {
    return true;
  }
  return Math.sign(sideP3) === Math.sign(sideQ);
}

export class Glass extends BaseGlass {
  public readonly type: string = ELEMENT_TYPE_GLASS;

  public path: GlassPathPoint[];

  public constructor(
    path: GlassPathPoint[],
    refIndex = DEFAULT_REFRACTIVE_INDEX,
    cauchyB = DEFAULT_CAUCHY_B,
    partialReflect = true,
  ) {
    super(refIndex, cauchyB, partialReflect);
    this.path = path;
  }

  // ── Bounding box ─────────────────────────────────────────────────────────

  public getBounds(): Bounds {
    const bounds = pointsBounds(this.path);
    // Extend for arc edges: an arc bulges beyond the box of its three defining
    // points, and an underestimated box would let the spatial index cull rays
    // that actually hit the surface.
    let { minX, minY, maxX, maxY } = bounds;
    const n = this.path.length;
    for (let i = 0; i < n; i++) {
      const current = this.path[i % n] as GlassPathPoint;
      const next = this.path[(i + 1) % n] as GlassPathPoint;
      if (next.arc && !current.arc) {
        const after = this.path[(i + 2) % n] as GlassPathPoint;
        const ab = arcBounds(point(current.x, current.y), point(after.x, after.y), point(next.x, next.y));
        minX = Math.min(minX, ab.minX);
        minY = Math.min(minY, ab.minY);
        maxX = Math.max(maxX, ab.maxX);
        maxY = Math.max(maxY, ab.maxY);
      }
    }
    return { minX, minY, maxX, maxY };
  }

  // ── Ray intersection ─────────────────────────────────────────────────────

  public override checkRayIntersection(ray: SimulationRay): IntersectionResult | null {
    if (this.path.length < 3) {
      return null;
    }

    let bestDistSq = Infinity;
    let bestResult: IntersectionResult | null = null;
    const n = this.path.length;

    for (let i = 0; i < n; i++) {
      const current = this.path[i % n] as GlassPathPoint;
      const next = this.path[(i + 1) % n] as GlassPathPoint;

      if (next.arc && !current.arc) {
        const after = this.path[(i + 2) % n] as GlassPathPoint;
        const result = this.intersectArc(ray, current, next, after, bestDistSq);
        if (result && result.distSq < bestDistSq) {
          bestDistSq = result.distSq;
          bestResult = result.hit; // fresh object — hitOnApertureEdge absent (falsy)
        }
      } else if (!(next.arc || current.arc)) {
        const result = this.intersectSegment(ray, current, next, bestDistSq);
        if (result && result.distSq < bestDistSq) {
          bestDistSq = result.distSq;
          bestResult = result.hit;
          if (current.isApertureEdge) {
            bestResult.hitOnApertureEdge = true;
          }
        }
      }
    }

    return bestResult;
  }

  private intersectArc(
    ray: SimulationRay,
    current: GlassPathPoint,
    arcControlPoint: GlassPathPoint,
    after: GlassPathPoint,
    currentBest: number,
  ): { hit: IntersectionResult; distSq: number } | null {
    const p1 = point(current.x, current.y);
    const p3 = point(arcControlPoint.x, arcControlPoint.y);
    const p2 = point(after.x, after.y);

    const center = arcCenter(p1, p2, p3);

    if (!center) {
      return this.intersectSegment(ray, current, after, currentBest);
    }

    const r = distance(center, p3);
    const hits = rayCircleIntersections(ray.origin, ray.direction, circle(center, r));

    for (const hit of hits) {
      const dSq = distanceSquared(hit.point, ray.origin);
      if (dSq < MIN_RAY_LENGTH_SQ || dSq >= currentBest) {
        continue;
      }
      if (!isHitOnArc(hit.point, p1, p2, p3)) {
        continue;
      }
      const rawNormal = subtract(hit.point, center);
      const rawLen = Math.sqrt(rawNormal.x * rawNormal.x + rawNormal.y * rawNormal.y);
      if (rawLen < 1e-12) {
        // Degenerate: hit point coincides with arc center (zero-radius arc).
        // Skip this hit rather than propagating a zero normal into refraction.
        continue;
      }
      const normal = point(rawNormal.x / rawLen, rawNormal.y / rawLen);
      return {
        hit: { point: hit.point, t: hit.t, element: this, normal },
        distSq: dSq,
      };
    }
    return null;
  }

  private intersectSegment(
    ray: SimulationRay,
    a: GlassPathPoint,
    b: GlassPathPoint,
    currentBest: number,
  ): { hit: IntersectionResult; distSq: number } | null {
    const seg = segment(point(a.x, a.y), point(b.x, b.y));
    const hit = raySegmentIntersection(ray.origin, ray.direction, seg);
    if (!hit) {
      return null;
    }

    const dSq = distanceSquared(hit.point, ray.origin);
    if (dSq < MIN_RAY_LENGTH_SQ || dSq >= currentBest) {
      return null;
    }

    const normal = segmentNormal(seg);
    return {
      hit: { point: hit.point, t: hit.t, element: this, normal },
      distSq: dSq,
    };
  }

  // ── Inside/outside determination ─────────────────────────────────────────

  public getIncidentType(ray: SimulationRay, surfacePoint: Point): number {
    // Sample the open segment, not the ray origin. After entry the origin lies
    // on the surface, and a parity test from that point depends on which way
    // the fixed probe points.
    const sample = this.incidentSample(ray, surfacePoint);
    // Use a fixed, slightly off-axis direction so the parity test is deterministic
    // across repeated calls and across wavelength components of the same ray.
    // The irrational y-component minimises the chance of the test ray passing
    // exactly through a vertex of any axis-aligned or common-angle glass path.
    // A nondeterministic direction made the same ray classify differently on
    // successive frames.
    const testDir = point(1.0, 1e-6);

    let count = 0;
    const n = this.path.length;

    for (let i = 0; i < n; i++) {
      const current = this.path[i % n] as GlassPathPoint;
      const next = this.path[(i + 1) % n] as GlassPathPoint;

      if (next.arc && !current.arc) {
        const after = this.path[(i + 2) % n] as GlassPathPoint;
        count += this.countArcIntersections(sample, testDir, current, next, after);
      } else if (!(next.arc || current.arc)) {
        count += this.countSegmentIntersections(sample, testDir, current, next);
      }
    }

    return count % 2 === 1 ? 1 : -1;
  }

  private countArcIntersections(
    origin: Point,
    dir: Point,
    current: GlassPathPoint,
    arcControlPoint: GlassPathPoint,
    after: GlassPathPoint,
  ): number {
    const p1 = point(current.x, current.y);
    const p3 = point(arcControlPoint.x, arcControlPoint.y);
    const p2 = point(after.x, after.y);

    const center = arcCenter(p1, p2, p3);

    if (!center) {
      return this.countSegmentIntersections(origin, dir, current, after);
    }

    const r = distance(center, p3);
    // The sample sits in the incident medium, so a wall a fraction of a millimetre away must
    // still count: skipping it would flip inside/outside.
    const hits = rayCircleIntersections(origin, dir, circle(center, r), PARITY_MIN_DISTANCE_M);
    let count = 0;

    for (const hit of hits) {
      if (!isHitOnArc(hit.point, p1, p2, p3)) {
        continue;
      }
      count++;
    }
    return count;
  }

  private countSegmentIntersections(origin: Point, dir: Point, a: GlassPathPoint, b: GlassPathPoint): number {
    const seg = segment(point(a.x, a.y), point(b.x, b.y));
    return raySegmentIntersection(origin, dir, seg, PARITY_MIN_DISTANCE_M) ? 1 : 0;
  }

  // ── Vertex editing (prisms only; no arc points) ────────────────────────────

  /**
   * Insert a new vertex on the edge from path[edgeIndex] to path[(edgeIndex+1)%n].
   * Only valid for plain polygons (no arc points).
   */
  public addVertexOnEdge(edgeIndex: number, p: Point): void {
    if (this.path.some((v) => v.arc)) {
      return;
    }
    const n = this.path.length;
    const i = ((edgeIndex % n) + n) % n;
    const insertAt = (i + 1) % n;
    this.path.splice(insertAt, 0, { x: p.x, y: p.y });
  }

  /**
   * Remove the vertex at the given index. Requires at least 4 vertices.
   * Only valid for plain polygons (no arc points).
   */
  public removeVertex(vertexIndex: number): boolean {
    if (vertexIndex < 0 || this.path.length <= 3 || this.path.some((v) => v.arc)) {
      return false;
    }
    this.path.splice(vertexIndex % this.path.length, 1);
    return true;
  }

  // ── Serialization ────────────────────────────────────────────────────────

  public serialize(): Record<string, unknown> {
    return { type: this.type, path: this.path, refIndex: this.refIndex };
  }
}
