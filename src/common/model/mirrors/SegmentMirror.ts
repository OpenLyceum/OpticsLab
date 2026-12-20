/**
 * SegmentMirror.ts
 *
 * A flat mirror defined by a line segment. Reflects rays according to the
 * law of reflection: angle of incidence = angle of reflection.
 */

import { ELEMENT_CATEGORY_MIRROR, ELEMENT_TYPE_SEGMENT_MIRROR } from "../../../OpticsLabIdentifiers.js";
import { BaseSegmentElement } from "../optics/BaseSegmentElement.js";
import type {
  ElementCategory,
  IntersectionResult,
  RayInteractionResult,
  SimulationRay,
} from "../optics/OpticsTypes.js";
import { specularReflection } from "./specularReflection.js";

export class SegmentMirror extends BaseSegmentElement {
  public readonly type = ELEMENT_TYPE_SEGMENT_MIRROR;
  public readonly category: ElementCategory = ELEMENT_CATEGORY_MIRROR;

  public override onRayIncident(
    ray: SimulationRay,
    intersection: IntersectionResult,
    _config?: unknown,
  ): RayInteractionResult {
    return specularReflection(ray, intersection);
  }

  public serialize(): Record<string, unknown> {
    return { type: this.type, p1: this.p1, p2: this.p2 };
  }
}
