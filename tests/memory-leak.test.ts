/**
 * memory-leak.test.ts
 *
 * Creates optical elements + views, disposes them, forces garbage collection,
 * then asserts via WeakRef that the disposed objects were actually collected.
 *
 * Requires --expose-gc (configured in vitest.config.ts execArgv).
 *
 * V8 requires a *function* boundary (not merely a block scope) to release
 * local variables for garbage collection.  Every allocation is therefore
 * wrapped in a helper function so the strong references die when it returns.
 *
 * ## Test structure
 *
 * Suites 1–7 are the original regression suite (one test per element type).
 * Suites 8–11 add more realistic and subtle scenarios:
 *
 *   8.  External listeners on view.rebuildEmitter — the EditContainerNode /
 *       SimScreenView pattern of subscribing to geometry-change notifications.
 *       rebuildEmitter.dispose() must remove these so the view is collectible.
 *
 *   9.  Reversed disposal order — element disposed before its view.  Verifies
 *       that views neither crash nor retain elements when the element is gone.
 *
 *  10.  Scene lifecycle with the default recordHistory=true — the production
 *       call path that pushes undo/redo commands whose closures capture the
 *       element.  Once the scene is released the full closure chain must be
 *       collectible.
 *
 *  11.  View with selection state active — setSelected(true) populates an
 *       internal selection-frame rectangle; its bounds bookkeeping must not
 *       prevent the view from being collected after dispose().
 *
 * Standalone tests at the end cover:
 *   – scene.simulate() cache release after element removal
 *   – scene.resetAll() clearing both elements and undo-history closures
 *   – TrackView cleaning up from the global trackRegistry singleton
 *   – multiple sequential scenes not cross-retaining each other's elements
 */

import { Bounds2, Vector2 } from "scenerystack/dot";
import { ModelViewTransform2 } from "scenerystack/phetcommon";
import { Tandem } from "scenerystack/tandem";
import { describe, expect, it } from "vitest";
import { type ComponentKey, createDefaultElement } from "../src/common/model/ComponentFactory.js";
import type { DetectorElement } from "../src/common/model/detectors/DetectorElement.js";
import { OpticsScene } from "../src/common/model/optics/OpticsScene.js";
import type { BaseOpticalElementView } from "../src/common/view/BaseOpticalElementView.js";
import { DetectorChartPanel } from "../src/common/view/detectors/DetectorChartPanel.js";
import type { DetectorView } from "../src/common/view/detectors/DetectorView.js";
import { createOpticalElementView } from "../src/common/view/OpticalElementViewFactory.js";
import { RayPropagationView } from "../src/common/view/RayPropagationView.js";
import { sceneHistoryRegistry } from "../src/common/view/SceneHistoryRegistry.js";
import { trackRegistry } from "../src/common/view/TrackRegistry.js";
import { createDragHistoryHooks } from "../src/common/view/ViewHelpers.js";
import { ViewOptionsModel } from "../src/common/view/ViewOptionsModel.js";
import { StringManager } from "../src/i18n/StringManager.js";
import { describeDisposalLeaks, forceGC, listenerCount } from "./helpers/memoryLeak.js";

// Shared default ViewOptionsModel used across all tests that construct views.
// Not disposed between tests — it acts as a long-lived sentinel with default values.
const viewOptions: ViewOptionsModel = new ViewOptionsModel();
const rayCanvasMvt = ModelViewTransform2.createSinglePointScaleInvertedYMapping(
  Vector2.ZERO,
  new Vector2(400, 300),
  100,
);

