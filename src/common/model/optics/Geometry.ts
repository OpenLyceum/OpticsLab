/**
 * Geometry.ts
 *
 * Core geometric primitives and utilities for 2D optics simulation.
 * Provides point/line/circle operations, intersections, and transformations
 * used throughout the ray tracing engine.
 */

import { LENGTH_DEGENERATE_M } from "../../../OpticsLabConstants.js";

// ── Primitive Types ──────────────────────────────────────────────────────────

export interface Point {
  x: number;
  y: number;
}

export interface Line {
  p1: Point;
  p2: Point;
}

export interface Circle {
  center: Point;
  radius: number;
}

export interface Segment {
  p1: Point;
  p2: Point;
}

// ── Factory Functions ────────────────────────────────────────────────────────

export function point(x: number, y: number): Point {
  return { x, y };
}

export function line(p1: Point, p2: Point): Line {
  return { p1, p2 };
}

export function segment(p1: Point, p2: Point): Segment {
  return { p1, p2 };
}

export function circle(center: Point, radius: number): Circle {
  return { center, radius };
}

// ── Vector Operations ────────────────────────────────────────────────────────

export function distance(p1: Point, p2: Point): number {
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

export function distanceSquared(p1: Point, p2: Point): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return dx * dx + dy * dy;
}

export function segmentMidpoint(seg: Segment): Point {
  return point((seg.p1.x + seg.p2.x) / 2, (seg.p1.y + seg.p2.y) / 2);
}

