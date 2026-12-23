import { distance, type Point, point, polygonCentroid } from "../optics/Geometry.js";
import { Glass, type GlassPathPoint } from "./Glass.js";

/** Vertices of a prism of the given size, centred on (cx, cy) in its default orientation. */
export type PrismVertices = (cx: number, cy: number, size: number) => GlassPathPoint[];

/**
 * Abstract base for prisms whose proportions are fixed, so that position, one size and a rotation
 * describe them completely. Size and rotation are read from the vertices, which the drag handles move
 * directly, so they always match the shape.
 */
export abstract class FixedShapePrism extends Glass {
  private readonly makeVertices: PrismVertices;

  protected constructor(
    makeVertices: PrismVertices,
    center: Point,
    size: number,
    refIndex: number,
    cauchyB: number,
    partialReflect: boolean,
  ) {
    super(makeVertices(center.x, center.y, size), refIndex, cauchyB, partialReflect);
    this.makeVertices = makeVertices;
  }

  /** First vertex relative to the centroid for a prism of unit size in the default orientation. */
  private getUnitVertex(): Point {
    return this.makeVertices(0, 0, 1)[0] as Point;
  }

  protected getSize(): number {
    return distance(polygonCentroid(this.path), this.path[0] as Point) / distance(point(0, 0), this.getUnitVertex());
  }

  /** Rotation from the default orientation, in radians (counterclockwise). */
  public get rotation(): number {
    const c = polygonCentroid(this.path);
    const v = this.path[0] as Point;
    const unit = this.getUnitVertex();
    return Math.atan2(v.y - c.y, v.x - c.x) - Math.atan2(unit.y, unit.x);
  }

  /** Resize about the centroid, keeping the rotation. */
  protected resize(newSize: number): void {
    this.placeVertices(newSize, this.rotation);
  }

  /** Rotate about the centroid to an absolute angle in radians. */
  public setRotation(angle: number): void {
    this.placeVertices(this.getSize(), angle);
  }

  private placeVertices(size: number, angle: number): void {
    const c = polygonCentroid(this.path);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.makeVertices(0, 0, size).forEach((v, i) => {
      const p = this.path[i];
      if (p) {
        p.x = c.x + v.x * cos - v.y * sin;
        p.y = c.y + v.x * sin + v.y * cos;
      }
    });
  }

  /** Serialized fields shared by every fixed-shape prism; subclasses add their size under its own name. */
  public override serialize(): Record<string, unknown> {
    const c = polygonCentroid(this.path);
    return { type: this.type, cx: c.x, cy: c.y, rotation: this.rotation, refIndex: this.refIndex };
  }
}
