/**
 * review-regressions.test.ts
 *
 * Regression tests for bugs found in a full code review of the simulation:
 *
 *   1. IdealLens deflected back-side rays with the wrong sign — a converging
 *      lens acted as a diverging lens for rays traveling against its normal.
 *   2. Five element types (AperturedParabolicMirror, BiconvexLens,
 *      BiconcaveLens, PlanoConvexLens, PlanoConcaveLens) serialized with type
 *      keys that deserializeElement did not recognize, silently dropping them
 *      from saved scenes and breaking duplicate + PhET-iO state restore.
 *      Additionally, plano lenses serialize a flat surface as r = Infinity,
 *      which JSON.stringify turns into null — previously a hard parse error.
 *   3. Arc-based elements (ArcMirror, curved DetectorElement, Glass arc edges)
 *      reported bounding boxes of just their control points, but an arc bulges
 *      beyond them (dramatically for arcs > 180°). The spatial index culls by
 *      bounds, so rays could pass straight through the element.
 *   4. Beam-type sources emitted rays without sourceId/rayIndex, so image
 *      detection pooled rays from different sources into one shared group,
 *      producing spurious cross-source image markers.
 */

import { Tandem } from "scenerystack/tandem";
import { describe, expect, it } from "vitest";
import { LineBlocker } from "../src/common/model/blockers/LineBlocker.js";
import { FiberOpticElement } from "../src/common/model/fiber/FiberOpticElement.js";
import { BiconcaveLens } from "../src/common/model/glass/BiconcaveLens.js";
import { BiconvexLens } from "../src/common/model/glass/BiconvexLens.js";
import { EquilateralPrism } from "../src/common/model/glass/EquilateralPrism.js";
import type { Glass } from "../src/common/model/glass/Glass.js";
import { IdealLens } from "../src/common/model/glass/IdealLens.js";
import { PlanoConcaveLens } from "../src/common/model/glass/PlanoConcaveLens.js";
import { PlanoConvexLens } from "../src/common/model/glass/PlanoConvexLens.js";
import { PorroPrism } from "../src/common/model/glass/PorroPrism.js";
import { RightAnglePrism } from "../src/common/model/glass/RightAnglePrism.js";
import { SphericalLens } from "../src/common/model/glass/SphericalLens.js";
import { ArcLightSource } from "../src/common/model/light-sources/ArcLightSource.js";
import { BeamSource } from "../src/common/model/light-sources/BeamSource.js";
import { DivergentBeam } from "../src/common/model/light-sources/DivergentBeam.js";
import { PointSourceElement } from "../src/common/model/light-sources/PointSourceElement.js";
import { SingleRaySource } from "../src/common/model/light-sources/SingleRaySource.js";
import { AperturedParabolicMirror } from "../src/common/model/mirrors/AperturedParabolicMirror.js";
import { ArcMirror } from "../src/common/model/mirrors/ArcMirror.js";
import { CommandHistory } from "../src/common/model/optics/CommandHistory.js";
import { deserializeElement } from "../src/common/model/optics/elementSerialization.js";
import { arcBounds, point } from "../src/common/model/optics/Geometry.js";
import { OpticalElementPhetioObject } from "../src/common/model/optics/OpticalElementPhetioObject.js";
import { OpticsScene } from "../src/common/model/optics/OpticsScene.js";
import type { OpticalElement, SimulationRay } from "../src/common/model/optics/OpticsTypes.js";
import { RayTracer } from "../src/common/model/optics/RayTracer.js";
import { sceneHistoryRegistry } from "../src/common/view/SceneHistoryRegistry.js";
import { trackRegistry } from "../src/common/view/TrackRegistry.js";

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeRay(origin: { x: number; y: number }, direction: { x: number; y: number }): SimulationRay {
  return {
    origin: point(origin.x, origin.y),
    direction: point(direction.x, direction.y),
    brightnessS: 0.5,
    brightnessP: 0.5,
    gap: false,
    isNew: false,
  };
}

/** JSON round-trip exactly as OpticsScene.toJSON / fromJSON does per element. */
function roundTrip(el: { serialize(): Record<string, unknown>; id: string }): ReturnType<typeof deserializeElement> {
  const state = JSON.parse(JSON.stringify({ ...el.serialize(), id: el.id })) as Record<string, unknown>;
  return deserializeElement(state);
}