export function midpoint(p1: Point, p2: Point): Point {
  return point((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
}

/**
 * A point on the open segment from a ray origin to its surface hit.
 * After a refraction the next ray starts on the surface it just left, so an
 * inside/outside test at that origin is ambiguous. The midpoint lies in the
 * medium the ray is crossing.
 */
export function incidentMediumPoint(origin: Point, hit: Point): Point {
  return midpoint(origin, hit);
}

/** Projects point p onto the infinite line through lineP1 and lineP2. */
export function projectPointOntoLine(p: Point, lineP1: Point, lineP2: Point): Point {
  const dx = lineP2.x - lineP1.x;
  const dy = lineP2.y - lineP1.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-20) {
    return point(lineP1.x, lineP1.y);
  }
  const apx = p.x - lineP1.x;
  const apy = p.y - lineP1.y;
  const t = (apx * dx + apy * dy) / lenSq;
  return point(lineP1.x + t * dx, lineP1.y + t * dy);
}

export function dot(a: Point, b: Point): number {
  return a.x * b.x + a.y * b.y;
}

/**
 * Returns the unit vector in the direction of p.
 * Returns a zero vector when p is the zero vector — callers that produce ray
 * directions MUST guard against this case, since a zero direction causes
 * downstream division by zero in rayCircleIntersections and similar routines.
 */
export function normalize(p: Point): Point {
  const len = Math.hypot(p.x, p.y);
  if (len === 0) {
    return point(0, 0);
  }
  return point(p.x / len, p.y / len);
}

export function scale(p: Point, s: number): Point {
  return point(p.x * s, p.y * s);
}

export function add(a: Point, b: Point): Point {
  return point(a.x + b.x, a.y + b.y);
}

export function subtract(a: Point, b: Point): Point {
  return point(a.x - b.x, a.y - b.y);
}

// ── Normal Computation ───────────────────────────────────────────────────────

/** Returns the outward-pointing unit normal of a segment (left-hand normal of p1→p2). */
export function segmentNormal(seg: Segment): Point {
  const dx = seg.p2.x - seg.p1.x;
  const dy = seg.p2.y - seg.p1.y;
  return normalize(point(dy, -dx));
}

// ── Intersections ────────────────────────────────────────────────────────────

/** Smallest ray parameter accepted by default, so a ray does not hit the surface it starts on. */
const MIN_RAY_PARAMETER = 1e-6;

/** Intersect two infinite lines. Returns null if parallel. */
export function linesIntersection(l1: Line, l2: Line): Point | null {
  const a1 = l1.p2.x - l1.p1.x;
  const b1 = l1.p2.y - l1.p1.y;
  const a2 = l2.p2.x - l2.p1.x;
  const b2 = l2.p2.y - l2.p1.y;
  const denom = a1 * b2 - a2 * b1;
  if (Math.abs(denom) < 1e-12) {
    return null;
  }
  const c1 = l2.p1.x - l1.p1.x;
  const c2 = l2.p1.y - l1.p1.y;
  const t = (c1 * b2 - c2 * a2) / denom;
  return point(l1.p1.x + a1 * t, l1.p1.y + b1 * t);
}

/**
 * Intersection of a ray with an infinite line defined by two points (seg.p1, seg.p2).
 * Unlike raySegmentIntersection, the u parameter is unconstrained (no segment clipping).
 * Returns null if the ray is parallel to the line or the intersection is behind the ray.
 */
export function rayLineIntersection(rayOrigin: Point, rayDir: Point, seg: Segment): { t: number; point: Point } | null {
  const dx = seg.p2.x - seg.p1.x;
  const dy = seg.p2.y - seg.p1.y;
  const denom = rayDir.x * dy - rayDir.y * dx;
  if (Math.abs(denom) < 1e-12) {
    return null;
  }
  const ox = seg.p1.x - rayOrigin.x;
  const oy = seg.p1.y - rayOrigin.y;
  const t = (ox * dy - oy * dx) / denom;
  if (t > MIN_RAY_PARAMETER) {
    return { t, point: point(rayOrigin.x + rayDir.x * t, rayOrigin.y + rayDir.y * t) };
  }
  return null;
}

/**
 * Returns t parameter of the intersection along the ray direction. null if no valid intersection.
 * `minT` is the smallest accepted t; pass a smaller value when the origin is known to be off every surface.
 */
export function raySegmentIntersection(
  rayOrigin: Point,
  rayDir: Point,
  seg: Segment,
  minT = MIN_RAY_PARAMETER,
): { t: number; point: Point } | null {
  const dx = seg.p2.x - seg.p1.x;
  const dy = seg.p2.y - seg.p1.y;
  const denom = rayDir.x * dy - rayDir.y * dx;
  if (Math.abs(denom) < 1e-12) {
    return null;
  }
  const ox = seg.p1.x - rayOrigin.x;
  const oy = seg.p1.y - rayOrigin.y;
  const t = (ox * dy - oy * dx) / denom;
  const u = (ox * rayDir.y - oy * rayDir.x) / denom;
  if (t > minT && u >= 0 && u <= 1) {
    return { t, point: point(rayOrigin.x + rayDir.x * t, rayOrigin.y + rayDir.y * t) };
  }
  return null;
}

/** Intersection of ray with circle. Returns up to 2 intersection t-values above `minT`, sorted ascending. */
export function rayCircleIntersections(
  rayOrigin: Point,
  rayDir: Point,
  c: Circle,
  minT = MIN_RAY_PARAMETER,
): Array<{ t: number; point: Point }> {
  const ox = rayOrigin.x - c.center.x;
  const oy = rayOrigin.y - c.center.y;
  const a = rayDir.x * rayDir.x + rayDir.y * rayDir.y;
  if (a < 1e-20) {
    // Zero-length direction vector — no intersection possible (avoids 0/0 = NaN).
    return [];
  }
  const b = 2 * (ox * rayDir.x + oy * rayDir.y);
  const cc = ox * ox + oy * oy - c.radius * c.radius;
  const disc = b * b - 4 * a * cc;
  if (disc < 0) {
    return [];
  }
  const sqrtDisc = Math.sqrt(disc);
  const results: Array<{ t: number; point: Point }> = [];
  for (const sign of [-1, 1]) {
    const t = (-b + sign * sqrtDisc) / (2 * a);
    if (t > minT) {
      results.push({ t, point: point(rayOrigin.x + rayDir.x * t, rayOrigin.y + rayDir.y * t) });
    }
  }
  results.sort((r1, r2) => r1.t - r2.t);
  return results;
}

// ── Perpendicular Bisector ───────────────────────────────────────────────────

export function perpendicularBisector(seg: Segment): Line {
  const mid = segmentMidpoint(seg);
  const dx = seg.p2.x - seg.p1.x;
  const dy = seg.p2.y - seg.p1.y;
  return line(mid, point(mid.x - dy, mid.y + dx));
}

// ── Polygon centroid ─────────────────────────────────────────────────────────

/** Arithmetic centroid (mean of all vertices) of a polygon. Returns origin for empty arrays. */
export function polygonCentroid(path: { x: number; y: number }[]): Point {
  const n = path.length;
  if (n === 0) {
    return point(0, 0);
  }
  let sx = 0;
  let sy = 0;
  for (const p of path) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / n, y: sy / n };
}

