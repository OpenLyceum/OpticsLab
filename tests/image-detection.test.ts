/**
 * image-detection.test.ts
 *
 * Regression tests for image detection in "images" and "observer" modes (code review 2026-12-20):
 *
 *   1. With Fresnel partial reflection on, a reflected child ray kept its parent's rayIndex.
 *      Sorted by rayIndex, it sat between adjacent transmitted rays and broke the
 *      three-consecutive-rays convergence test, so the lens's real image vanished or a spurious
 *      image appeared inside the glass. Rays are now grouped by optical path.
 *   2. Rays leaving a source without touching anything all meet at the source, which was
 *      reported as a "real image" on top of every light source.
 *   3. The images and observer loops classified real/virtual differently; both now use the
 *      ray-optics three-way rule (virtual image / real image / virtual object).
 */

import { describe, expect, it } from "vitest";
import { BiconvexLens } from "../src/common/model/glass/BiconvexLens.js";
import { IdealLens } from "../src/common/model/glass/IdealLens.js";
import { BeamSource } from "../src/common/model/light-sources/BeamSource.js";
import { PointSourceElement } from "../src/common/model/light-sources/PointSourceElement.js";
import { AperturedParabolicMirror } from "../src/common/model/mirrors/AperturedParabolicMirror.js";
import { ParabolicMirror } from "../src/common/model/mirrors/ParabolicMirror.js";
import { SegmentMirror } from "../src/common/model/mirrors/SegmentMirror.js";
import { type Point, parabolaFocalPoint, point } from "../src/common/model/optics/Geometry.js";
import type { DetectedImage, OpticalElement } from "../src/common/model/optics/OpticsTypes.js";
import { RayTracer } from "../src/common/model/optics/RayTracer.js";

const SOURCE = point(-4, 0);

function traceImages(elements: OpticalElement[], partialReflectionEnabled: boolean): DetectedImage[] {
  const tracer = new RayTracer([new PointSourceElement(SOURCE), ...elements], {
    mode: "images",
    partialReflectionEnabled,
    rayDensity: 1,
  });
  return tracer.trace().images;
}

function near(image: DetectedImage, target: Point, tolerance: number): boolean {
  return Math.hypot(image.position.x - target.x, image.position.y - target.y) < tolerance;
}

describe("parabolic mirrors", () => {
  const p1 = point(0, -0.85);
  const p2 = point(0, 0.85);
  const vertex = point(0.55, 0);
  const focus = parabolaFocalPoint(p1, p2, vertex) as Point;

  it.each([0.2, 0.5, 1, 2, 3, 5])("mark one image, at the focus, at ray density %s", (rayDensity) => {
    // The apertured mirror lets the middle of the beam through, so light it on one side of the hole.
    for (const [mirror, bottom] of [
      [new ParabolicMirror(p1, p2, vertex), -0.45],
      [new AperturedParabolicMirror(p1, p2, vertex, 0.1), 0.15],
    ] as const) {
      const beam = new BeamSource(point(-2, bottom), point(-2, 0.45), 1);
      const { images } = new RayTracer([beam, mirror], { mode: "images", rayDensity }).trace();
      expect(images).toHaveLength(1);
      expect(images[0]?.imageType).toBe("real");
      expect(images[0] && near(images[0], focus, 1e-6)).toBe(true);
    }
  });
});

describe("image detection", () => {
  // Thin biconvex lens, f = R / (2(n − 1)) = 2 m; object at 2f images at 2f on the far side.
  const makeThinLens = () => new BiconvexLens(point(0, -0.2), point(0, 0.2), 2, 1.5);

  it.each([false, true])("finds the real image of a biconvex lens (partial reflection %s)", (partial) => {
    const images = traceImages([makeThinLens()], partial);
    const real = images.filter((img) => img.imageType === "real" && near(img, point(4, 0), 0.15));
    expect(real.length).toBe(1);
  });

  it("reports only the transmitted image and the front-surface reflection for a thick lens", () => {
    // Thick biconvex lens (aperture 1 m, R = 1 m, n = 1.5, centre thickness 0.3 m): the
    // thick-lens equation puts the real image near x ≈ 1.43. With partial reflection on, the
    // convex front surface (vertex x = −0.15) also acts as a weak convex mirror (f = −R/2), giving a faint
    // virtual image near x ≈ 0.29. Before the fix a spurious image appeared at (0.025, −0.222).
    const thickLens = new BiconvexLens(point(0, -0.5), point(0, 0.5), 1, 1.5);
    const images = traceImages([thickLens], true);
    expect(images.some((img) => img.imageType === "real" && near(img, point(1.43, 0), 0.1))).toBe(true);
    for (const img of images) {
      const isTransmitted = img.imageType === "real" && near(img, point(1.43, 0), 0.1);
      const isSurfaceGhost = img.imageType === "virtual" && near(img, point(0.27, 0), 0.08) && img.brightness < 0.02;
      expect(isTransmitted || isSurfaceGhost, JSON.stringify(img)).toBe(true);
    }
  });

  it("does not mark the light source itself as an image", () => {
    for (const elements of [[], [new IdealLens(point(0, -0.5), point(0, 0.5), 1)], [makeThinLens()]]) {
      for (const partial of [false, true]) {
        const images = traceImages(elements, partial);
        expect(images.filter((img) => near(img, SOURCE, 0.05))).toEqual([]);
      }
    }
  });

  it("still finds the ideal-lens real image at the thin-lens position", () => {
    // 1/v = 1/f − 1/u with u = 4, f = 1 → v = 4/3.
    const images = traceImages([new IdealLens(point(0, -0.5), point(0, 0.5), 1)], false);
    expect(images.filter((img) => img.imageType === "real" && near(img, point(4 / 3, 0), 0.05)).length).toBe(1);
  });

  it("classifies a plane-mirror image as virtual, mirrored behind the mirror", () => {
    // Mirror on x = −2 facing the source at x = −4: the image sits at x = 0.
    const images = traceImages([new SegmentMirror(point(-2, -1), point(-2, 1))], false);
    expect(images.length).toBe(1);
    const image = images[0];
    expect(image?.imageType).toBe("virtual");
    expect(image && near(image, point(0, 0), 0.05)).toBe(true);
  });

  it("observer mode does not mark a directly viewed source as an image but still draws observer rays", () => {
    const tracer = new RayTracer([new PointSourceElement(SOURCE)], {
      mode: "observer",
      observer: { position: point(0, 0), radius: 0.5 },
      rayDensity: 1,
    });
    const result = tracer.trace();
    expect(result.images).toEqual([]);
    expect(result.segments.some((seg) => seg.isObserverRay)).toBe(true);
  });
});