// All component keys available in the factory — every element type must be covered.
const ALL_KEYS: ComponentKey[] = [
  // light sources
  "pointSource",
  "beam",
  "divergentBeam",
  "singleRay",
  "continuousSpectrum",
  "arcSource",
  // mirrors
  "flatMirror",
  "arcMirror",
  "parabolicMirror",
  "aperturedMirror",
  "idealMirror",
  "beamSplitter",
  // glass
  "idealLens",
  "circleGlass",
  "biconvexLens",
  "biconcaveLens",
  "planoConvexLens",
  "planoConcaveLens",
  "sphericalLens",
  "prism",
  "equilateralPrism",
  "rightAnglePrism",
  "porroPrism",
  "slabGlass",
  "parallelogramPrism",
  "dovePrism",
  "halfPlaneGlass",
  // blockers
  "lineBlocker",
  "aperture",
  // detectors / guides / fiber
  "detector",
  "track",
  "fiberOptic",
  // gratings
  "transmissionGrating",
  "reflectionGrating",
];

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Create a model element in a function scope, dispose it, return WeakRef. */
function createModelOnly(key: ComponentKey): WeakRef<object> {
  const el = createDefaultElement(key, 0, 0);
  const ref = new WeakRef<object>(el);
  el.dispose();
  return ref;
}

/** Create element + view, dispose both in normal order, return WeakRefs. */
function createWithView(
  key: ComponentKey,
  mvt: ModelViewTransform2,
): { elementRef: WeakRef<object>; viewRef: WeakRef<object> | null } {
  const el = createDefaultElement(key, 0, 0);
  const view = createOpticalElementView(el, mvt, Tandem.OPT_OUT, viewOptions);
  const elementRef = new WeakRef<object>(el);
  const viewRef = view ? new WeakRef<object>(view) : null;
  view?.dispose();
  el.dispose();
  return { elementRef, viewRef };
}

/**
 * Create element + view, add an external listener to view.rebuildEmitter
 * (the EditContainerNode / SimScreenView pattern), then dispose in normal
 * order.  rebuildEmitter.dispose() must remove the listener so neither the
 * view nor the emitter is held alive by the external observer.
 */
function createWithViewAndExternalListener(
  key: ComponentKey,
  mvt: ModelViewTransform2,
): { elementRef: WeakRef<object>; viewRef: WeakRef<object> | null } {
  const el = createDefaultElement(key, 0, 0);
  const view = createOpticalElementView(el, mvt, Tandem.OPT_OUT, viewOptions);
  const elementRef = new WeakRef<object>(el);
  const viewRef = view ? new WeakRef<object>(view) : null;

  // Simulate an external UI component (e.g. EditContainerNode) subscribing
  // to geometry-change notifications.  rebuildEmitter.dispose() must remove
  // this listener so it does not prevent the view from being collected.
  (view as BaseOpticalElementView | null)?.rebuildEmitter.addListener(() => {
    /* no-op: simulates EditContainerNode syncing edit controls */
  });
  // Trigger the emitter once so the listener is exercised before disposal.
  (view as BaseOpticalElementView | null)?.rebuild();

  // Normal disposal: rebuildEmitter.dispose() removes the external listener.
  view?.dispose();
  el.dispose();
  return { elementRef, viewRef };
}

/**
 * Create element + view, then dispose the *element first* (reversed order).
 * Views must neither crash during their own subsequent disposal nor retain
 * a reference that keeps the already-disposed element alive.
 */
function createWithViewReversedDisposal(
  key: ComponentKey,
  mvt: ModelViewTransform2,
): { elementRef: WeakRef<object>; viewRef: WeakRef<object> | null } {
  const el = createDefaultElement(key, 0, 0);
  const view = createOpticalElementView(el, mvt, Tandem.OPT_OUT, viewOptions);
  const elementRef = new WeakRef<object>(el);
  const viewRef = view ? new WeakRef<object>(view) : null;
  // Reversed order: element disposed before its view.
  el.dispose();
  view?.dispose();
  return { elementRef, viewRef };
}

/**
 * Create element + view, activate the selection highlight (exercises the
 * _selectionFrame bounds computation and setSelected bookkeeping), then
 * dispose in normal order.
 */
function createWithViewSelected(
  key: ComponentKey,
  mvt: ModelViewTransform2,
): { elementRef: WeakRef<object>; viewRef: WeakRef<object> | null } {
  const el = createDefaultElement(key, 0, 0);
  const view = createOpticalElementView(el, mvt, Tandem.OPT_OUT, viewOptions);
  const elementRef = new WeakRef<object>(el);
  const viewRef = view ? new WeakRef<object>(view) : null;
  // Rebuild first so the selection frame has real child bounds to measure.
  (view as BaseOpticalElementView | null)?.rebuild();
  // Exercise select → deselect → select to stress bookkeeping state changes.
  (view as BaseOpticalElementView | null)?.setSelected(true);
  (view as BaseOpticalElementView | null)?.setSelected(false);
  (view as BaseOpticalElementView | null)?.setSelected(true);
  view?.dispose();
  el.dispose();
  return { elementRef, viewRef };
}

