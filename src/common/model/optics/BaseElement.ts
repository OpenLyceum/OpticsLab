/**
 * BaseElement.ts
 *
 * Abstract base class for all optical elements in the scene.
 * Provides a unique ID, serialization skeleton, and default no-op
 * implementations for the OpticalElement interface.
 */

import type { Bounds, Point } from "./Geometry.js";
import type {
  ElementCategory,
  IntersectionResult,
  OpticalElement,
  RayCallConfig,
  RayInteractionResult,
  SimulationRay,
  ViewMode,
} from "./OpticsTypes.js";

let nextElementId = 1;

/** A path vertex kept by identity, because views hold references to the vertices. */
type VertexState = { readonly vertex: Point; readonly x: number; readonly y: number };

/** The editable state of an element at one moment, for undo and redo. */
export type ElementSnapshot = ReadonlyMap<string, number | boolean | Point | readonly VertexState[]>;

function isPoint(value: unknown): value is Point {
  return (
    typeof value === "object" &&
    value !== null &&
    "x" in value &&
    "y" in value &&
    typeof value.x === "number" &&
    typeof value.y === "number"
  );
}

/** Whether two snapshots of the same element describe the same state. */
export function snapshotsEqual(a: ElementSnapshot, b: ElementSnapshot): boolean {
  // Vertices compare by position: each entry also lists the live vertex, which both snapshots share.
  const toComparable = (snapshot: ElementSnapshot): string =>
    JSON.stringify(
      [...snapshot].map(([key, value]) => [key, Array.isArray(value) ? value.map(({ x, y }) => [x, y]) : value]),
    );
  return toComparable(a) === toComparable(b);
}

export abstract class BaseElement implements OpticalElement {
  private _id: string;
  public get id(): string {
    return this._id;
  }
  public abstract readonly type: string;
  public abstract readonly category: ElementCategory;

  protected constructor() {
    this._id = `element-${nextElementId++}`;
  }

  emitRays(_rayDensity: number, _mode: ViewMode): SimulationRay[] {
    return [];
  }

  checkRayIntersection(_ray: SimulationRay): IntersectionResult | null {
    return null;
  }

  onRayIncident(_ray: SimulationRay, _intersection: IntersectionResult, _config?: RayCallConfig): RayInteractionResult {
    return { isAbsorbed: true };
  }

  abstract serialize(): Record<string, unknown>;

  /**
   * Compute the axis-aligned bounding box of this element's geometry.
   * Used by the spatial index in the ray tracer for efficient intersection culling.
   */
  abstract getBounds(): Bounds;

  /**
   * Restore a stable id when deserializing from JSON or PhET-iO state (ids are normally assigned in the constructor).
   */
  public reassignIdForDeserialization(id: string): void {
    this._id = id;
    const match = /^element-(\d+)$/.exec(id);
    if (match) {
      const restoredSequence = Number(match[1]);
      if (Number.isSafeInteger(restoredSequence)) {
        nextElementId = Math.max(nextElementId, restoredSequence + 1);
      }
    }
  }

  /** Names of settable accessors to include in snapshots, for state held outside the element's own fields. */
  protected get editableAccessors(): readonly string[] {
    return [];
  }

  /** Names of own numeric fields that are measurements rather than editable state. */
  protected get measurementFields(): readonly string[] {
    return [];
  }

  /** Record every number, flag, point and path vertex that a user can edit. */
  public captureState(): ElementSnapshot {
    const snapshot = new Map<string, number | boolean | Point | readonly VertexState[]>();
    const keys = [...Object.keys(this), ...this.editableAccessors];
    for (const key of keys.filter((name) => !this.measurementFields.includes(name))) {
      const value: unknown = Reflect.get(this, key);
      if (typeof value === "number" || typeof value === "boolean") {
        snapshot.set(key, value);
      } else if (isPoint(value)) {
        snapshot.set(key, { x: value.x, y: value.y });
      } else if (Array.isArray(value) && value.length > 0 && value.every(isPoint)) {
        snapshot.set(
          key,
          value.map((vertex) => ({ vertex, x: vertex.x, y: vertex.y })),
        );
      }
    }
    return snapshot;
  }

  /** Put the element back into a state recorded by captureState(). Views must be rebuilt afterwards. */
  public restoreState(snapshot: ElementSnapshot): void {
    for (const [key, value] of snapshot) {
      if (typeof value !== "object") {
        Reflect.set(this, key, value);
      } else if (isPoint(value)) {
        Reflect.set(this, key, { x: value.x, y: value.y });
      } else {
        const vertices = value.map(({ vertex, x, y }) => Object.assign(vertex, { x, y }));
        const path: unknown = Reflect.get(this, key);
        if (Array.isArray(path)) {
          path.splice(0, path.length, ...vertices);
        }
      }
    }
  }

  /**
   * Release any resources held by this element to prevent memory leaks.
   * Subclasses with internal state (e.g. hit arrays) should override this
   * and call super.dispose().
   */
  dispose(): void {
    // Default: nothing to clean up in the base class.
  }
}
