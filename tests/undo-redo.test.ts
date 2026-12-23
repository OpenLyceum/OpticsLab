/**
 * undo-redo.test.ts
 *
 * Undo and redo on a complete screen view. Deleting an element destroys its view and undoing the
 * delete makes a new one, so earlier commands must refresh the view that exists now. Also covers what
 * Reset All and the grid controls may change.
 */

import type { Node } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { Tandem } from "scenerystack/tandem";
import { afterEach, describe, expect, it } from "vitest";
import { type ComponentKey, createDefaultElement } from "../src/common/model/ComponentFactory.js";
import { ArcMirror } from "../src/common/model/mirrors/ArcMirror.js";
import type { BaseElement } from "../src/common/model/optics/BaseElement.js";
import { RayTracingCommonModel } from "../src/common/model/RayTracingCommonModel.js";
import { BaseOpticalElementView } from "../src/common/view/BaseOpticalElementView.js";
import { ArcMirrorView } from "../src/common/view/mirrors/ArcMirrorView.js";
import { RayTracingCommonView } from "../src/common/view/RayTracingCommonView.js";
import { ToolsPanel } from "../src/common/view/ToolsPanel.js";
import { createDragHistoryHooks } from "../src/common/view/ViewHelpers.js";
import { viewSnapState } from "../src/common/view/ViewSnapState.js";
import { OpticsLabPreferencesModel } from "../src/preferences/OpticsLabPreferencesModel.js";

function createScreen(preferences = new OpticsLabPreferencesModel()) {
  const model = new RayTracingCommonModel(Tandem.OPT_OUT);
  const view = new RayTracingCommonView(model, preferences, { screenKey: "lab", tandem: Tandem.OPT_OUT });
  return { model, view, preferences };
}

function find<T extends Node>(root: Node, type: abstract new (...args: never[]) => T): T | undefined {
  if (root instanceof type) {
    return root;
  }
  for (const child of root.children) {
    const found = find(child, type);
    if (found) {
      return found;
    }
  }
  return undefined;
}

let screens: ReturnType<typeof createScreen>[] = [];
afterEach(() => {
  for (const { view } of screens) {
    view.visible = false;
  }
  screens = [];
});

function openScreen(preferences?: OpticsLabPreferencesModel) {
  const screen = createScreen(preferences);
  screens.push(screen);
  return screen;
}

/** Translate every point of an element as one recorded drag, through its current view. */
function dragBy(view: BaseOpticalElementView, dx: number): void {
  const hooks = createDragHistoryHooks("Move element", view.element);
  hooks.start();
  const fields = view.element as unknown as Record<string, unknown>;
  for (const key of ["p1", "p2", "p3"]) {
    const p = fields[key] as { x: number; y: number } | undefined;
    if (p) {
      fields[key] = { x: p.x + dx, y: p.y };
    }
  }
  for (const vertex of (fields["path"] ?? []) as { x: number }[]) {
    vertex.x += dx;
  }
  hooks.end();
  view.rebuild();
}

describe("undo after a deleted element is restored", () => {
  it.each(["biconvexLens", "arcMirror", "equilateralPrism", "prism"] as const)(
    "%s: move, delete, undo, undo puts the picture, the rays and the model back",
    (key: ComponentKey) => {
      const { model, view: screen } = openScreen();
      const { scene } = model;
      const element = createDefaultElement(key, 0.5, 0) as BaseElement;
      scene.addElement(createDefaultElement("beam", -2, 0), false);
      scene.addElement(element, false);
      const currentView = (): BaseOpticalElementView => {
        const views: BaseOpticalElementView[] = [];
        const visit = (node: Node): void => {
          if (node instanceof BaseOpticalElementView && node.element === element) {
            views.push(node);
          }
          node.children.forEach(visit);
        };
        visit(screen);
        expect(views).toHaveLength(1);
        return views[0] as BaseOpticalElementView;
      };
      const observe = () => ({
        model: JSON.stringify(element.serialize()),
        right: currentView().localBounds.right,
        rays: JSON.stringify(scene.simulate().segments.map(({ p1, p2 }) => [p1, p2])),
      });

      const original = observe();
      const originalView = currentView();
      dragBy(currentView(), 0.1);
      const moved = observe();
      expect(moved.right).toBeCloseTo(original.right + 10, 6);
      expect(moved.rays).not.toBe(original.rays);

      scene.removeElement(element.id);
      scene.history.undo();
      expect(currentView()).not.toBe(originalView);
      expect(observe()).toEqual(moved);

      scene.history.undo();
      expect(observe()).toEqual(original);
      scene.history.redo();
      expect(observe()).toEqual(moved);
    },
  );
});

it("undoing an endpoint move restores the curvature exactly", () => {
  const { model, view } = openScreen();
  const mirror = new ArcMirror({ x: 0, y: -1 }, { x: 0, y: 1 }, { x: 0.4, y: 0 });
  model.scene.addElement(mirror, false);
  const mirrorView = find(view, ArcMirrorView) as ArcMirrorView;
  const before = JSON.stringify(mirror.serialize());
  const hooks = createDragHistoryHooks("Move endpoint", mirror);
  hooks.start();
  mirror.p1 = { x: 1, y: -1.5 };
  mirrorView.rebuild(); // moves p3 onto the new perpendicular bisector
  hooks.end();
  model.scene.history.undo();
  expect(JSON.stringify(mirror.serialize())).toBe(before);
});

describe("settings", () => {
  const pressResetAll = (screen: Node): void => (find(screen, ResetAllButton) as ResetAllButton).pdomClick();

  it("Reset All leaves preferences alone and restores the protractor", () => {
    const { model, view, preferences } = openScreen();
    const other = openScreen(preferences);
    preferences.maxRayDepthProperty.value = 120;
    preferences.gridSpacingProperty.value = 0.5;
    const { protractorNode } = find(view, ToolsPanel) as ToolsPanel;
    const { centerX, centerY } = protractorNode;
    protractorNode.angleProperty.value = 1;
    protractorNode.translate(50, -30);

    pressResetAll(view);

    expect(preferences.maxRayDepthProperty.value).toBe(120);
    expect(preferences.gridSpacingProperty.value).toBe(0.5);
    for (const { scene } of [model, other.model]) {
      expect(scene.maxRayDepthProperty.value).toBe(120);
      expect(scene.gridSizeProperty.value).toBe(0.5);
    }
    expect(protractorNode.angleProperty.value).toBe(0);
    expect(protractorNode.centerX).toBeCloseTo(centerX, 6);
    expect(protractorNode.centerY).toBeCloseTo(centerY, 6);
  });

  it("snapping belongs to each screen, and the preference sets it on all of them", () => {
    const first = openScreen();
    const second = openScreen(first.preferences);
    const snaps = [first.model.scene.snapToGridProperty, second.model.scene.snapToGridProperty] as const;
    first.preferences.snapToGridProperty.value = true;
    expect(snaps.map(({ value }) => value)).toEqual([true, true]);

    first.model.scene.showGridProperty.value = true;
    first.model.scene.showGridProperty.value = false;
    expect(snaps.map(({ value }) => value)).toEqual([false, true]);
    expect(first.preferences.snapToGridProperty.value).toBe(true);

    // Dragging follows the visible screen.
    second.view.visible = false;
    first.view.visible = false;
    first.view.visible = true;
    expect(viewSnapState.snapEnabled).toBe(false);
    first.view.visible = false;
    second.view.visible = true;
    expect(viewSnapState.snapEnabled).toBe(true);
  });
});
