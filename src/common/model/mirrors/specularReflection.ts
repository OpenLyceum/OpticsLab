/**
 * specularReflection.ts
 *
 * The law of reflection shared by every ideal mirror surface (flat, arc, parabolic):
 * the outgoing direction is the incident direction mirrored about the surface normal,
 * with brightness and wavelength unchanged.
 */

import { dot, normalize, point } from "../optics/Geometry.js";
import type { IntersectionResult, RayInteractionResult, SimulationRay } from "../optics/OpticsTypes.js";

export function specularReflection(ray: SimulationRay, intersection: IntersectionResult): RayInteractionResult {
  const n = intersection.normal;
  const d = ray.direction;
  const dn = dot(d, n);
  return {
    isAbsorbed: false,
    outgoingRay: {
      origin: intersection.point,
      direction: normalize(point(d.x - 2 * dn * n.x, d.y - 2 * dn * n.y)),
      brightnessS: ray.brightnessS,
      brightnessP: ray.brightnessP,
      gap: false,
      isNew: false,
      wavelength: ray.wavelength,
    },
  };
}