/** Whether a point is inside a circle. */
export function pointInCircle(p: Point, c: Circle): boolean {
  return distanceSquared(p, c.center) < c.radius * c.radius;
}

// ── Circumcenter / Arc Sampling ──────────────────────────────────────────────

/**
 * Compute the circumcenter (and circumradius) of the triangle formed by
 * three points.  Returns null if the points are collinear (degenerate arc).
 */
export function circumcenter(p1: Point, p2: Point, p3: Point): { center: Point; radius: number } | null {
  const ax = p1.x;
  const ay = p1.y;
  const bx = p2.x;
  const by = p2.y;
  const cx = p3.x;
  const cy = p3.y;

  const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(D) < 1e-10) {
    return null; // collinear
  }

  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;

  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / D;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / D;

  const center = point(ux, uy);
  const radius = Math.sqrt((ax - ux) ** 2 + (ay - uy) ** 2);
  return { center, radius };
}

/**
 * Paraxial focal point of a circular-arc mirror with endpoints p1, p2 and
 * vertex p3: R/2 from the vertex toward the center of curvature.
 * Returns null for a flat (collinear) arc or a vertex at the center.
 */
export function arcFocalPoint(p1: Point, p2: Point, p3: Point): Point | null {
  const circumcircle = circumcenter(p1, p2, p3);
  if (!circumcircle) {
    return null;
  }
  const { center, radius } = circumcircle;
  const d = distance(p3, center);
  if (d <= 1e-10) {
    return null;
  }
  const k = radius / 2 / d;
  return point(p3.x + (center.x - p3.x) * k, p3.y + (center.y - p3.y) * k);
}

/**
 * Focal point of the parabola with chord p1–p2 and vertex p3. In chord-aligned
 * coordinates the curve is v = a·u², so the focus lies 1/(4a) from the vertex
 * along the axis. Returns null for a collapsed chord or a flat parabola.
 */
export function parabolaFocalPoint(p1: Point, p2: Point, p3: Point): Point | null {
  const chordLen = distance(p1, p2);
  const halfAperture = chordLen / 2;
  if (halfAperture <= 1e-10) {
    return null;
  }
  const normalX = -(p2.y - p1.y) / chordLen;
  const normalY = (p2.x - p1.x) / chordLen;
  const sagitta = (p3.x - (p1.x + p2.x) / 2) * normalX + (p3.y - (p1.y + p2.y) / 2) * normalY;
  const a = sagitta / (halfAperture * halfAperture);
  if (Math.abs(a) <= 1e-10) {
    return null;
  }
  // Signed: the focus lies on the opposite side of the vertex from the sagitta.
  const focalDist = 1 / (4 * a);
  return point(p3.x - normalX * focalDist, p3.y - normalY * focalDist);
}

/**
 * Samples n+1 points on the parabola with chord p1–p2 and vertex p3.
 * The vertex is projected onto the chord's perpendicular bisector.
 * Collapsed chords return their endpoints.
 */
