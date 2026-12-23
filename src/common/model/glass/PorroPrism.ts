import {
  DEFAULT_CAUCHY_B,
  DEFAULT_REFRACTIVE_INDEX,
  PORRO_PRISM_DEFAULT_LEG_LENGTH_M,
} from "../../../OpticsLabConstants.js";
import { ELEMENT_TYPE_PORRO_PRISM } from "../../../OpticsLabIdentifiers.js";
import type { Point } from "../optics/Geometry.js";
import { FixedShapePrism } from "./FixedShapePrism.js";
import type { GlassPathPoint } from "./Glass.js";

// Porro prism: right-angle (45-45-90) isosceles prism oriented with its
// hypotenuse as the left (entry) face. The 90° corner points to the right.
// Centroid derivation: place hypotenuse midpoint at origin, half-hyp = L/√2.
// 90° vertex at (L/√2, 0); centroid at (L/(3√2), 0).
// Shift left by L/(3√2) to centre at cx,cy.
// s = L/√2 = altitude from the 90° vertex to the hypotenuse = half-hypotenuse.
// offset = s/3 = L/(3√2); centroid check: (-s/3 - s/3 + 2s/3)/3 = 0 ✓
// Right-angle check: vec(right→top)=(-s,s), vec(right→bottom)=(-s,-s); dot = s²-s² = 0 ✓
function makeVertices(cx: number, cy: number, legLength: number): GlassPathPoint[] {
  const s = legLength / Math.SQRT2; // half-hypotenuse = altitude from 90° vertex
  const offset = s / 3; // = L/(3√2): centroid shift from hypotenuse midpoint
  return [
    { x: cx - offset, y: cy + s }, // 45° top
    { x: cx - offset, y: cy - s }, // 45° bottom
    { x: cx + 2 * offset, y: cy }, // 90° right
  ];
}

export class PorroPrism extends FixedShapePrism {
  public override readonly type: string = ELEMENT_TYPE_PORRO_PRISM;

  public get legLength(): number {
    return this.getSize();
  }

  public constructor(
    center: Point,
    legLength = PORRO_PRISM_DEFAULT_LEG_LENGTH_M,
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
