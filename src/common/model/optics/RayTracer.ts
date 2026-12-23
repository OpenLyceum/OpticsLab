/**
 * RayTracer.ts
 *
 * The core ray tracing engine. Given a set of optical elements and a list
 * of initial rays, propagates each ray through the scene by repeatedly:
 *   1. Finding the nearest intersection with any element
 *   2. Computing the interaction (reflection, refraction, absorption)
 *   3. Continuing with the outgoing ray(s)
 *
 * Supports four view modes:
 *   - "rays"     : Trace rays, record segments
 *   - "extended" : Trace rays plus backward extensions to find virtual images
 *   - "images"   : Detect real/virtual image positions
 *   - "observer" : Show rays as seen from a specific observer position
 */

import {
  DEFAULT_MAX_RAY_DEPTH,
  DEFAULT_MIN_BRIGHTNESS,
  DEFAULT_RAY_DENSITY,
  FAR_DISTANCE,
  MAX_TOTAL_SEGMENTS,
  PIXELS_PER_METER,
  RAY_CONVERGENCE_THRESHOLD,
} from "../../../OpticsLabConstants.js";
import { ELEMENT_CATEGORY_LIGHT_SOURCE, VIEW_MODE_RAYS } from "../../../OpticsLabIdentifiers.js";
import { BaseGlass } from "../glass/BaseGlass.js";
import { add, distanceSquared, linesIntersection, type Point, rayCircleIntersections, scale } from "./Geometry.js";
import { COINCIDENT_SURFACE_TOLERANCE_M } from "./OpticsConstants.js";
import type {
  DetectedImage,
  IntersectionResult,
  Observer,
  OpticalElement,
  RayCallConfig,
  SimulationRay,
  SimulationResult,
  ViewMode,
} from "./OpticsTypes.js";
import { SpatialIndex } from "./SpatialIndex.js";

// ── Traced Ray Segment (for rendering) ───────────────────────────────────────

export interface TracedSegment {
  p1: Point;
  p2: Point;
  /** True for the forward escaped ray and its backward extension in recordEscapedRay(). Only terminal segments are used for image-position detection. */
  isTerminal?: boolean;
  brightnessS: number;
  brightnessP: number;
  wavelength?: number | undefined;
  /** Whether this is a backward extension (virtual ray). */
  isExtension: boolean;
  /** Whether this ray would be seen by the observer (mode = "observer"). */
  isObserved: boolean;
  /** ID of the emitting light source (used for continuous-ray rendering). */
  sourceId?: string | undefined;
  /** Index of this ray within its source's emission fan (used for continuous-ray rendering). */
  rayIndex?: number | undefined;
  /** Optical-path hash of the ray (see SimulationRay.pathKey); groups segments for image detection. */
  pathKey?: number | undefined;
  /** Additive blend in the view when true (continuous-spectrum rays). */
  spectrumAdditiveBlend?: boolean | undefined;
  /** True only for the first segment emitted directly from a light source (depth 0). */
  isFromSource?: boolean | undefined;
  /** True for observer-mode ray segments drawn from observer entry to apparent image. */
  isObserverRay?: boolean | undefined;
  /** Where this ray enters the observer circle (set on observed terminal segments). */
  observerEntryPoint?: Point | undefined;
}

// ── Full Trace Result ────────────────────────────────────────────────────────

export interface TraceResult extends SimulationResult {
  segments: TracedSegment[];
}

// ── Configuration ────────────────────────────────────────────────────────────

export interface RayTracerConfig {
  maxRayDepth: number;
  minBrightness: number;
  rayDensity: number;
  mode: ViewMode;
  observer?: Observer | undefined;
  jitter?: boolean;
  /** Whether Fresnel partial reflection is computed for glass surfaces. */
  partialReflectionEnabled?: boolean;
  /** Whether flat aperture-rim edges of SphericalLens elements absorb rays instead of refracting them. */
  lensRimBlockingEnabled?: boolean;
  /**
   * Hard cap on total ray segments produced per trace. BFS terminates early
   * when this limit is exceeded, preventing main-thread freezes in resonating
   * cavities at high ray density / depth. Defaults to MAX_TOTAL_SEGMENTS.
   */
  maxTotalSegments?: number;
}