/**
 * Create a scene, add an element to it, remove the element, dispose the scene.
 * Uses explicit recordHistory=false to avoid history-closure interactions
 * (those are tested separately in suite 10).
 */
function createSceneWithElement(key: ComponentKey): { sceneRef: WeakRef<object>; elementRef: WeakRef<object> } {
  const scene = new OpticsScene(Tandem.OPT_OUT);
  const el = createDefaultElement(key, 0, 0);
  scene.addElement(el, false);
  scene.removeElement(el.id, false);
  const elementRef = new WeakRef<object>(el);
  scene.dispose();
  el.dispose();
  const sceneRef = new WeakRef<object>(scene);
  return { sceneRef, elementRef };
}

/**
 * Realistic version of createSceneWithElement using the *default*
 * recordHistory=true call path (what production code does).
 *
 * Both addElement and removeElement push SceneCommand objects whose closures
 * capture the element reference.  The undo/redo stacks (owned by the scene's
 * CommandHistory) must not prevent collection once the scene is released.
 */
function createSceneDefaultHistory(key: ComponentKey): { sceneRef: WeakRef<object>; elementRef: WeakRef<object> } {
  const scene = new OpticsScene(Tandem.OPT_OUT);
  const el = createDefaultElement(key, 0, 0);
  // Default recordHistory=true: both calls push commands that close over `el`.
  scene.addElement(el); // → history.undoStack gains an add-command
  scene.removeElement(el.id); // → history.undoStack gains a remove-command
  // `el` is now referenced only by undo closures inside scene.history.
  // Releasing both `scene` and `el` must allow the entire chain to be GC'd.
  const elementRef = new WeakRef<object>(el);
  const sceneRef = new WeakRef<object>(scene);
  scene.dispose();
  return { sceneRef, elementRef };
}

// ── Tests ───────────────────────────────────────────────────────────────────

// The factory probes below build every ALL_KEYS element (createDefaultElement) and its view
// (createOpticalElementView), so they never name the concrete classes. Checked at runtime:
// every BaseElement / BaseOpticalElementView descendant the inventory lists is constructed.
// memory-leak-covers-subclasses: BaseElement (createDefaultElement(ALL_KEYS)), BaseOpticalElementView (createOpticalElementView(ALL_KEYS))
// memory-leak-covers: OpticalElementPhetioObject (OpticsScene.addElement → PhetioGroup.createNextElement in the scene-lifecycle probes)
// DetectorChartPanel and RayPropagationView have dedicated tests at the end of this file.