export function sampleParabolaPoints(p1: Point, p2: Point, p3: Point, n: number): Point[] {
  if (n <= 0) {
    return [p1];
  }
  const chordMidX = (p1.x + p2.x) / 2;
  const chordMidY = (p1.y + p2.y) / 2;
  const chordLen = distance(p1, p2);
  if (chordLen < LENGTH_DEGENERATE_M) {
    return [p1, p2];
  }

  const tangentX = (p2.x - p1.x) / chordLen;
  const tangentY = (p2.y - p1.y) / chordLen;

  const sagitta = (p3.x - chordMidX) * -tangentY + (p3.y - chordMidY) * tangentX;

  const halfAperture = chordLen / 2;
  const a = halfAperture * halfAperture === 0 ? 0 : sagitta / (halfAperture * halfAperture);

  const points: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = -1 + (2 * i) / n; // t in [-1, 1]
    const u = t * halfAperture;
    const v = sagitta - a * u * u;
    const px = chordMidX + tangentX * u + -tangentY * v;
    const py = chordMidY + tangentY * u + tangentX * v;
    points.push(point(px, py));
  }
  return points;
}

/** Tests whether a circle point lies on the arc from p1 to p2 through p3. */
function isPointOnArc(p: Point, p1: Point, p2: Point, p3: Point, center: Point): boolean {
  const a1 = Math.atan2(p1.y - center.y, p1.x - center.x);
  const a2 = Math.atan2(p2.y - center.y, p2.x - center.x);
  const a3 = Math.atan2(p3.y - center.y, p3.x - center.x);
  const ap = Math.atan2(p.y - center.y, p.x - center.x);
  const ccw = (a2 < a3 && a3 < a1) || (a1 < a2 && a2 < a3) || (a3 < a1 && a1 < a2);
  const onArc = (a2 < ap && ap < a1) || (a1 < a2 && a2 < ap) || (ap < a1 && a1 < a2);
  return ccw === onArc;
}

/** Returns the unit normal flipped, if needed, so that it faces against the ray direction. */
export function normalFacingRay(normal: Point, rayDir: Point): Point {
  return dot(normal, rayDir) < 0 ? normal : point(-normal.x, -normal.y);
}

/** A ray–surface hit with the surface normal oriented to face the incoming ray. */
export interface SurfaceHit {
  point: Point;
  t: number;
  normal: Point;
}

/**
 * The parabola with chord p1–p2 and vertex p3, in a frame centred on the chord: u runs along the
 * chord and v = sagitta − a·u² along the normal. Returns null for a collapsed chord.
 */
function parabolaFrame(p1: Point, p2: Point, p3: Point) {
  const chordLen = distance(p1, p2);
  if (chordLen < LENGTH_DEGENERATE_M) {
    return null;
  }
  const mid = midpoint(p1, p2);
  const tangent = point((p2.x - p1.x) / chordLen, (p2.y - p1.y) / chordLen);
  const normal = point(-tangent.y, tangent.x);
  const halfAperture = chordLen / 2;
  const sagitta = dot(subtract(p3, mid), normal);
  return { mid, tangent, normal, halfAperture, sagitta, a: sagitta / (halfAperture * halfAperture) };
}

/**
 * Nearest exact intersection of a ray with the parabolic arc of chord p1–p2 and vertex p3.
 * Hits closer than `minLengthSq` (squared distance from the origin) are ignored to avoid
 * self-intersection, as are hits within `apertureHalfWidth` of the axis (a central hole).
 */