/** FNV-1a offset basis and prime, used to hash ray optical paths. */
const PATH_KEY_SEED = 0x811c9dc5;
const PATH_KEY_PRIME = 0x01000193;

const DEFAULT_CONFIG: RayTracerConfig = {
  maxRayDepth: DEFAULT_MAX_RAY_DEPTH,
  minBrightness: DEFAULT_MIN_BRIGHTNESS,
  rayDensity: DEFAULT_RAY_DENSITY,
  mode: VIEW_MODE_RAYS,
  partialReflectionEnabled: true,
};

// ── Ray Tracer ───────────────────────────────────────────────────────────────

export class RayTracer {
  private readonly elements: OpticalElement[];
  private readonly config: RayTracerConfig;
  private readonly spatialIndex: SpatialIndex;
  /** Stable per-trace index of each element, folded into ray path keys. */
  private readonly elementIndices: Map<OpticalElement, number>;

  public constructor(elements: OpticalElement[], config: Partial<RayTracerConfig> = {}) {
    this.elements = elements;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.callConfig = {
      partialReflectionEnabled: this.config.partialReflectionEnabled ?? true,
      lensRimBlockingEnabled: this.config.lensRimBlockingEnabled ?? false,
    };
    this.spatialIndex = new SpatialIndex(elements);
    this.elementIndices = new Map(elements.map((element, index) => [element, index]));
  }

  /**
   * Run the full simulation: emit rays from all light sources and
   * propagate them through the scene.
   */
  public trace(): TraceResult {
    const allSegments: TracedSegment[] = [];
    const allImages: DetectedImage[] = [];
    let totalTruncation = 0;

    // Collect initial rays from all light sources
    const initialRays: SimulationRay[] = [];
    for (const element of this.elements) {
      const emitted = element.emitRays(this.config.rayDensity, this.config.mode, this.config.jitter);
      initialRays.push(...emitted);
    }

    // Process each ray through the scene.
    // Use a head-pointer index instead of Array.shift() to avoid the O(n)
    // element-copy cost of shift() on every dequeue — the previous approach
    // made the BFS loop O(n²) in the number of queued rays.
    const queue: Array<{ ray: SimulationRay; depth: number }> = initialRays.map((ray) => ({ ray, depth: 0 }));
    const segmentCap = this.config.maxTotalSegments ?? MAX_TOTAL_SEGMENTS;
    let head = 0;

    while (head < queue.length) {
      if (allSegments.length >= segmentCap) {
        // Truncate remaining queued rays to prevent main-thread freeze.
        for (let i = head; i < queue.length; i++) {
          const r = queue[i];
          if (r !== undefined) {
            totalTruncation += r.ray.brightnessS + r.ray.brightnessP;
          }
        }
        break;
      }
      const entry = queue[head++];
      if (entry === undefined) {
        continue;
      }
      totalTruncation += this.processRayEntry(entry.ray, entry.depth, queue, allSegments);
    }

    // Image detection in "images" mode
    if (this.config.mode === "images") {
      this.detectImages(allSegments, allImages);
    }

    // Observer mode: find apparent images and create observer ray segments
    if (this.config.mode === "observer" && this.config.observer) {
      this.processObserverImages(allSegments, allImages);
    }

    return {
      segments: allSegments,
      rays: initialRays,
      images: allImages,
      truncationError: totalTruncation,
    };
  }

  private readonly callConfig: RayCallConfig;