describe("Memory leak regression", () => {
  const mvt = ModelViewTransform2.createSinglePointScaleInvertedYMapping(Vector2.ZERO, new Vector2(500, 400), 100);

  // ── 1. Model-only (no view created) ──────────────────────────────────────
  describe("model-only (no view)", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: model element is collected after dispose`, async () => {
        const ref = createModelOnly(key);
        await forceGC(ref);
        expect(ref.deref()).toBeUndefined();
      });
    }
  });

  // ── 2. View is collected after dispose ───────────────────────────────────
  describe("view disposal", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: view is collected after dispose`, async () => {
        const { viewRef } = createWithView(key, mvt);
        if (viewRef) {
          await forceGC(viewRef);
          expect(viewRef.deref()).toBeUndefined();
        }
      });
    }
  });

  // ── 3. Element + view together ───────────────────────────────────────────
  describe("element + view combined", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: both collected after disposal`, async () => {
        const { elementRef, viewRef } = createWithView(key, mvt);
        await forceGC(viewRef ? [elementRef, viewRef] : elementRef);

        const elementLeaked = elementRef.deref() !== undefined;
        const viewLeaked = viewRef?.deref() !== undefined;

        expect({ elementLeaked, viewLeaked }, `${key}: not collected`).toEqual({
          elementLeaked: false,
          viewLeaked: false,
        });
      });
    }
  });

  // ── 4. Scene lifecycle: element added then removed before scene disposal ──
  describe("scene lifecycle", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: element collected after scene add/remove + dispose`, async () => {
        const { sceneRef, elementRef } = createSceneWithElement(key);
        await forceGC([sceneRef, elementRef]);

        const sceneLeaked = sceneRef.deref() !== undefined;
        const elementLeaked = elementRef.deref() !== undefined;

        expect({ sceneLeaked, elementLeaked }, `${key}: not collected after scene lifecycle`).toEqual({
          sceneLeaked: false,
          elementLeaked: false,
        });
      });
    }
  });

  // ── 5. Double-dispose safety ──────────────────────────────────────────────
  describe("double-dispose safety (no crash)", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: second dispose() does not throw`, () => {
        const el = createDefaultElement(key, 0, 0);
        el.dispose();
        expect(() => el.dispose()).not.toThrow();
      });
    }
  });

  // ── 6. Model-only repeated allocation ────────────────────────────────────
  describe("model-only repeated allocation", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: 10 successive create/dispose cycles leave no survivors`, async () => {
        const refs: WeakRef<object>[] = [];
        for (let i = 0; i < 10; i++) {
          refs.push(createModelOnly(key));
        }
        await forceGC(refs);
        const survivors = refs.filter((r) => r.deref() !== undefined).length;
        expect(survivors).toBe(0);
      });
    }
  });

  // ── 7. emitRays / serialize do not retain the element ────────────────────
  describe("operations before dispose do not cause retention", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: element collected after emitRays + serialize + dispose`, async () => {
        const ref = (() => {
          const el = createDefaultElement(key, 0, 0);
          // Exercise the element's main compute paths before disposal.
          try {
            el.emitRays(10, "rays");
          } catch {
            // Some element types are not light sources; ignore.
          }
          el.serialize();
          const weakRef = new WeakRef<object>(el);
          el.dispose();
          return weakRef;
        })();
        await forceGC(ref);
        expect(ref.deref()).toBeUndefined();
      });
    }
  });

  // ── 8. View rebuildEmitter with external listener ─────────────────────────
  //
  // EditContainerNode and SimScreenView add listeners to view.rebuildEmitter
  // to sync UI state after geometry changes.  BaseOpticalElementView.dispose()
  // calls rebuildEmitter.dispose(), which must remove all listeners so neither
  // the emitter's internal array nor any listener closure retains the view.
  describe("view rebuildEmitter with external listener", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: view collected after external rebuildEmitter listener + dispose`, async () => {
        const { viewRef } = createWithViewAndExternalListener(key, mvt);
        if (viewRef) {
          await forceGC(viewRef);
          expect(viewRef.deref()).toBeUndefined();
        }
      });
    }
  });

  // ── 9. Reversed disposal order (element disposed before view) ─────────────
  //
  // Production code disposes view before element, but the order can be
  // inverted in edge cases (e.g. scene.clearElements() disposing the model
  // wrapper while the view cleanup is still queued).  Views must not crash
  // and must still be collected after their model element is already gone.
  describe("reversed disposal order (element before view)", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: both collected when element disposed before view`, async () => {
        const { elementRef, viewRef } = createWithViewReversedDisposal(key, mvt);
        await forceGC(viewRef ? [elementRef, viewRef] : elementRef);
        expect(elementRef.deref()).toBeUndefined();
        if (viewRef) {
          expect(viewRef.deref()).toBeUndefined();
        }
      });
    }
  });

  // ── 10. Scene lifecycle with default recordHistory=true ───────────────────
  //
  // The production call sites use addElement(el) / removeElement(id) without
  // explicit false, so undo commands are pushed whose closures capture `el`.
  // Once the scene is released, the entire scene → history → command → element
  // chain must be collectible.  This tests the real user-facing code path.
  describe("scene lifecycle – default recordHistory (undo history closures)", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: element + scene collected when undo history retains closure`, async () => {
        const { sceneRef, elementRef } = createSceneDefaultHistory(key);
        await forceGC([sceneRef, elementRef]);

        const sceneLeaked = sceneRef.deref() !== undefined;
        const elementLeaked = elementRef.deref() !== undefined;

        expect({ sceneLeaked, elementLeaked }, `${key}: not collected (element may be in an undo closure)`).toEqual({
          sceneLeaked: false,
          elementLeaked: false,
        });
      });
    }
  });

  // ── 11. View selection state before dispose ───────────────────────────────
  //
  // setSelected(true) computes bounding boxes across child nodes and positions
  // a _selectionFrame Rectangle.  The set of excluded decoration nodes
  // (_decorationNodes) and the frame rectangle must not extend the view's
  // reachability after dispose().
  describe("view setSelected before dispose", () => {
    for (const key of ALL_KEYS) {
      it(`${key}: view collected after setSelected + dispose`, async () => {
        const { viewRef } = createWithViewSelected(key, mvt);
        if (viewRef) {
          await forceGC(viewRef);
          expect(viewRef.deref()).toBeUndefined();
        }
      });
    }
  });

  // ── Bulk cycle (all keys, no known leaks) ─────────────────────────────────
  it("bulk create/dispose cycle does not leak", async () => {
    const refs: Array<{
      key: string;
      elementRef: WeakRef<object>;
      viewRef: WeakRef<object> | null;
    }> = [];

    const bulkKeys = ALL_KEYS;
    for (let i = 0; i < 100; i++) {
      const key = bulkKeys[i % bulkKeys.length] as ComponentKey;
      refs.push({ key, ...createWithView(key, mvt) });
    }

    await forceGC(refs.flatMap((r) => (r.viewRef ? [r.elementRef, r.viewRef] : [r.elementRef])));

    const leaks = refs.filter((r) => r.elementRef.deref() !== undefined || r.viewRef?.deref() !== undefined);
    expect([...new Set(leaks.map((l) => l.key))], `Leaked ${leaks.length} object(s)`).toEqual([]);
  });

  // ── OpticsScene.clearElements + dispose ────────────────────────────────────
  it("OpticsScene.clearElements + dispose collects all added elements", async () => {
    const elementRefs: Array<{ key: string; ref: WeakRef<object> }> = [];
    let sceneRef!: WeakRef<object>;

    (() => {
      const scene = new OpticsScene(Tandem.OPT_OUT);
      // Add a representative spread of elements.
      const keysToAdd = ALL_KEYS.slice(0, 10);
      for (const key of keysToAdd) {
        const el = createDefaultElement(key, 0, 0);
        elementRefs.push({ key, ref: new WeakRef<object>(el) });
        scene.addElement(el, false);
      }
      scene.clearElements();
      sceneRef = new WeakRef<object>(scene);
      scene.dispose();
    })();

    await forceGC([...elementRefs.map((e) => e.ref), sceneRef]);

    const leakedElements = elementRefs.filter((e) => e.ref.deref() !== undefined);
    expect(
      leakedElements.map((e) => e.key),
      "Elements still retained after scene.clearElements() + dispose()",
    ).toEqual([]);
    expect(sceneRef.deref()).toBeUndefined();
  });

  // ── scene.simulate() cache does not retain removed elements ──────────────
  //
  // OpticsScene caches the TraceResult between invalidations.  Adding then
  // removing elements must call invalidate(), clearing cachedResult so no
  // indirect element reference (e.g. via IntersectionResult.element) survives.
  it("scene.simulate() cache does not retain elements after clearElements", async () => {
    const elementRefs: Array<{ key: string; ref: WeakRef<object> }> = [];

    (() => {
      const scene = new OpticsScene(Tandem.OPT_OUT);
      // Include a light source so the tracer produces real ray-element interactions.
      const keysToTest: ComponentKey[] = ["pointSource", "flatMirror", "idealLens", "detector"];
      for (const key of keysToTest) {
        const el = createDefaultElement(key, 0, 0);
        elementRefs.push({ key, ref: new WeakRef<object>(el) });
        scene.addElement(el, false);
      }
      // Populate the trace cache — this may create TraceResult objects that
      // contain element references in intersection records.
      scene.simulate();
      // clearElements() → opticalElementsGroup.clear() → invalidate()
      // must null out cachedResult so no element is reachable from it.
      scene.clearElements();
      scene.dispose();
    })();

    await forceGC(elementRefs.map((e) => e.ref));

    const leaked = elementRefs.filter((e) => e.ref.deref() !== undefined);
    expect(
      leaked.map((e) => e.key),
      "Elements retained in simulate() cache after clearElements()",
    ).toEqual([]);
  });

  // ── scene.resetAll() clears history closures and collects elements ────────
  //
  // resetAll() calls clearElements() AND history.clear(), removing undo/redo
  // command closures that capture element references.  After dispose() both
  // the scene and all elements must be collectible.
  it("scene.resetAll() + dispose collects all elements and clears history", async () => {
    const elementRefs: Array<{ key: string; ref: WeakRef<object> }> = [];
    let sceneRef!: WeakRef<object>;

    (() => {
      const scene = new OpticsScene(Tandem.OPT_OUT);
      // Use default recordHistory=true so undo commands accumulate while adding.
      const keysToAdd = ALL_KEYS.slice(0, 10);
      for (const key of keysToAdd) {
        const el = createDefaultElement(key, 0, 0);
        elementRefs.push({ key, ref: new WeakRef<object>(el) });
        scene.addElement(el); // recordHistory=true (default)
      }
      // resetAll() clears the group AND purges history.undoStack / redoStack.
      scene.resetAll();
      sceneRef = new WeakRef<object>(scene);
      scene.dispose();
    })();

    await forceGC([...elementRefs.map((e) => e.ref), sceneRef]);

    const leakedElements = elementRefs.filter((e) => e.ref.deref() !== undefined);
    expect(
      leakedElements.map((e) => e.key),
      "Elements retained after resetAll() + dispose()",
    ).toEqual([]);
    expect(sceneRef.deref()).toBeUndefined();
  });

  // ── TrackView unregisters from global trackRegistry on dispose ─────────────
  //
  // TrackView.constructor() calls trackRegistry.register(track.id, ...) so
  // other views can snap-to-track during drags.  If dispose() fails to call
  // trackRegistry.unregister(), the registry retains closure references to the
  // track element's endpoint getters, preventing GC and poisoning future snaps.
  it("TrackView unregisters from trackRegistry on dispose", () => {
    const el = createDefaultElement("track", 0, 0);
    const trackId = el.id;

    const view = createOpticalElementView(el, mvt, Tandem.OPT_OUT, viewOptions);
    trackRegistry.setActiveScope(viewOptions.scopeId);

    // Immediately after construction the track must appear in the registry.
    const registeredBefore = trackRegistry.getAllTracks().some((t) => t.id === trackId);
    expect(registeredBefore).toBe(true);

    view?.dispose();
    el.dispose();

    // After disposal the entry must be gone.
    const registeredAfter = trackRegistry.getAllTracks().some((t) => t.id === trackId);
    expect(registeredAfter).toBe(false);
    trackRegistry.clearActiveScope(viewOptions.scopeId);
  });

  // ── Multiple sequential scenes do not cross-retain each other's elements ──
  //
  // Creating several independent scenes in sequence (as happens when the user
  // loads a preset or resets the app) must not leave any scene or its elements
  // reachable through a successor scene or global state.
  it("multiple sequential scenes do not cross-retain elements", async () => {
    const allRefs: Array<{ key: string; ref: WeakRef<object> }> = [];
    const sceneRefs: WeakRef<object>[] = [];

    (() => {
      const keysToAdd = ALL_KEYS.slice(0, 6);
      for (let s = 0; s < 3; s++) {
        const scene = new OpticsScene(Tandem.OPT_OUT);
        for (const key of keysToAdd) {
          const el = createDefaultElement(key, 0, 0);
          allRefs.push({ key, ref: new WeakRef<object>(el) });
          scene.addElement(el, false);
        }
        scene.clearElements();
        sceneRefs.push(new WeakRef<object>(scene));
        scene.dispose();
      }
    })();

    await forceGC([...allRefs.map((e) => e.ref), ...sceneRefs]);

    const leakedScenes = sceneRefs.filter((r) => r.deref() !== undefined).length;
    const leakedElements = allRefs.filter((e) => e.ref.deref() !== undefined);
    expect(
      { leakedScenes, leakedElements: leakedElements.map((e) => e.key) },
      "Leaked across sequential scenes",
    ).toEqual({ leakedScenes: 0, leakedElements: [] });
  });

  // ── Preset switching does not retain superseded elements ──────────────────
  //
  // PresetsModel reloads a single long-lived scene on every preset change:
  //   scene.clearElements(); scene.history.clear(); scene.addElement(el, false);
  //
  // clearElements() removes elements from the group, but any undo command that
  // captured them would keep them reachable.  This test mirrors the preset-load
  // flow: elements from an earlier "preset" must be collectible once a later
  // preset has replaced them, even though the scene itself lives on.
  //
  // Regression guard: loading a preset with recordHistory=true (or without
  // clearing history) would leave the previous preset's elements pinned in the
  // undo stack, so the round-1 WeakRefs below would still deref().
  it("preset switching releases the previous preset's elements", async () => {
    const round1Refs: Array<{ key: string; ref: WeakRef<object> }> = [];
    // The scene is intentionally kept alive for the whole test — it models the
    // single scene owned by PresetsModel across many preset switches.
    const scene = new OpticsScene(Tandem.OPT_OUT);
    const presetKeys = ALL_KEYS.slice(0, 8);

    // Load "preset 1", tracking its elements.
    const loadPreset = (refs: Array<{ key: string; ref: WeakRef<object> }> | null): void => {
      scene.clearElements();
      scene.history.clear();
      for (const key of presetKeys) {
        const el = createDefaultElement(key, 0, 0);
        if (refs) {
          refs.push({ key, ref: new WeakRef<object>(el) });
        }
        scene.addElement(el, false);
      }
    };

    loadPreset(round1Refs);
    // Switch to "preset 2" — round-1 elements are now superseded.
    loadPreset(null);

    await forceGC(round1Refs.map((e) => e.ref));

    const leaked = round1Refs.filter((e) => e.ref.deref() !== undefined);
    scene.dispose();
    expect(
      leaked.map((e) => e.key),
      "Preset-1 elements retained after switching presets",
    ).toEqual([]);
  });
});

