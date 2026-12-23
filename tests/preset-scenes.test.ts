/** Presets must show what their names say. */

import { expect, it } from "vitest";
import { ArcLightSource } from "../src/common/model/light-sources/ArcLightSource.js";
import type { OpticalElement } from "../src/common/model/optics/OpticsTypes.js";
import { RayTracer } from "../src/common/model/optics/RayTracer.js";
import { getPresetDescriptors, type PresetId } from "../src/presets/model/PresetScenes.js";

function createPreset(id: PresetId): OpticalElement[] {
  return getPresetDescriptors()
    .find((descriptor) => descriptor.id === id)
    ?.createElements() as OpticalElement[];
}

it("the microscope forms an enlarged inverted intermediate image and a larger virtual final image", () => {
  const elements = createPreset("microscope");
  const [axisPoint, tip] = elements.filter((element) => element instanceof ArcLightSource);
  const objectHeight = tip && axisPoint ? tip.position.y - axisPoint.position.y : Number.NaN;
  const { segments, images } = new RayTracer(elements, { mode: "images", rayDensity: 1 }).trace();

  // Between the lenses, all rays from the tip cross at the intermediate image, 4× larger and inverted.
  const betweenLenses = segments.filter(
    ({ sourceId, isFromSource, isTerminal, isExtension }) =>
      sourceId === tip?.id && !isFromSource && !isTerminal && !isExtension,
  );
  expect(betweenLenses.length).toBeGreaterThan(5);
  for (const { p1, p2 } of betweenLenses) {
    const imageX = p2.x - 0.75;
    const y = p1.y + ((p2.y - p1.y) * (imageX - p1.x)) / (p2.x - p1.x);
    expect(y).toBeCloseTo(-4 * objectHeight, 6);
  }

  // The eyepiece magnifies it into a virtual image 16× the size of the object.
  expect(images.map(({ imageType }) => imageType)).toEqual(["virtual", "virtual"]);
  const [a, b] = images.map(({ position }) => position.y).sort((y1, y2) => y1 - y2);
  expect(a).toBeCloseTo(-16 * objectHeight, 3);
  expect(b).toBeCloseTo(0, 3);
});

it.each(["convexLensFocus", "planoConvexFocus", "parabolicMirrorFocus"] as const)(
  "%s brings light to a real image",
  (id) => {
    const { images } = new RayTracer(createPreset(id), { mode: "images", partialReflectionEnabled: false }).trace();
    expect(images.some(({ imageType }) => imageType === "real")).toBe(true);
  },
);