  private processRayEntry(
    ray: SimulationRay,
    depth: number,
    queue: Array<{ ray: SimulationRay; depth: number }>,
    allSegments: TracedSegment[],
  ): number {
    if (depth >= this.config.maxRayDepth) {
      return ray.brightnessS + ray.brightnessP;
    }

    const totalBrightness = ray.brightnessS + ray.brightnessP;
    // Cull dim rays. The negated `>=` form also catches a non-finite brightness
    // (a NaN produced by a degenerate element): `NaN < minBrightness` is false in
    // IEEE-754, so a bare `<` check would let an unphysical ray propagate uncapped
    // to maxRayDepth. Non-finite brightness contributes 0 to the truncation total
    // so it cannot poison the accumulator.
    if (!(totalBrightness >= this.config.minBrightness)) {
      return Number.isFinite(totalBrightness) ? totalBrightness : 0;
    }

    // Cull rays with a degenerate direction. `normalize()` returns the zero vector
    // for a zero input, so a degenerate element (e.g. a SegmentMirror with p1 === p2)
    // can feed a zero-length or non-finite direction into the tracer. Such a ray has
    // no meaningful propagation and would otherwise emit a zero-length or NaN segment.
    const dir = ray.direction;
    if (!(Number.isFinite(dir.x) && Number.isFinite(dir.y)) || (dir.x === 0 && dir.y === 0)) {
      return totalBrightness;
    }

    const intersection = this.findNearestIntersection(ray);

    if (!intersection) {
      this.recordEscapedRay(ray, allSegments, depth === 0);
      return 0;
    }

    allSegments.push({
      p1: ray.origin,
      p2: intersection.point,
      brightnessS: ray.brightnessS,
      brightnessP: ray.brightnessP,
      wavelength: ray.wavelength,
      isExtension: false,
      isObserved: false,
      sourceId: ray.sourceId,
      rayIndex: ray.rayIndex,
      pathKey: ray.pathKey,
      spectrumAdditiveBlend: ray.spectrumAdditiveBlend,
      isFromSource: depth === 0,
    });

    if (this.config.mode === "extended" || this.config.mode === "images") {
      this.processExtendedRay(ray, intersection, allSegments);
    }

    if (this.config.mode === "observer" && this.config.observer) {
      this.processObserverRay(ray, intersection, allSegments);
    }

    const result = intersection.element.onRayIncident(ray, intersection, this.callConfig);
    const elementIndices = [intersection, ...(intersection.coincidentGlassHits ?? [])].map((hit) =>
      this.indexOf(hit.element),
    );

    if (!result.isAbsorbed && result.outgoingRay) {
      this.inheritRayIdentity(result.outgoingRay, ray, elementIndices, 0);
      queue.push({ ray: result.outgoingRay, depth: depth + 1 });
    }

    if (result.newRays) {
      result.newRays.forEach((newRay, i) => {
        this.inheritRayIdentity(newRay, ray, elementIndices, i + 1);
        queue.push({ ray: newRay, depth: depth + 1 });
      });
    }

    return result.truncation ?? 0;
  }

  /**
   * Copy the parent's source identity onto a child ray and extend its optical-path key with the
   * elements just hit and the branch taken there (0 = primary outgoing ray, i + 1 = newRays[i]).
   * Without the branch, a Fresnel-reflected child would share its parent's group and land between
   * adjacent transmitted rays, breaking image detection.
   */
  private inheritRayIdentity(
    child: SimulationRay,
    parent: SimulationRay,
    elementIndices: readonly number[],
    branch: number,
  ): void {
    child.sourceId = parent.sourceId;
    child.rayIndex = parent.rayIndex;
    child.spectrumAdditiveBlend = parent.spectrumAdditiveBlend;
    // 32-bit FNV-1a style mixing; a collision would only merge two image-detection groups.
    let key = parent.pathKey ?? PATH_KEY_SEED;
    for (const elementIndex of elementIndices) {
      key = Math.imul(key ^ (elementIndex + 1), PATH_KEY_PRIME);
    }
    key = Math.imul(key ^ branch, PATH_KEY_PRIME);
    child.pathKey = key >>> 0;
  }

