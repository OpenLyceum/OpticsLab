/**
 * touching-glass.test.ts
 *
 * Light crossing from one glass element straight into another must use the two indices, not a
 * fictitious layer of air, and a real air gap must be traced however thin it is.
 */

import { describe, expect, it } from "vitest";
import { FiberOpticElement } from "../src/common/model/fiber/FiberOpticElement.js";
import { CircleGlass } from "../src/common/model/glass/CircleGlass.js";
import { Glass } from "../src/common/model/glass/Glass.js";
import { HalfPlaneGlass } from "../src/common/model/glass/HalfPlaneGlass.js";
import { SlabGlass } from "../src/common/model/glass/SlabGlass.js";
import { SingleRaySource } from "../src/common/model/light-sources/SingleRaySource.js";
import { SegmentMirror } from "../src/common/model/mirrors/SegmentMirror.js";
import { point } from "../src/common/model/optics/Geometry.js";
import { isCompound, type OpticalElement } from "../src/common/model/optics/OpticsTypes.js";
import { RayTracer, type TracedSegment } from "../src/common/model/optics/RayTracer.js";

/** Trace one ray of the given slope from (−2, 0) and return its segments in order. */
function traceRay(elements: OpticalElement[], slope: number, wavelength = 589): TracedSegment[] {
  const source = new SingleRaySource(point(-2, 0), point(-1, slope), 1, wavelength);
  const physicsElements = elements.flatMap((el) => (isCompound(el) ? el.getPhysicsElements() : [el]));
  return new RayTracer([source, ...physicsElements], { partialReflectionEnabled: false }).trace().segments;
}

function slopeOf(segment: TracedSegment | undefined): number {
  expect(segment).toBeDefined();
  return segment ? (segment.p2.y - segment.p1.y) / (segment.p2.x - segment.p1.x) : Number.NaN;
}

/** Slope inside glass of index n for light arriving from air through a vertical face. */
function slopeInside(slope: number, n: number): number {
  return Math.tan(Math.asin(Math.sin(Math.atan(slope)) / n));
}

/** A 1 m wide, 8 m tall slab whose left face is at x = left. */
function slab(left: number, refIndex = 1.5): SlabGlass {
  return new SlabGlass(point(left + 0.5, 0), 1, 8, refIndex);
}

describe("two slabs", () => {
  it.each([
    ["touching", 0],
    ["1 nm apart", 1e-9],
    ["overlapping by a rounding error", -1e-15],
    ["10 µm apart", 1e-5],
    ["0.5 mm apart", 5e-4],
    ["2 mm apart", 2e-3],
  ])("%s: the exit slope equals the entry slope", (_name, gap) => {
    for (const slope of [0.2, 0.8, -0.8]) {
      const segments = traceRay([slab(0), slab(1 + gap)], slope);
      expect(slopeOf(segments[segments.length - 1])).toBeCloseTo(slope, 6);
    }
  });

  it("act as one thick slab when they touch", () => {
    const segments = traceRay([slab(0), slab(1)], 0.8);
    expect(segments).toHaveLength(4);
    expect(slopeOf(segments[1])).toBeCloseTo(slopeInside(0.8, 1.5), 6);
    expect(slopeOf(segments[2])).toBeCloseTo(slopeInside(0.8, 1.5), 6);
    expect(segments[3]?.p1.x).toBeCloseTo(2, 6);
  });

  it.each([
    [1.5, 1.8],
    [1.8, 1.3],
  ])("of indices %s and %s refract directly at the shared face", (n1, n2) => {
    for (const elements of [
      [slab(0, n1), slab(1, n2)],
      [slab(1, n2), slab(0, n1)],
    ]) {
      const segments = traceRay(elements, 0.5);
      expect(segments).toHaveLength(4);
      expect(slopeOf(segments[1])).toBeCloseTo(slopeInside(0.5, n1), 6);
      expect(slopeOf(segments[2])).toBeCloseTo(slopeInside(0.5, n2), 6);
      expect(slopeOf(segments[3])).toBeCloseTo(0.5, 6);
    }
  });
});

it("two right-angle prisms joined at the hypotenuse act as a cube", () => {
  const lower = new Glass([point(0, -4), point(8, -4), point(8, 4)], 1.5);
  const upper = new Glass([point(0, -4), point(8, 4), point(0, 4)], 1.5);
  const segments = traceRay([lower, upper], 0.1);
  expect(slopeOf(segments[1])).toBeCloseTo(slopeInside(0.1, 1.5), 6);
  expect(slopeOf(segments[2])).toBeCloseTo(slopeInside(0.1, 1.5), 6);
  expect(slopeOf(segments[3])).toBeCloseTo(0.1, 6);
});

it("a mirror lying on the back face of a slab reflects the light", () => {
  for (const x of [1, 1 + 1e-15, 1 - 1e-15]) {
    const segments = traceRay([slab(0), new SegmentMirror(point(x, -3), point(x, 3))], 0.3);
    expect(segments).toHaveLength(4);
    expect(slopeOf(segments[3])).toBeCloseTo(-0.3, 6);
    expect(segments[3]?.p2.x).toBeLessThan(0);
  }
});

it("a straight fibre accepts the cone set by its core and cladding indices", () => {
  const makeFibre = () =>
    new FiberOpticElement(point(0, 0), point(2, 0), point(4, 0), point(6, 0), point(8, 0), 0.4, 1.5, 0.5, 1.62, 0);
  const acceptance = Math.asin(Math.sqrt(1.62 ** 2 - 1.5 ** 2));
  const maxHeightInside = (angle: number): number => {
    const slope = Math.tan(angle);
    // Aim at the centre of the end face.
    const source = new SingleRaySource(point(-0.1, -0.1 * slope), point(0, 0), 1, 589);
    const { segments } = new RayTracer([source, ...makeFibre().getPhysicsElements()], {
      partialReflectionEnabled: false,
    }).trace();
    expect(slopeOf(segments[1])).toBeCloseTo(slopeInside(slope, 1.62), 6);
    return Math.max(...segments.filter(({ p2 }) => p2.x > 0 && p2.x < 7.9).map(({ p2 }) => Math.abs(p2.y)));
  };
  expect(maxHeightInside(acceptance - 0.01)).toBeCloseTo(0.2, 6);
  expect(maxHeightInside(acceptance + 0.01)).toBeGreaterThan(0.3);
});

describe("refractive index and dispersion", () => {
  it("glass of index 1 does not bend light of any colour", () => {
    const prism = new Glass([point(0, 3), point(-3, -3), point(3, -3)], 1);
    for (const element of [prism, new CircleGlass(point(0, 0), point(1, 0), 1)]) {
      for (const wavelength of [380, 550, 780]) {
        const segments = traceRay([element], 0.1, wavelength);
        expect(slopeOf(segments[segments.length - 1])).toBeCloseTo(0.1, 10);
      }
    }
  });

  it("every kind of glass bends light equally for the same index", () => {
    for (const wavelength of [450, 589, 700]) {
      const inSlab = slopeOf(traceRay([slab(0)], 0.8, wavelength)[1]);
      const inHalfPlane = slopeOf(traceRay([new HalfPlaneGlass(point(0, 1), point(0, -1), 1.5)], 0.8, wavelength)[1]);
      expect(inHalfPlane).toBeCloseTo(inSlab, 10);
      if (wavelength === 589) {
        expect(inSlab).toBeCloseTo(slopeInside(0.8, 1.5), 10);
      }
    }
  });
});