describe("OpticsScene JSON import", () => {
  it("loads valid elements, preserves their IDs, and skips malformed neighbors", () => {
    const scene = new OpticsScene(Tandem.OPT_OUT);
    const beam = new BeamSource(point(0, 0), point(0, 1));
    scene.addElement(beam, false);

    const roundTripped = OpticsScene.fromJSON(scene.toJSON());
    expect(roundTripped?.toJSON()).toBe(scene.toJSON());

    const mixed = OpticsScene.fromJSON(
      JSON.stringify({
        settings: { showGrid: true, snapToGrid: "false" },
        elements: [
          { type: "Glass", path: [null, { x: 1, y: 0 }, { x: 0, y: 1 }], refIndex: 1.5 },
          { ...beam.serialize(), id: beam.id },
          { ...beam.serialize(), brightness: "invalid" },
        ],
      }),
    );
    expect(mixed?.getAllElements().map((element) => element.id)).toEqual([beam.id]);
    expect(mixed?.showGridProperty.value).toBe(true);
    expect(OpticsScene.fromJSON("[]")).toBeNull();
  });
});

// ── 1. IdealLens back-side deflection ───────────────────────────────────────

describe("IdealLens deflection sign", () => {
  // Lens on the y-axis from (0,-1) to (0,1); segmentNormal is (+1, 0), f = 1.
  const lens = (): IdealLens => new IdealLens(point(0, -1), point(0, 1), 1);

  it("converges a front-side parallel ray to the focal point", () => {
    const l = lens();
    const ray = makeRay({ x: -2, y: 0.5 }, { x: 1, y: 0 });
    const hit = l.checkRayIntersection(ray);
    expect(hit).not.toBeNull();
    if (!hit) {
      return;
    }
    const result = l.onRayIncident(ray, hit);
    expect(result.isAbsorbed).toBe(false);
    const dir = result.outgoingRay?.direction;
    expect(dir).toBeDefined();
    if (!dir) {
      return;
    }
    // Outgoing ray from (0, 0.5) must pass through the focus (1, 0):
    // direction ∝ (1, -0.5).
    expect(dir.x).toBeGreaterThan(0);
    expect(dir.y / dir.x).toBeCloseTo(-0.5, 10);
  });

  it("converges a back-side parallel ray to the focal point on the exit side", () => {
    const l = lens();
    const ray = makeRay({ x: 2, y: 0.5 }, { x: -1, y: 0 });
    const hit = l.checkRayIntersection(ray);
    expect(hit).not.toBeNull();
    if (!hit) {
      return;
    }
    const result = l.onRayIncident(ray, hit);
    expect(result.isAbsorbed).toBe(false);
    const dir = result.outgoingRay?.direction;
    expect(dir).toBeDefined();
    if (!dir) {
      return;
    }
    // Outgoing ray from (0, 0.5) must pass through the focus (-1, 0):
    // direction ∝ (-1, -0.5). Before the fix the deflection sign was
    // inverted, sending the ray away from the axis (diverging behaviour).
    expect(dir.x).toBeLessThan(0);
    expect(dir.y / dir.x).toBeCloseTo(0.5, 10);
  });
});

// ── 2. Missing element deserialization ──────────────────────────────────────

