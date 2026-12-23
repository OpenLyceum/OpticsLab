/**
 * BaseGlass.ts
 *
 * Abstract base class for all glass elements. Provides common refractive
 * properties (refIndex, cauchyB, partialReflect) and the core refraction
 * computation (Snell's law vector form + Fresnel equations). Follows the
 * architecture of ../Baseline/OpticsLab/ray-optics/src/core/sceneObjs/BaseGlass.js.
 */

import {
  CAUCHY_WAVELENGTH_FACTOR,
  DEFAULT_CAUCHY_B,
  DEFAULT_REFRACTIVE_INDEX,
  REFRACTIVE_INDEX_REFERENCE_WAVELENGTH_NM,
} from "../../../OpticsLabConstants.js";
import { ELEMENT_CATEGORY_GLASS } from "../../../OpticsLabIdentifiers.js";
import { BaseElement } from "../optics/BaseElement.js";
import { incidentMediumPoint, normalFacingRay, type Point, point } from "../optics/Geometry.js";
import { FRESNEL_REFLECTION_THRESHOLD } from "../optics/OpticsConstants.js";
import type {
  ElementCategory,
  IntersectionResult,
  RayCallConfig,
  RayInteractionResult,
  SimulationRay,
} from "../optics/OpticsTypes.js";

/**
 * Index at a wavelength (nm) for glass whose nominal index applies at the reference wavelength.
 * The Cauchy term scales with n − 1, i.e. every glass has the same Abbe number, so an element with
 * n = 1 behaves exactly like air. Without a wavelength the nominal index is returned.
 */
export function dispersedIndex(nominalIndex: number, cauchyB: number, wavelengthNm: number | undefined): number {
  if (wavelengthNm === undefined) {
    return nominalIndex;
  }
  const strength = (cauchyB * Math.max(0, nominalIndex - 1)) / (DEFAULT_REFRACTIVE_INDEX - 1);
  const inverseSquare = (nm: number): number => 1 / (nm * nm * CAUCHY_WAVELENGTH_FACTOR);
  return (
    nominalIndex + strength * (inverseSquare(wavelengthNm) - inverseSquare(REFRACTIVE_INDEX_REFERENCE_WAVELENGTH_NM))
  );
}

export abstract class BaseGlass extends BaseElement {
  public readonly category: ElementCategory = ELEMENT_CATEGORY_GLASS;

  private _refIndex: number;
  public cauchyB: number;
  public partialReflect: boolean;

  public get refIndex(): number {
    return this._refIndex;
  }
  public set refIndex(v: number) {
    if (v === 0) {
      throw new Error(`refIndex must not be zero (would cause division by zero in Snell's law)`);
    }
    this._refIndex = v;
  }

  protected constructor(refIndex = DEFAULT_REFRACTIVE_INDEX, cauchyB = DEFAULT_CAUCHY_B, partialReflect = true) {
    super();
    this._refIndex = DEFAULT_REFRACTIVE_INDEX; // temporary; overwritten by setter below
    this.refIndex = refIndex; // use setter to enforce invariant (no zero)
    this.cauchyB = cauchyB;
    this.partialReflect = partialReflect;
  }

  /**
   * Effective refractive index at a surface point, accounting for Cauchy
   * dispersion when the ray has a wavelength.
   */
  public getRefIndexAt(_point: Point | null, ray: SimulationRay): number {
    return dispersedIndex(this.refIndex, this.cauchyB, ray.wavelength);
  }

  /** Index of the medium just outside this element's surface. Air unless a subclass is embedded in glass. */
  protected getSurroundingIndex(_ray: SimulationRay): number {
    return 1;
  }

  /** The ratio n_incident / n_transmitted contributed by crossing this element's surface at `hit`. */
  private getIndexRatio(ray: SimulationRay, hit: IntersectionResult): number {
    const ratio = this.getRefIndexAt(hit.point, ray) / this.getSurroundingIndex(ray);
    return this.getIncidentType(ray, hit.point) === 1 ? ratio : 1 / ratio;
  }