export function rayParabolaIntersection(
  rayOrigin: Point,
  rayDir: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  minLengthSq: number,
  apertureHalfWidth = 0,
): SurfaceHit | null {
  const frame = parabolaFrame(p1, p2, p3);
  if (!frame) {
    return null;
  }
  const { mid, tangent, normal, halfAperture, sagitta, a } = frame;
  const offset = subtract(rayOrigin, mid);
  const ou = dot(offset, tangent);
  const ov = dot(offset, normal);
  const du = dot(rayDir, tangent);
  const dv = dot(rayDir, normal);

  // Substituting the ray into v + a·u² − sagitta = 0 gives qa·t² + qb·t + qc = 0.
  const qa = a * du * du;
  const qb = 2 * a * ou * du + dv;
  const qc = a * ou * ou + ov - sagitta;
  const discriminant = qb * qb - 4 * qa * qc;
  if (discriminant < 0) {
    return null;
  }
  // This form of the roots keeps its precision as qa → 0 (a ray along the axis, or a flat mirror).
  const q = -0.5 * (qb + (qb < 0 ? -1 : 1) * Math.sqrt(discriminant));

  let best: { t: number; u: number } | null = null;
  for (const t of [q / qa, qc / q]) {
    if (!Number.isFinite(t) || t <= 0 || t * t * dot(rayDir, rayDir) < minLengthSq || (best && t >= best.t)) {
      continue;
    }
    const u = ou + du * t;
    if (Math.abs(u) <= halfAperture && Math.abs(u) >= apertureHalfWidth) {
      best = { t, u };
    }
  }
  if (!best) {
    return null;
  }
  // The gradient of v + a·u² − sagitta is (2au, 1) in the (tangent, normal) frame.
  const surfaceNormal = normalize(add(scale(tangent, 2 * a * best.u), normal));
  return {
    point: add(rayOrigin, scale(rayDir, best.t)),
    t: best.t,
    normal: normalFacingRay(surfaceNormal, rayDir),
  };
}

/**
 * AABB of the parabolic arc with chord p1–p2 and vertex p3. The arc is a quadratic Bézier curve whose
 * middle control point lies at twice the sagitta, so the box of the control points always contains it.
 */
export function parabolaBounds(p1: Point, p2: Point, p3: Point): Bounds {
  const frame = parabolaFrame(p1, p2, p3);
  return pointsBounds(frame ? [p1, p2, add(frame.mid, scale(frame.normal, 2 * frame.sagitta))] : [p1, p2]);
}

/**
 * Nearest intersection of a ray with the circular arc from p1 to p2 through p3, given the
 * arc's circumscribed circle. Hits closer than `minLengthSq` are ignored (see above).
 */
export function rayArcIntersection(
  rayOrigin: Point,
  rayDir: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  arcCircle: Circle,
  minLengthSq: number,
): SurfaceHit | null {
  let best: { t: number; point: Point } | null = null;
  for (const hit of rayCircleIntersections(rayOrigin, rayDir, arcCircle)) {
    if (distanceSquared(hit.point, rayOrigin) < minLengthSq) {
      continue;
    }
    if (!isPointOnArc(hit.point, p1, p2, p3, arcCircle.center)) {
      continue;
    }
    if (!best || hit.t < best.t) {
      best = hit;
    }
  }
  if (!best) {
    return null;
  }
  const normal = normalize(subtract(best.point, arcCircle.center));
  return { point: best.point, t: best.t, normal: normalFacingRay(normal, rayDir) };
}

/**
 * Returns a new arc control point for a finite radius, preserving its side of the chord.
 * Invalid radii or collapsed chords leave the existing point unchanged.
 */
export function arcControlPointForRadius(p1: Point, p2: Point, p3: Point, radius: number): Point {
  const chordLength = distance(p1, p2);
  const halfChord = chordLength / 2;
  if (!Number.isFinite(radius) || radius < halfChord || chordLength < LENGTH_DEGENERATE_M) {
    return p3;
  }
  const mid = midpoint(p1, p2);
  const dx = p3.x - mid.x;
  const dy = p3.y - mid.y;
  const magnitude = Math.hypot(dx, dy);
  const perpX = magnitude < LENGTH_DEGENERATE_M ? -(p2.y - p1.y) / chordLength : dx / magnitude;
  const perpY = magnitude < LENGTH_DEGENERATE_M ? (p2.x - p1.x) / chordLength : dy / magnitude;

  // Rationalize R - sqrt(R² - h²) to retain shallow curvature without subtracting nearly equal numbers.
  // Use h/R to avoid overflowing when squaring large finite radii.
  const ratio = halfChord / radius;
  const sagitta = halfChord * (ratio / (1 + Math.sqrt(1 - ratio * ratio)));
  return point(mid.x + sagitta * perpX, mid.y + sagitta * perpY);
}

