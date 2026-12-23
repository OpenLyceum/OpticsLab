/**
 * Every slider in the edit panel, for every component: a full sweep never throws and leaves the slider
 * showing the element's actual value, and one interaction is one undo step.
 */

import type { NumberProperty } from "scenerystack/axon";
import { Vector2 } from "scenerystack/dot";
import { ModelViewTransform2 } from "scenerystack/phetcommon";
import { NumberControl } from "scenerystack/scenery-phet";
import { Tandem } from "scenerystack/tandem";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type ComponentKey, createDefaultElement } from "../../../src/common/model/ComponentFactory.js";
import { IdealLens } from "../../../src/common/model/glass/IdealLens.js";
import { SphericalLens } from "../../../src/common/model/glass/SphericalLens.js";
import { IdealCurvedMirror } from "../../../src/common/model/mirrors/IdealCurvedMirror.js";
import type { BaseElement } from "../../../src/common/model/optics/BaseElement.js";
import { CommandHistory } from "../../../src/common/model/optics/CommandHistory.js";
import { point } from "../../../src/common/model/optics/Geometry.js";
import type { BaseOpticalElementView } from "../../../src/common/view/BaseOpticalElementView.js";
import { buildEditControls, type EditControlContext } from "../../../src/common/view/EditControlFactory.js";
import { createOpticalElementView } from "../../../src/common/view/OpticalElementViewFactory.js";
import { sceneHistoryRegistry } from "../../../src/common/view/SceneHistoryRegistry.js";
import { ViewOptionsModel } from "../../../src/common/view/ViewOptionsModel.js";

const mvt = ModelViewTransform2.createSinglePointScaleInvertedYMapping(Vector2.ZERO, new Vector2(500, 400), 100);
const RADIUS: EditControlContext = { signConvention: "newCartesian", useCurvatureDisplay: false };
const CURVATURE: EditControlContext = { signConvention: "realIsPositive", useCurvatureDisplay: true };

const COMPONENTS: ComponentKey[] = [
  "transmissionGrating",
  "beam",
  "divergentBeam",
  "singleRay",
  "continuousSpectrum",
  "arcSource",
  "pointSource",
  "sphericalLens",
  "biconvexLens",
  "biconcaveLens",
  "planoConvexLens",
  "planoConcaveLens",
  "idealLens",
  "circleGlass",
  "prism",
  "equilateralPrism",
  "rightAnglePrism",
  "porroPrism",
  "slabGlass",
  "parallelogramPrism",
  "dovePrism",
  "halfPlaneGlass",
  "flatMirror",
  "arcMirror",
  "idealMirror",
  "aperturedMirror",
  "detector",
  "aperture",
  "beamSplitter",
  "fiberOptic",
];

/** Open the edit panel's controls for an element, wired to a real view as on the bench. */
function openPanel(element: BaseElement, context: EditControlContext) {
  const view = createOpticalElementView(element, mvt, Tandem.OPT_OUT, new ViewOptionsModel()) as BaseOpticalElementView;
  const { controls, refreshCallback } = buildEditControls(element, () => view.rebuild(), context);
  const refresh = () => refreshCallback?.();
  view.rebuildEmitter.addListener(refresh);
  return { view, refresh, controls: controls.filter((control) => control instanceof NumberControl) };
}

/** The Property a control's slider edits. */
function propertyOf(control: NumberControl): NumberProperty {
  return (control.slider as unknown as { _valueProperty: NumberProperty })._valueProperty;
}

const noop = (): void => undefined;
/** The parts of a scenery PDOMPointer that a slider uses. */
const PDOM_POINTER = { reserveForKeyboardDrag: noop, addInputListener: noop, removeInputListener: noop };

/** Press and release an arrow key on a slider. */
function pressArrow(control: NumberControl, code: "ArrowLeft" | "ArrowRight"): void {
  const event = (type: string) => ({ domEvent: new KeyboardEvent(type, { code }), pointer: PDOM_POINTER }) as never;
  control.slider.handleKeyDown(event("keydown"));
  control.slider.handleKeyUp(event("keyup"));
}

let history: CommandHistory;
beforeEach(() => {
  history = new CommandHistory();
  sceneHistoryRegistry.setHistory(history);
});
afterEach(() => sceneHistoryRegistry.setHistory(null));