  private recordEscapedRay(ray: SimulationRay, allSegments: TracedSegment[], isFromSource = false): void {
    const farPoint = add(ray.origin, scale(ray.direction, FAR_DISTANCE));

    // Check observer intersection for escaped rays (infinite ray from origin)
    let observerEntry: Point | undefined;
    if (this.config.mode === "observer" && this.config.observer) {
      observerEntry = this.findObserverEntry(ray, null);
    }

    allSegments.push({
      p1: ray.origin,
      p2: farPoint,
      brightnessS: ray.brightnessS,
      brightnessP: ray.brightnessP,
      wavelength: ray.wavelength,
      isExtension: false,
      isObserved: !!observerEntry,
      isTerminal: true,
      sourceId: ray.sourceId,
      rayIndex: ray.rayIndex,
      pathKey: ray.pathKey,
      spectrumAdditiveBlend: ray.spectrumAdditiveBlend,
      isFromSource,
      observerEntryPoint: observerEntry,
    });

    if ((this.config.mode === "extended" || this.config.mode === "images") && !ray.gap && !ray.isNew) {
      const backPoint = add(ray.origin, scale(ray.direction, -FAR_DISTANCE));
      allSegments.push({
        p1: ray.origin,
        p2: backPoint,
        brightnessS: ray.brightnessS,
        brightnessP: ray.brightnessP,
        wavelength: ray.wavelength,
        isExtension: true,
        isObserved: false,
        isTerminal: true,
      });
    }
  }

  private findNearestIntersection(ray: SimulationRay): IntersectionResult | null {
    const hits: IntersectionResult[] = [];
    let nearestT = Infinity;

    const candidates = this.spatialIndex.query(ray.origin, ray.direction);
    for (const element of candidates) {
      if (element.category === ELEMENT_CATEGORY_LIGHT_SOURCE) {
        continue; // light sources don't interact with rays
      }
      const hit = element.checkRayIntersection(ray);
      if (hit) {
        hits.push(hit);
        nearestT = Math.min(nearestT, hit.t);
      }
    }

    // Rounding decides which of several touching surfaces is nearest, and it differs from ray to ray.
    // Ordering them by scene index keeps neighbouring rays on the same optical path.
    const touching = hits
      .filter((hit) => hit.t <= nearestT + COINCIDENT_SURFACE_TOLERANCE_M)
      .sort((a, b) => this.indexOf(a.element) - this.indexOf(b.element));

    // A mirror, blocker, detector, ideal lens or grating lying on a glass face acts on the ray before the
    // ray can leave the glass, so it takes precedence over the face.
    const surface = touching.find((hit) => !(hit.element instanceof BaseGlass));
    if (surface) {
      return surface;
    }
    const [first, ...rest] = touching;
    if (!first) {
      return null;
    }
    return rest.length > 0 ? { ...first, coincidentGlassHits: rest } : first;
  }

  private indexOf(element: OpticalElement): number {
    return this.elementIndices.get(element) ?? -1;
  }

  /**
   * Add backward-extended ray segments for virtual image detection.
   */
  private processExtendedRay(ray: SimulationRay, intersection: IntersectionResult, segments: TracedSegment[]): void {
    if (ray.gap || ray.isNew) {
      return;
    }
    // Backward extension: from origin going backwards (virtual image direction)
    const backPoint = add(ray.origin, scale(ray.direction, -FAR_DISTANCE));
    segments.push({
      p1: ray.origin,
      p2: backPoint,
      brightnessS: ray.brightnessS,
      brightnessP: ray.brightnessP,
      wavelength: ray.wavelength,
      isExtension: true,
      isObserved: false,
    });
    // Forward extension: from hit point continuing in incident direction
    const fwdPoint = add(intersection.point, scale(ray.direction, FAR_DISTANCE));
    segments.push({
      p1: intersection.point,
      p2: fwdPoint,
      brightnessS: ray.brightnessS,
      brightnessP: ray.brightnessP,
      wavelength: ray.wavelength,
      isExtension: true,
      isObserved: false,
    });
  }