/**
 * Sample n+1 model-space points along the circular arc from p1 to p2
 * passing through p3.  Falls back to a straight line when the three points
 * are collinear.
 */
export function sampleArcPoints(p1: Point, p2: Point, p3: Point, n: number): Point[] {
  if (n <= 0) {
    return [p1];
  }
  const circumcircle = circumcenter(p1, p2, p3);
  if (!circumcircle) {
    // Collinear: return a straight-line interpolation
    const collinearSamplePoints: Point[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      collinearSamplePoints.push(point(p1.x + (p2.x - p1.x) * t, p1.y + (p2.y - p1.y) * t));
    }
    return collinearSamplePoints;
  }

  const { center, radius } = circumcircle;
  const norm = (a: number): number => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

  const a1 = norm(Math.atan2(p1.y - center.y, p1.x - center.x));
  const a2 = norm(Math.atan2(p2.y - center.y, p2.x - center.x));
  const a3 = norm(Math.atan2(p3.y - center.y, p3.x - center.x));

  // CCW sweep from a1 to a2; check if a3 is within this sweep
  const ccwSweep12 = norm(a2 - a1);
  const ccwDist13 = norm(a3 - a1);

  // Go CCW if a3 lies within the CCW arc from a1 to a2; otherwise go CW
  const sweepAngle = ccwDist13 < ccwSweep12 ? ccwSweep12 : -(2 * Math.PI - ccwSweep12);

  const arcSamplePoints: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const angle = a1 + sweepAngle * (i / n);
    arcSamplePoints.push(point(center.x + radius * Math.cos(angle), center.y + radius * Math.sin(angle)));
  }
  return arcSamplePoints;
}

// ── Axis-Aligned Bounding Box ────────────────────────────────────────────────

/** Axis-aligned bounding box (AABB) in model coordinates. */
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Compute the AABB enclosing an array of points. Returns a degenerate zero-area box for empty arrays. */
export function pointsBounds(points: readonly Point[]): Bounds {
  if (points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) {
      minX = p.x;
    }
    if (p.y < minY) {
      minY = p.y;
    }
    if (p.x > maxX) {
      maxX = p.x;
    }
    if (p.y > maxY) {
      maxY = p.y;
    }
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Compute the AABB of a circular arc from p1 to p2 passing through p3.
 * Unlike pointsBounds([p1, p2, p3]), this includes the axis-extreme points
 * of the circle that lie on the arc, so the box fully encloses the bulge
 * (essential for spatial-index culling — an underestimated box lets rays
 * pass through the element without being tested).
 * Falls back to the bounding box of the three points when they are collinear.
 */
export function arcBounds(p1: Point, p2: Point, p3: Point): Bounds {
  const bounds = pointsBounds([p1, p2, p3]);
  const cc = circumcenter(p1, p2, p3);
  if (!cc) {
    return bounds;
  }
  const { center, radius } = cc;

  // A point q on the circle lies on the p1→p3→p2 arc iff q is on the same
  // side of the chord p1–p2 as p3 (same test as Glass.isHitOnArc).
  const chordDx = p2.x - p1.x;
  const chordDy = p2.y - p1.y;
  const sideP3 = chordDx * (p3.y - p1.y) - chordDy * (p3.x - p1.x);

  const extremes: Point[] = [
    point(center.x + radius, center.y),
    point(center.x - radius, center.y),
    point(center.x, center.y + radius),
    point(center.x, center.y - radius),
  ];
  let { minX, minY, maxX, maxY } = bounds;
  for (const q of extremes) {
    const sideQ = chordDx * (q.y - p1.y) - chordDy * (q.x - p1.x);
    // Boundary cases (sideQ ≈ 0) are included — a slight overestimate is harmless.
    if (Math.sign(sideQ) === Math.sign(sideP3) || sideQ === 0) {
      minX = Math.min(minX, q.x);
      minY = Math.min(minY, q.y);
      maxX = Math.max(maxX, q.x);
      maxY = Math.max(maxY, q.y);
    }
  }
  return { minX, minY, maxX, maxY };
}
