import {
  DEFAULT_CAUCHY_B,
  DEFAULT_REFRACTIVE_INDEX,
  EQUILATERAL_PRISM_DEFAULT_SIZE_M,
} from "../../../OpticsLabConstants.js";
import { ELEMENT_TYPE_EQUILATERAL_PRISM } from "../../../OpticsLabIdentifiers.js";
import type { Point } from "../optics/Geometry.js";
import { FixedShapePrism } from "./FixedShapePrism.js";
import type { GlassPathPoint } from "./Glass.js";

const SIN_60 = Math.sin(Math.PI / 3);

function makeVertices(cx: number, cy: number, size: number): GlassPathPoint[] {
  return [
    { x: cx, y: cy + size },
    { x: cx - size * SIN_60, y: cy - size * 0.5 },
    { x: cx + size * SIN_60, y: cy - size * 0.5 },
  ];
}

export class EquilateralPrism extends FixedShapePrism {
  public override readonly type: string = ELEMENT_TYPE_EQUILATERAL_PRISM;

  public get size(): number {
    return this.getSize();
  }

  public constructor(
    center: Point,
    size = EQUILATERAL_PRISM_DEFAULT_SIZE_M,
    refIndex = DEFAULT_REFRACTIVE_INDEX,
    cauchyB = DEFAULT_CAUCHY_B,
    partialReflect = true,
  ) {
    super(makeVertices, center, size, refIndex, cauchyB, partialReflect);
  }

  /** Resize the prism about its centroid, keeping its orientation. */
  public setSize(size: number): void {
    this.resize(size);
  }

  public override serialize(): Record<string, unknown> {
    return { ...super.serialize(), size: this.size };
  }
}