  /**
   * Find where a ray enters the observer circle. Returns the entry point
   * or undefined if the ray doesn't pass through the observer.
   * @param ray - The simulation ray
   * @param intersection - The intersection with an element, or null for escaped rays
   */
  private findObserverEntry(ray: SimulationRay, intersection: IntersectionResult | null): Point | undefined {
    const observer = this.config.observer;
    if (!observer) {
      return undefined;
    }

    // Use proper line-circle intersection (matching the ../Baseline/OpticsLab/ray-optics approach)
    const hits = rayCircleIntersections(ray.origin, ray.direction, {
      center: observer.position,
      radius: observer.radius,
    });

    if (hits.length === 0) {
      return undefined;
    }

    // The first intersection (entry point) with the observer circle
    const entry = hits[0];
    if (!entry) {
      return undefined;
    }

    // For rays that hit an element, check that the observer entry is before
    // the element intersection along the ray.  Both entry.t and intersection.t
    // are parameterised on the same ray, so a direct t-comparison is correct
    // and does not require ray.direction to be a unit vector (unlike the
    // previous entry.t² > distanceSquared comparison which silently broke
    // whenever |direction| ≠ 1).
    if (intersection) {
      if (entry.t > intersection.t) {
        return undefined; // Observer is beyond the hit point
      }
    }

    return entry.point;
  }

  /**
   * Check if the observer can see this ray and mark the segment accordingly.
   */
  private processObserverRay(ray: SimulationRay, intersection: IntersectionResult, segments: TracedSegment[]): void {
    const entry = this.findObserverEntry(ray, intersection);
    if (!entry) {
      return;
    }

    // Mark the last segment (the one just added for this ray) as observed
    const lastSeg = segments[segments.length - 1];
    if (lastSeg) {
      lastSeg.isObserved = true;
      lastSeg.observerEntryPoint = entry;
    }
  }

  /**
   * Observer mode post-processing: for consecutive observed rays that followed the same optical
   * path, find where their line extensions intersect to locate the apparent image, and create
   * observer-ray segments from the observer entry point back towards it.
   * Adapted from the ../Baseline/OpticsLab/ray-optics Simulator.js observer logic.
   */
  private processObserverImages(allSegments: TracedSegment[], allImages: DetectedImage[]): void {
    const groups = groupByOpticalPath(
      allSegments,
      (seg) => seg.isObserved && !!seg.observerEntryPoint && !seg.isExtension && !seg.isObserverRay,
    );
    // Observer rays are appended after the walk so the input array is not mutated while grouped.
    const observerRays: TracedSegment[] = [];
    for (const segs of groups) {
      forEachAdjacentRayCrossing(segs, (seg, crossing, isConvergent) => {
        const entry = seg.observerEntryPoint;
        if (!entry) {
          return;
        }
        if (isConvergent) {
          // Looking straight at a source shows the object itself, not an image of it.
          if (!seg.isFromSource) {
            addImageIfDistinct(allImages, makeImage(seg, crossing));
          }
          observerRays.push(makeObserverRay(entry, crossing, seg, 1));
        } else {
          observerRays.push(makeObserverRay(entry, seg.p1, seg, 0.5));
        }
      });
    }
    allSegments.push(...observerRays);
  }

  /**
   * Images mode: detect real images, virtual images and virtual objects from the final outgoing
   * direction of each ray (its terminal segment), comparing adjacent rays that followed the same
   * optical path. Rays that left a source without touching anything are skipped: they all meet
   * at the source itself, which is the object, not an image.
   */
  private detectImages(segments: TracedSegment[], images: DetectedImage[]): void {
    const groups = groupByOpticalPath(segments, (seg) => !!seg.isTerminal && !seg.isExtension && !seg.isFromSource);
    for (const segs of groups) {
      forEachAdjacentRayCrossing(segs, (seg, crossing, isConvergent) => {
        if (isConvergent) {
          addImageIfDistinct(images, makeImage(seg, crossing));
        }
      });
    }
  }
}

// ── Image detection helpers ──────────────────────────────────────────────────

/** Convergence threshold in model metres (RAY_CONVERGENCE_THRESHOLD is in pixels). */
const CONVERGENCE_THRESHOLD_M = RAY_CONVERGENCE_THRESHOLD / PIXELS_PER_METER;
const CONVERGENCE_THRESHOLD_SQ = CONVERGENCE_THRESHOLD_M ** 2;