  /**
   * Refract at the hit surface together with every glass surface touching it there. Leaving one piece
   * (ratio n₁/1) and entering the next (1/n₂) multiply to n₁/n₂, the ratio of a cemented interface.
   */
  public override onRayIncident(
    ray: SimulationRay,
    intersection: IntersectionResult,
    config?: RayCallConfig,
  ): RayInteractionResult {
    let indexRatio = 1;
    for (const hit of [intersection, ...(intersection.coincidentGlassHits ?? [])]) {
      if ((config?.lensRimBlockingEnabled ?? false) && hit.hitOnApertureEdge) {
        return { isAbsorbed: true };
      }
      if (hit.element instanceof BaseGlass) {
        indexRatio *= hit.element.getIndexRatio(ray, hit);
      }
    }
    const normal = normalFacingRay(intersection.normal, ray.direction);
    return this.refractRay(ray, intersection.point, normal, indexRatio, config?.partialReflectionEnabled ?? true);
  }

  /**
   * Core refraction at a glass surface using the Snell's law vector form.
   * Handles total internal reflection, partial Fresnel reflection, and
   * negative refractive indices.
   *
   * @param ray - Incident ray.
   * @param incidentPoint - Point of incidence on the surface.
   * @param normal - Surface normal at incidence (must face the incoming ray so
   *   that cos θ_i = −n̂·d̂ > 0).
   * @param refractiveRatio - The ratio n_incident / n_transmitted.
   *   NOTE: this is a single collapsed ratio, NOT the individual n1 and n2
   *   indices.  The Fresnel formulas below are expressed in terms of this ratio
   *   (with the transmitted medium implicitly treated as n=1 after dividing).
   *   Do NOT replace these formulas with the two-index form from
   *   Geometry.fresnelReflectance(cosI, n1, n2) without re-expanding the ratio
   *   first — those two implementations use different conventions and will
   *   produce different results if naively substituted.
   */
  protected refractRay(
    ray: SimulationRay,
    incidentPoint: Point,
    normal: Point,
    refractiveRatio: number,
    partialReflectionEnabled = true,
  ): RayInteractionResult {
    let modNeg = false;
    let n1 = refractiveRatio;
    if (n1 < 0) {
      n1 = -n1;
      modNeg = true;
    }

    const normalLen = Math.sqrt(normal.x * normal.x + normal.y * normal.y);
    const nx = normal.x / normalLen;
    const ny = normal.y / normalLen;

    const d = ray.direction;
    const dLen = Math.sqrt(d.x * d.x + d.y * d.y);
    const dx = d.x / dLen;
    const dy = d.y / dLen;

    const cos1 = -(nx * dx + ny * dy);
    const sq1 = 1 - n1 * n1 * (1 - cos1 * cos1);

    if (sq1 < 0) {
      // Total internal reflection: reflect about the surface normal.
      const reflVecX = dx + 2 * cos1 * nx;
      const reflVecY = dy + 2 * cos1 * ny;
      const reflLen = Math.sqrt(reflVecX * reflVecX + reflVecY * reflVecY);
      if (reflLen < 1e-12) {
        // Degenerate: ray exactly along normal at grazing TIR — absorb rather
        // than propagate a zero-direction ray that would corrupt downstream math.
        return { isAbsorbed: true, truncation: ray.brightnessS + ray.brightnessP };
      }
      const reflDir = point(reflVecX / reflLen, reflVecY / reflLen);
      return {
        isAbsorbed: false,
        outgoingRay: {
          origin: incidentPoint,
          direction: reflDir,
          brightnessS: ray.brightnessS,
          brightnessP: ray.brightnessP,
          gap: false,
          isNew: false,
          wavelength: ray.wavelength,
        },
      };
    }

    let cos2 = Math.sqrt(sq1);

    let Rs = 0;
    let Rp = 0;
    if (this.partialReflect && partialReflectionEnabled) {
      Rs = ((n1 * cos1 - cos2) / (n1 * cos1 + cos2)) ** 2;
      Rp = ((n1 * cos2 - cos1) / (n1 * cos2 + cos1)) ** 2;
    }

    const newRays: SimulationRay[] = [];
    let truncation = 0;

    const reflVecX2 = dx + 2 * cos1 * nx;
    const reflVecY2 = dy + 2 * cos1 * ny;
    const reflLen2 = Math.sqrt(reflVecX2 * reflVecX2 + reflVecY2 * reflVecY2);
    const reflDir = reflLen2 < 1e-12 ? point(nx, ny) : point(reflVecX2 / reflLen2, reflVecY2 / reflLen2);
    const reflBrightS = ray.brightnessS * Rs;
    const reflBrightP = ray.brightnessP * Rp;
    if (reflBrightS + reflBrightP > FRESNEL_REFLECTION_THRESHOLD) {
      newRays.push({
        origin: incidentPoint,
        direction: reflDir,
        brightnessS: reflBrightS,
        brightnessP: reflBrightP,
        gap: true,
        isNew: false,
        wavelength: ray.wavelength,
      });
    } else {
      truncation += reflBrightS + reflBrightP;
    }

    if (modNeg) {
      n1 = -n1;
      cos2 = Math.cos(2 * Math.PI - Math.acos(cos2));
    }

    const refrVecX = n1 * dx + (n1 * cos1 - cos2) * nx;
    const refrVecY = n1 * dy + (n1 * cos1 - cos2) * ny;
    const refrLen = Math.sqrt(refrVecX * refrVecX + refrVecY * refrVecY);
    if (refrLen < 1e-12) {
      // Degenerate refracted direction — absorb rather than propagate a
      // zero-direction ray that would silently corrupt downstream geometry.
      const totalTrunc = truncation + ray.brightnessS * (1 - Rs) + ray.brightnessP * (1 - Rp);
      const absResult: RayInteractionResult = { isAbsorbed: true, truncation: totalTrunc };
      if (newRays.length > 0) {
        absResult.newRays = newRays;
      }
      return absResult;
    }
    const refrDir = point(refrVecX / refrLen, refrVecY / refrLen);
    const refrBrightS = ray.brightnessS * (1 - Rs);
    const refrBrightP = ray.brightnessP * (1 - Rp);

    if (refrBrightS + refrBrightP > 0) {
      const result: RayInteractionResult = {
        isAbsorbed: false,
        outgoingRay: {
          origin: incidentPoint,
          direction: refrDir,
          brightnessS: refrBrightS,
          brightnessP: refrBrightP,
          gap: false,
          isNew: false,
          wavelength: ray.wavelength,
        },
      };
      if (newRays.length > 0) {
        result.newRays = newRays;
      }
      if (truncation > 0) {
        result.truncation = truncation;
      }
      return result;
    }

    const absResult: RayInteractionResult = {
      isAbsorbed: true,
      truncation: truncation + refrBrightS + refrBrightP,
    };
    if (newRays.length > 0) {
      absResult.newRays = newRays;
    }
    return absResult;
  }

  /**
   * Point in the medium the ray is crossing on its way to `surfacePoint`.
   * The ray origin sits on the previous surface after a refraction, so an
   * inside/outside test there treats the exit as another entrance.
   */
  protected incidentSample(ray: SimulationRay, surfacePoint: Point): Point {
    return incidentMediumPoint(ray.origin, surfacePoint);
  }

  /**
   * Whether the ray arrives at `surfacePoint` from inside the glass.
   * Implementations must classify {@link incidentSample}, not `ray.origin`.
   * @returns 1 (inside→outside) or -1 (outside→inside)
   */
  public abstract getIncidentType(ray: SimulationRay, surfacePoint: Point): number;
}