describeDisposalLeaks([{ name: "ViewOptionsModel", create: () => new ViewOptionsModel() }]);

// ── Undo history must not retain disposed views via rebuild closures ─────────
// Pointer-fuzz fills CommandHistory with drag commands. Those used to capture
// `() => view.rebuild()` strongly, so deleted element views (and their node
// trees) stayed reachable until the stack rotated past MAX_HISTORY_SIZE.
// createDragHistoryHooks (and the attach*Drag helpers) now WeakRef the view.
describe("drag history does not retain disposed views", () => {
  const mvt = ModelViewTransform2.createSinglePointScaleInvertedYMapping(Vector2.ZERO, new Vector2(500, 400), 100);

  function disposeViewAfterDragHistoryHooks(key: ComponentKey): {
    viewRef: WeakRef<object>;
    scene: OpticsScene;
  } {
    const scene = new OpticsScene(Tandem.OPT_OUT);
    sceneHistoryRegistry.setHistory(scene.history);
    const el = createDefaultElement(key, 0, 0);
    scene.addElement(el);
    const view = createOpticalElementView(el, mvt, Tandem.OPT_OUT, viewOptions) as BaseOpticalElementView;
    let phase: "before" | "after" = "before";
    const hooks = createDragHistoryHooks(
      "Resize",
      view,
      () => (phase === "before" ? [0, 1] : [2, 3]),
      (owner) => {
        owner.rebuild();
      },
    );
    hooks.start();
    phase = "after";
    hooks.end();
    const viewRef = new WeakRef<object>(view);
    view.disposeSubtree();
    scene.removeElement(el.id, false);
    el.dispose();
    return { viewRef, scene };
  }

  it("prism view is collectible while createDragHistoryHooks command remains on the stack", async () => {
    const { viewRef, scene } = disposeViewAfterDragHistoryHooks("prism");
    await forceGC(viewRef);
    const retained = viewRef.deref() !== undefined;
    scene.history.clear();
    sceneHistoryRegistry.clearHistory(scene.history);
    scene.dispose();
    expect(retained, "disposed view retained by history").toBe(false);
  });
});