describe("serialization round-trip of previously missing element types", () => {
  it("restores an AperturedParabolicMirror", () => {
    const src = new AperturedParabolicMirror(point(-2, 0), point(2, 0), point(0, 1), 0.5);
    const restored = roundTrip(src);
    expect(restored).toBeInstanceOf(AperturedParabolicMirror);
    const m = restored as AperturedParabolicMirror;
    expect(m.id).toBe(src.id);
    expect(m.p3).toEqual(src.p3);
    expect(m.apertureHalfWidth).toBe(0.5);
  });

  it("restores a BiconvexLens with its geometry", () => {
    const src = new BiconvexLens(point(0, -1), point(0, 1), 3, 1.6);
    const restored = roundTrip(src);
    expect(restored).toBeInstanceOf(BiconvexLens);
    const l = restored as BiconvexLens;
    expect(l.refIndex).toBe(1.6);
    const { d, r1, r2 } = l.getDR1R2();
    const orig = src.getDR1R2();
    expect(d).toBeCloseTo(orig.d, 6);
    expect(r1).toBeCloseTo(orig.r1, 6);
    expect(r2).toBeCloseTo(orig.r2, 6);
  });

  it("restores a BiconcaveLens", () => {
    const src = new BiconcaveLens(point(0, -1), point(0, 1), 3, 1.5);
    const restored = roundTrip(src);
    expect(restored).toBeInstanceOf(BiconcaveLens);
    const { r1, r2 } = (restored as BiconcaveLens).getDR1R2();
    expect(r1).toBeLessThan(0);
    expect(r2).toBeGreaterThan(0);
  });

  it("restores a PlanoConvexLens whose flat surface serialized as null", () => {
    const src = new PlanoConvexLens(point(0, -1), point(0, 1), 3, 1.5);
    // Flat surface: r1 is Infinity in the model, null after JSON.stringify.
    const json = JSON.parse(JSON.stringify({ ...src.serialize(), id: src.id })) as Record<string, unknown>;
    expect(json["r1"]).toBeNull();
    const restored = deserializeElement(json);
    expect(restored).toBeInstanceOf(PlanoConvexLens);
    const { r1, r2 } = (restored as PlanoConvexLens).getDR1R2();
    expect(Number.isFinite(r1)).toBe(false);
    expect(r2).toBeLessThan(0);
  });

  it("restores a PlanoConcaveLens", () => {
    const src = new PlanoConcaveLens(point(0, -1), point(0, 1), 3, 1.5);
    const restored = roundTrip(src);
    expect(restored).toBeInstanceOf(PlanoConcaveLens);
    const { r1, r2 } = (restored as PlanoConcaveLens).getDR1R2();
    expect(Number.isFinite(r1)).toBe(false);
    expect(r2).toBeGreaterThan(0);
  });

  it("restores a generic SphericalLens with one flat surface (r → null in JSON)", () => {
    const src = new SphericalLens(point(0, -1), point(0, 1), Infinity, -3, 1.5);
    const restored = roundTrip(src);
    expect(restored).toBeInstanceOf(SphericalLens);
  });

  it("duplicateElement works for the previously missing types", () => {
    const scene = new OpticsScene(Tandem.OPT_OUT);
    const lens = new BiconvexLens(point(0, -1), point(0, 1), 3, 1.5);
    const mirror = new AperturedParabolicMirror(point(-2, 0), point(2, 0), point(0, 1), 0.5);
    scene.addElement(lens, false);
    scene.addElement(mirror, false);

    expect(scene.duplicateElement(lens.id, point(1, 0))).toBeInstanceOf(BiconvexLens);
    expect(scene.duplicateElement(mirror.id, point(1, 0))).toBeInstanceOf(AperturedParabolicMirror);
  });
});

// ── 3. Arc bounding boxes ───────────────────────────────────────────────────