/**
 * Group the selected segments by source and optical path, each group sorted by emission order,
 * so that consecutive entries are neighbouring rays that met the same surfaces in the same way.
 */
function groupByOpticalPath(
  segments: readonly TracedSegment[],
  include: (seg: TracedSegment) => boolean,
): TracedSegment[][] {
  const groups = new Map<string, TracedSegment[]>();
  for (const seg of segments) {
    if (!include(seg)) {
      continue;
    }
    const key = `${seg.sourceId ?? "__unknown__"}|${seg.pathKey ?? 0}`;
    let group = groups.get(key);
    if (!group) {
      group = [];
      groups.set(key, group);
    }
    group.push(seg);
  }
  const result = [...groups.values()];
  for (const group of result) {
    group.sort((a, b) => (a.rayIndex ?? 0) - (b.rayIndex ?? 0));
  }
  return result;
}

/**
 * Walk adjacent ray pairs in a sorted group, as in the ../Baseline/OpticsLab/ray-optics reference.
 * For each pair the visitor gets the later segment and the crossing point of the two rays' lines.
 * `isConvergent` is true when this crossing lies within the convergence threshold of the previous
 * pair's crossing, meaning three consecutive rays pass near the same point. Parallel pairs reset
 * the chain and are not visited.
 */
function forEachAdjacentRayCrossing(
  segs: readonly TracedSegment[],
  visit: (seg: TracedSegment, crossing: Point, isConvergent: boolean) => void,
): void {
  let previousSeg: TracedSegment | null = null;
  let previousCrossing: Point | null = null;
  for (const seg of segs) {
    if (previousSeg !== null) {
      const crossing = linesIntersection(seg, previousSeg);
      if (crossing === null) {
        previousCrossing = null;
      } else {
        const isConvergent =
          previousCrossing !== null && distanceSquared(crossing, previousCrossing) < CONVERGENCE_THRESHOLD_SQ;
        visit(seg, crossing, isConvergent);
        previousCrossing = crossing;
      }
    }
    previousSeg = seg;
  }
}

/**
 * Classify a convergence point relative to the segment p1 → p2 that the light travels along,
 * using the ray-optics rule (rpd = projection of the point onto the segment direction):
 *   rpd < 0              → virtual image  (light appears to diverge from behind p1)
 *   0 ≤ rpd < |p2 − p1|² → real image     (light converges before reaching p2)
 *   otherwise            → virtual object (light is still converging when it reaches p2,
 *                                          where the next element or the observer intercepts it)
 * Terminal segments run FAR_DISTANCE beyond their origin, so in practice they give real or virtual.
 */
function makeImage(seg: TracedSegment, crossing: Point): DetectedImage {
  const segDx = seg.p2.x - seg.p1.x;
  const segDy = seg.p2.y - seg.p1.y;
  const rpd = (crossing.x - seg.p1.x) * segDx + (crossing.y - seg.p1.y) * segDy;
  const segLenSq = segDx * segDx + segDy * segDy;
  const imageType = rpd < 0 ? "virtual" : rpd < segLenSq ? "real" : "virtualObject";
  return { position: crossing, imageType, brightness: (seg.brightnessS + seg.brightnessP) * 0.5 };
}

/** Append an image unless one is already recorded within the convergence threshold. */
function addImageIfDistinct(images: DetectedImage[], image: DetectedImage): void {
  if (!images.some((other) => distanceSquared(other.position, image.position) < CONVERGENCE_THRESHOLD_SQ)) {
    images.push(image);
  }
}

/** An observer-ray segment from p1 to p2, carrying the source segment's colour and scaled brightness. */
function makeObserverRay(p1: Point, p2: Point, seg: TracedSegment, brightnessScale: number): TracedSegment {
  return {
    p1,
    p2,
    brightnessS: seg.brightnessS * brightnessScale,
    brightnessP: seg.brightnessP * brightnessScale,
    wavelength: seg.wavelength,
    isExtension: false,
    isObserved: true,
    isObserverRay: true,
  };
}