// ── Detector chart: delete a detector while its chart shows data ────────────
// Mirrors RayTracingCommonView._deleteElement: dispose the view, then remove the element
// from the long-lived scene. The chart's labels, readouts and Acquire button link to the
// global localized string and accessible-name Properties; those counts must return to
// their baseline, and both the DetectorView and its DetectorChartPanel must be collected.
describe("DetectorChartPanel released when its detector is deleted", () => {
  const mvt = ModelViewTransform2.createSinglePointScaleInvertedYMapping(Vector2.ZERO, new Vector2(500, 400), 100);
  const ui = StringManager.getInstance().getUIStrings();
  const a11y = StringManager.getInstance().getCommonA11yStrings();
  const chartStrings = [
    ui.detectorIntensityAxisStringProperty,
    ui.detectorHitsStringProperty,
    ui.detectorIntegratedIntensityStringProperty,
    a11y.acquireDetectorStringProperty,
  ];

  /** Add a lit detector, populate its chart, start an acquisition, then delete it. */
  function deleteDetectorWithOpenChart(scene: OpticsScene): { viewRef: WeakRef<object>; chartRef: WeakRef<object> } {
    const detector = createDefaultElement("detector", 1, 0) as DetectorElement;
    scene.addElement(detector);
    const view = createOpticalElementView(detector, mvt, Tandem.OPT_OUT, viewOptions) as DetectorView;
    const chart = view.children.find((child) => child instanceof DetectorChartPanel);
    expect(chart, "DetectorView owns a DetectorChartPanel").toBeInstanceOf(DetectorChartPanel);
    scene.simulate();
    view.updateChart();
    detector.startAcquisition();
    detector.stepAcquisition(0.1);
    view.updateChart();
    const refs = { viewRef: new WeakRef<object>(view), chartRef: new WeakRef<object>(chart as object) };
    view.dispose();
    scene.removeElement(detector.id);
    return refs;
  }

  it("chart and view are collected; string and accessible-name listeners return to baseline", async () => {
    const scene = new OpticsScene(Tandem.OPT_OUT);
    scene.addElement(createDefaultElement("pointSource", 0, 0));
    const before = chartStrings.map(listenerCount);
    const refs = [deleteDetectorWithOpenChart(scene), deleteDetectorWithOpenChart(scene)];
    expect(chartStrings.map(listenerCount), "deleted charts still listen to localized strings").toEqual(before);
    const weak = refs.flatMap(({ viewRef, chartRef }) => [viewRef, chartRef]);
    await forceGC(weak);
    expect(
      refs.map(({ viewRef, chartRef }) => ({
        view: viewRef.deref() === undefined,
        chart: chartRef.deref() === undefined,
      })),
      "deleted detector view/chart retained",
    ).toEqual(refs.map(() => ({ view: true, chart: true })));
    // The scene outlives the deleted detectors, as in the running sim.
    expect(scene.getAllElements().length).toBe(1);
    scene.dispose();
  });
});

// ── Ray canvas: unlinks from the long-lived view options ─────────────────────
// RayTracingCommonView builds one RayPropagationView per screen; the canvas lazy-links three
// ViewOptionsModel Properties and must unlink them on dispose.
describeDisposalLeaks([
  {
    name: "RayPropagationView",
    create: () => new RayPropagationView(new Bounds2(0, 0, 800, 600), rayCanvasMvt, viewOptions),
    keepAlive: () => [viewOptions],
  },
]);

it("RayPropagationView: view-option listener counts return to baseline", () => {
  const props = [
    viewOptions.rayArrowsVisibleProperty,
    viewOptions.rayStubsEnabledProperty,
    viewOptions.rayStubLengthPxProperty,
  ];
  const before = props.map(listenerCount);
  const canvas = new RayPropagationView(new Bounds2(0, 0, 800, 600), rayCanvasMvt, viewOptions);
  expect(props.map(listenerCount)).toEqual(before.map((n) => n + 1));
  canvas.dispose();
  expect(props.map(listenerCount)).toEqual(before);
});