describe("arc-aware bounding boxes", () => {
  it("arcBounds includes circle extremes on a major arc", () => {
    // Major arc of the unit circle: endpoints near the top, passing through
    // the bottom (0,-1) — spans ~340°.
    const a = (Math.PI * 80) / 180;
    const p1 = point(Math.cos(a), Math.sin(a));
    const p2 = point(-Math.cos(a), Math.sin(a));
    const p3 = point(0, -1);
    const b = arcBounds(p1, p2, p3);
    expect(b.minX).toBeCloseTo(-1, 6);
    expect(b.maxX).toBeCloseTo(1, 6);
    expect(b.minY).toBeCloseTo(-1, 6);
    expect(b.maxY).toBeCloseTo(Math.sin(a), 6);
  });

  it("arcBounds of a minor arc does not include the far side of the circle", () => {
    // Minor arc across the top of the unit circle.
    const a = (Math.PI * 30) / 180;
    const p1 = point(-Math.cos(a), Math.sin(a));
    const p2 = point(Math.cos(a), Math.sin(a));
    const p3 = point(0, 1);
    const b = arcBounds(p1, p2, p3);
    expect(b.maxY).toBeCloseTo(1, 6);
    expect(b.minY).toBeCloseTo(Math.sin(a), 6);
  });

  it("rays hit the bulge of a wide ArcMirror in a spatially indexed scene", () => {
    // Major-arc mirror around the origin (radius-10 circle, gap at the top).
    // The bulge at (-10, 0) sits many spatial-index cells away from the
    // bounding box of the three control points, so an underestimated box
    // makes the tracer miss the mirror entirely.
    const r = 10;
    const a = (Math.PI * 80) / 180;
    const mirror = new ArcMirror(
      point(r * Math.cos(a), r * Math.sin(a)),
      point(-r * Math.cos(a), r * Math.sin(a)),
      point(0, -r),
    );

    // A ray traveling straight down the x = -9 column. Its cell path never
    // overlaps the narrow control-point box (|x| ≤ r·cos80° ≈ 1.7), so with
    // underestimated bounds the mirror is never even tested for intersection.
    const source = new SingleRaySource(point(-9, 13), point(-9, 12), 1, 550);

    // Distant finite elements so the spatial index uses grid traversal
    // instead of the ≤4-element return-everything fast path.
    const blockers = [0, 1, 2, 3].map((i) => new LineBlocker(point(50, 10 * i), point(51, 10 * i)));

    const tracer = new RayTracer([source, mirror, ...blockers]);
    const result = tracer.trace();

    // The ray must terminate on the mirror at (-9, +sqrt(r² - 81)) rather
    // than escaping through it.
    const hitY = Math.sqrt(r * r - 81);
    const hitSegment = result.segments.find(
      (s) => !s.isExtension && Math.abs(s.p2.x + 9) < 1e-6 && Math.abs(s.p2.y - hitY) < 1e-6,
    );
    expect(hitSegment).toBeDefined();
  });
});

// ── 4. Beam sources tag rays with sourceId/rayIndex ─────────────────────────

describe("beam-type sources tag emitted rays for per-source grouping", () => {
  it("BeamSource rays carry sourceId and sequential rayIndex", () => {
    const src = new BeamSource(point(0, -1), point(0, 1), 0.5, 550);
    const rays = src.emitRays(10, "images");
    expect(rays.length).toBeGreaterThan(1);
    for (const [i, ray] of rays.entries()) {
      expect(ray.sourceId).toBe(src.id);
      expect(ray.rayIndex).toBe(i);
    }
  });

  it("DivergentBeam rays carry sourceId and sequential rayIndex", () => {
    const src = new DivergentBeam(point(0, -1), point(0, 1), 0.5, 550, 20);
    const rays = src.emitRays(10, "images");
    expect(rays.length).toBeGreaterThan(1);
    for (const [i, ray] of rays.entries()) {
      expect(ray.sourceId).toBe(src.id);
      expect(ray.rayIndex).toBe(i);
    }
  });

  it("SingleRaySource ray carries sourceId", () => {
    const src = new SingleRaySource(point(0, 0), point(1, 0), 1, 550);
    const rays = src.emitRays(10, "images");
    expect(rays).toHaveLength(1);
    expect(rays[0]?.sourceId).toBe(src.id);
  });
});

// ── 5. Tracer culls unphysical rays at the boundary ─────────────────────────
//
// The brightness cutoff at the top of processRayEntry uses `!(b >= min)` rather
// than `b < min` so that a non-finite (NaN) brightness — which a degenerate
// element could produce — is culled too; `NaN < min` is false in IEEE-754, so a
// bare `<` would let a NaN ray propagate uncapped to maxRayDepth. A ray with a
// zero-length or non-finite direction (normalize() returns the zero vector for a
// zero input) is likewise dropped before it can emit a zero-length or NaN segment.

/**
 * Minimal light source that emits exactly the rays it is handed. Used to inject a
 * single crafted ray into the tracer without going through a real source's fan.
 */
