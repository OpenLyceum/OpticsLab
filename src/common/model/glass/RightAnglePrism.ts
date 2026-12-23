import {
  DEFAULT_CAUCHY_B,
  DEFAULT_REFRACTIVE_INDEX,
  RIGHT_ANGLE_PRISM_DEFAULT_LEG_LENGTH_M,
} from "../../../OpticsLabConstants.js";
import { ELEMENT_TYPE_RIGHT_ANGLE_PRISM } from "../../../OpticsLabIdentifiers.js";
import type { Point } from "../optics/Geometry.js";
import { FixedShapePrism } from "./FixedShapePrism.js";
import type { GlassPathPoint } from "./Glass.js";

function makeVertices(cx: number, cy: number, legLength: number): GlassPathPoint[] {
  const L = legLength;
  return [
    { x: cx - L / 3, y: cy - L / 3 }, // 90° corner
    { x: cx + (2 * L) / 3, y: cy - L / 3 }, // 45° corner
    { x: cx - L / 3, y: cy + (2 * L) / 3 }, // 45° corner
  ];
}

export class RightAnglePrism extends FixedShapePrism {
  public override readonly type: string = ELEMENT_TYPE_RIGHT_ANGLE_PRISM;

  public get legLength(): number {
    return this.getSize();
  }

  public constructor(
    center: Point,
    legLength = RIGHT_ANGLE_PRISM_DEFAULT_LEG_LENGTH_M,
    refIndex = DEFAULT_REFRACTIVE_INDEX,
    cauchyB = DEFAULT_CAUCHY_B,
    partialReflect = true,
  ) {
    super(makeVertices, center, legLength, refIndex, cauchyB, partialReflect);
  }

  /** Resize the prism about its centroid, keeping its orientation. */
  public setLegLength(legLength: number): void {
    this.resize(legLength);
  }

  public override serialize(): Record<string, unknown> {
    return { ...super.serialize(), legLength: this.legLength };
  }
}