describe.each([
  ["radius", RADIUS],
  ["curvature", CURVATURE],
])("in %s display", (_name, context) => {
  it.each(COMPONENTS)("%s: each slider step is one undo step that restores the element", (key) => {
    const element = createDefaultElement(key, 0.3, -0.2) as BaseElement;
    const { view, refresh, controls } = openPanel(element, context);
    view.rebuild();
    expect(controls.length).toBeGreaterThan(0);
    for (const control of controls) {
      const before = JSON.stringify(element.serialize());
      const valueBefore = propertyOf(control).value;
      pressArrow(control, "ArrowRight");
      if (propertyOf(control).value === valueBefore) {
        pressArrow(control, "ArrowLeft");
      }
      expect(propertyOf(control).value).not.toBe(valueBefore);
      const after = JSON.stringify(element.serialize());

      history.undo();
      view.rebuild();
      expect(JSON.stringify(element.serialize())).toBe(before);
      expect(propertyOf(control).value).toBeCloseTo(valueBefore, 9);
      expect(history.canUndo).toBe(false);

      history.redo();
      view.rebuild();
      expect(JSON.stringify(element.serialize())).toBe(after);
      history.undo();
      view.rebuild();
      history.clear();
    }
    refresh();
  });

  it.each(COMPONENTS)("%s: a full sweep leaves each slider showing the element's value", (key) => {
    const element = createDefaultElement(key, 0, 0) as BaseElement;
    const { refresh, controls } = openPanel(element, context);
    for (const control of controls) {
      const numberProperty = propertyOf(control);
      const { min, max } = numberProperty.range;
      for (let i = 0; i <= 80; i++) {
        // Down and back up, so that limits are approached from both sides.
        const fraction = Math.abs(40 - i) / 40;
        numberProperty.value = control.slider.constrainValue(min + fraction * (max - min));
        const shown = numberProperty.value;
        refresh();
        // 360° and 0° are the same angle.
        const difference = Math.abs(numberProperty.value - shown);
        expect(Math.min(difference, Math.abs(difference - 360)), `${key} at ${shown}`).toBeLessThan(1e-6);
      }
    }
  });
});

describe("focal length", () => {
  it.each([
    ["ideal lens", () => new IdealLens(point(0, -1), point(0, 1), 0.9)],
    ["ideal mirror", () => new IdealCurvedMirror(point(0, -1), point(0, 1), 0.9)],
  ])("%s: the arrow keys cross zero in both directions", (_name, create) => {
    const element = create();
    const control = openPanel(element, RADIUS).controls[0] as NumberControl;
    const press = (code: "ArrowLeft" | "ArrowRight"): number[] =>
      Array.from({ length: 8 }, () => {
        pressArrow(control, code);
        expect(element.focalLength).toBe(propertyOf(control).value);
        return element.focalLength;
      });
    const down = press("ArrowLeft");
    expect(down.every((f, i) => i === 0 || f < (down[i - 1] as number))).toBe(true);
    expect(down[down.length - 1]).toBeLessThan(-0.5);
    const up = press("ArrowRight");
    expect(up.every((f, i) => i === 0 || f > (up[i - 1] as number))).toBe(true);
    expect(up[up.length - 1]).toBeGreaterThan(0.5);
    expect([...down, ...up].every((f) => Math.abs(f) >= 0.1)).toBe(true);
  });

  it("zero is rejected by both models", () => {
    expect(() => new IdealLens(point(0, -1), point(0, 1), 0)).toThrow();
    expect(() => new IdealCurvedMirror(point(0, -1), point(0, 1), 0)).toThrow();
  });
});

it("a pointer dragged over the impossible radii lands on the limit on its own side", () => {
  const lens = new SphericalLens(point(0, -0.8), point(0, 0.8), 2, -2, 1.5);
  const control = openPanel(lens, RADIUS).controls[0] as NumberControl;
  const constrain = (value: number) => control.slider.constrainValue(value);
  expect(constrain(0.3)).toBeCloseTo(0.8, 6);
  expect(constrain(0)).toBeCloseTo(0.8, 6);
  expect(constrain(-0.3)).toBeCloseTo(-0.8, 6);
  expect(constrain(1.23)).toBeCloseTo(1.2, 9);
});