class StubSource implements OpticalElement {
  public readonly id = "stub-source";
  public readonly type = "stubSource";
  public readonly category = "lightSource" as const;
  private readonly rays: SimulationRay[];
  public constructor(rays: SimulationRay[]) {
    this.rays = rays;
  }
  public emitRays(): SimulationRay[] {
    return this.rays.map((r) => ({ ...r }));
  }
  public checkRayIntersection(): null {
    return null;
  }
  public onRayIncident(): { isAbsorbed: boolean } {
    return { isAbsorbed: true };
  }
  public serialize(): Record<string, unknown> {
    return { type: this.type, id: this.id };
  }
  public getBounds(): { minX: number; minY: number; maxX: number; maxY: number } {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  public dispose(): void {
    // no-op
  }
}

describe("tracer culls unphysical rays at the boundary", () => {
  it("drops a ray with non-finite (NaN) brightness instead of propagating it", () => {
    const nanRay = makeRay({ x: 0, y: 0 }, { x: 1, y: 0 });
    nanRay.brightnessS = Number.NaN;
    const result = new RayTracer([new StubSource([nanRay])]).trace();
    // Culled before any segment is emitted; the truncation total stays finite.
    expect(result.segments).toHaveLength(0);
    expect(Number.isFinite(result.truncationError)).toBe(true);
  });

  it("drops a ray whose direction is the zero vector", () => {
    const degenerateRay = makeRay({ x: 0, y: 0 }, { x: 0, y: 0 });
    const result = new RayTracer([new StubSource([degenerateRay])]).trace();
    expect(result.segments).toHaveLength(0);
  });

  it("still traces a normal ray from the same stub source", () => {
    const goodRay = makeRay({ x: 0, y: 0 }, { x: 1, y: 0 });
    const result = new RayTracer([new StubSource([goodRay])]).trace();
    // A normal ray with nothing to hit escapes and records exactly one segment,
    // with finite endpoints.
    expect(result.segments).toHaveLength(1);
    const seg = result.segments[0];
    expect(seg).toBeDefined();
    if (!seg) {
      return;
    }
    expect(Number.isFinite(seg.p2.x) && Number.isFinite(seg.p2.y)).toBe(true);
  });
});

describe("multi-screen interaction registries", () => {
  it("does not let an inactive screen clear the active screen history", () => {
    const inactiveHistory = new CommandHistory();
    const activeHistory = new CommandHistory();
    sceneHistoryRegistry.setHistory(inactiveHistory);
    sceneHistoryRegistry.setHistory(activeHistory);

    sceneHistoryRegistry.clearHistory(inactiveHistory);
    expect(sceneHistoryRegistry.history).toBe(activeHistory);

    sceneHistoryRegistry.clearHistory(activeHistory);
    expect(sceneHistoryRegistry.history).toBeNull();
  });

  it("returns tracks only from the active screen scope", () => {
    trackRegistry.register(
      "track-a",
      "scope-a",
      () => point(0, 0),
      () => point(1, 0),
    );
    trackRegistry.register(
      "track-b",
      "scope-b",
      () => point(0, 2),
      () => point(1, 2),
    );
    try {
      trackRegistry.setActiveScope("scope-a");
      expect(trackRegistry.getAllTracks().map((track) => track.id)).toEqual(["track-a"]);

      trackRegistry.setActiveScope("scope-b");
      expect(trackRegistry.getAllTracks().map((track) => track.id)).toEqual(["track-b"]);
    } finally {
      trackRegistry.unregister("track-a");
      trackRegistry.unregister("track-b");
      trackRegistry.clearActiveScope("scope-b");
    }
  });
});

describe("deserialized element identity", () => {
  it("advances generated IDs beyond a restored sparse ID", () => {
    const restored = deserializeElement({
      type: "PointSource",
      x: 0,
      y: 0,
      brightness: 1,
      wavelength: 550,
      id: "element-9000000",
    });
    const next = new PointSourceElement(point(1, 1), 1, 550);

    expect(restored?.id).toBe("element-9000000");
    expect(Number(next.id.replace("element-", ""))).toBeGreaterThan(9_000_000);
  });

  it("rejects duplicate IDs instead of corrupting the scene lookup map", () => {
    const scene = new OpticsScene(Tandem.OPT_OUT);
    const first = new PointSourceElement(point(0, 0), 1, 550);
    const second = new PointSourceElement(point(1, 1), 1, 550);
    second.reassignIdForDeserialization(first.id);
    scene.addElement(first, false);

    expect(() => scene.addElement(second, false)).toThrow(/duplicate optical element id/);
    expect(scene.getElement(first.id)).toBe(first);
  });
});

describe("PhET-iO element replacement synchronization", () => {
  it("updates scene lookup, invalidates tracing, and emits the replacement", () => {
    const scene = new OpticsScene(Tandem.OPT_OUT);
    const original = new PointSourceElement(point(0, 0), 1, 550);
    scene.addElement(original, false);
    const wrapper = scene.opticalElementsGroup.getArray()[0];
    expect(wrapper).toBeDefined();
    if (!wrapper) {
      return;
    }

    const cachedResult = scene.simulate();
    let emittedReplacement: OpticalElement | null = null;
    scene.elementReplacedEmitter.addListener((_previous, replacement) => {
      emittedReplacement = replacement;
    });

    OpticalElementPhetioObject.opticalElementInstanceIO.applyState(wrapper, {
      type: "PointSource",
      x: 3,
      y: 4,
      brightness: 0.75,
      wavelength: 600,
      id: original.id,
    });

    expect(wrapper.opticalElement).not.toBe(original);
    expect(scene.getElement(original.id)).toBe(wrapper.opticalElement);
    expect(emittedReplacement).toBe(wrapper.opticalElement);
    const updatedResult = scene.simulate();
    expect(updatedResult).not.toBe(cachedResult);
    expect(updatedResult.rays[0]?.origin).toEqual(point(3, 4));
  });
});

// ── Fixed-shape prisms keep their rotation ──────────────────────────────────

describe("fixed-shape prisms", () => {
  const cases = [
    [
      "equilateral",
      () => new EquilateralPrism(point(1, 2), 0.5),
      (p: Glass, v: number) => (p as EquilateralPrism).setSize(v),
    ],
    [
      "right-angle",
      () => new RightAnglePrism(point(1, 2), 0.5),
      (p: Glass, v: number) => (p as RightAnglePrism).setLegLength(v),
    ],
    ["Porro", () => new PorroPrism(point(1, 2), 0.5), (p: Glass, v: number) => (p as PorroPrism).setLegLength(v)],
  ] as const;

  it.each(cases)("%s: resizing scales the shape about its centroid without turning it", (_name, create, resize) => {
    const prism = create();
    prism.setRotation(0.5);
    const before = prism.path.map(({ x, y }) => ({ x, y }));
    resize(prism, 0.55);
    prism.path.forEach((vertex, i) => {
      expect(vertex.x).toBeCloseTo(1 + ((before[i]?.x ?? 0) - 1) * 1.1, 10);
      expect(vertex.y).toBeCloseTo(2 + ((before[i]?.y ?? 0) - 2) * 1.1, 10);
    });
  });

  it.each(cases)("%s: size and rotation survive serialization", (_name, create, resize) => {
    const prism = create();
    prism.setRotation(-2);
    resize(prism, 0.8);
    const restored = deserializeElement(prism.serialize()) as Glass;
    restored.path.forEach((vertex, i) => {
      expect(vertex.x).toBeCloseTo(prism.path[i]?.x ?? Number.NaN, 10);
      expect(vertex.y).toBeCloseTo(prism.path[i]?.y ?? Number.NaN, 10);
    });
  });
});

it("a fibre keeps its bend-loss settings through serialization", () => {
  const p = (x: number) => point(x, 0);
  const fibre = new FiberOpticElement(p(0), p(1), p(2), p(3), p(4), 0.1, 1.5, 0.5, 1.62, 0, 9);
  const restored = deserializeElement(fibre.serialize()) as FiberOpticElement;
  expect(restored.bendLossCoeff).toBe(0);
  expect(restored.criticalBendRadius).toBe(9);
});

it.each([0.2, 0.5, 2])("the arc source is symmetric about its direction at ray density %s", (density) => {
  const direction = 0.7;
  const rays = new ArcLightSource(point(0, 0), direction, Math.PI / 6, 1).emitRays(density, "rays");
  const offsets = rays.map((ray) => Math.atan2(ray.direction.y, ray.direction.x) - direction);
  expect(offsets.length).toBeGreaterThan(5);
  expect(offsets.reduce((sum, offset) => sum + offset, 0)).toBeCloseTo(0, 10);
  expect(Math.max(...offsets)).toBeLessThan(Math.PI / 12);
});
