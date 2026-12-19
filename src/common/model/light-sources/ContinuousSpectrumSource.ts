/**
 * ContinuousSpectrumSource.ts
 *
 * A single-direction light source with a uniform continuous spectrum,
 * discretized into equal-energy rays at a fixed wavelength step.
 * Only meaningful when "Simulate Colors" is enabled.
 *
 * Control points:
 *   p1 – origin of the rays
 *   p2 – direction point (rays travel from p1 toward p2)
 *
 * Parameters:
 *   wavelengthMin  – minimum wavelength (nm)
 *   wavelengthStep – wavelength step between adjacent rays (nm)
 *   wavelengthMax  – maximum wavelength (nm)
 *   brightness     – total brightness shared equally across all wavelengths
 */

import {
  CONT_SPECTRUM_DEFAULT_BRIGHTNESS,
  CONT_SPECTRUM_DEFAULT_WL_MAX_NM,
  CONT_SPECTRUM_DEFAULT_WL_MIN_NM,
  CONT_SPECTRUM_DEFAULT_WL_STEP_NM,
} from "../../../OpticsLabConstants.js";
import { ELEMENT_TYPE_CONTINUOUS_SPECTRUM_SOURCE } from "../../../OpticsLabIdentifiers.js";
import type { Bounds, Point } from "../optics/Geometry.js";
import { normalize, point, pointsBounds, subtract } from "../optics/Geometry.js";
import { BRIGHTNESS_NORMALIZE, POLARIZATION_SPLIT } from "../optics/OpticsConstants.js";
import type { SimulationRay, ViewMode } from "../optics/OpticsTypes.js";
import { BaseLightSource } from "./BaseLightSource.js";

/**
 * ContinuousSpectrumSource emits a fan of rays spanning a wavelength range.
 * It extends BaseLightSource so that `element instanceof BaseLightSource` holds
 * for this element type. The inherited `wavelength` property (single wavelength)
 * is not used for ray emission; `wavelengthMin/Step/Max` define the spectrum.
 */
export class ContinuousSpectrumSource extends BaseLightSource {
  public readonly type = ELEMENT_TYPE_CONTINUOUS_SPECTRUM_SOURCE;

  /** Origin of all emitted rays. */
  public p1: Point;
  /** Direction point – rays travel from p1 toward p2. */
  public p2: Point;

  public wavelengthMin: number;
  public wavelengthStep: number;
  public wavelengthMax: number;

  public constructor(
    p1: Point,
    p2: Point,
    wavelengthMin = CONT_SPECTRUM_DEFAULT_WL_MIN_NM,
    wavelengthStep = CONT_SPECTRUM_DEFAULT_WL_STEP_NM,
    wavelengthMax = CONT_SPECTRUM_DEFAULT_WL_MAX_NM,
    brightness = CONT_SPECTRUM_DEFAULT_BRIGHTNESS,
  ) {
    // Pass brightness to BaseLightSource; wavelength defaults to GREEN (unused here).
    super(brightness);
    this.p1 = p1;
    this.p2 = p2;
    this.wavelengthMin = wavelengthMin;
    this.wavelengthStep = wavelengthStep;
    this.wavelengthMax = wavelengthMax;
  }

  public getBounds(): Bounds {
    return pointsBounds([this.p1, this.p2]);
  }

  public override emitRays(_rayDensity: number, _mode: ViewMode): SimulationRay[] {
    const step = Math.max(1, this.wavelengthStep);
    const wavelengths: number[] = [];
    for (let wl = this.wavelengthMin; wl <= this.wavelengthMax + 1e-9; wl += step) {
      wavelengths.push(wl);
    }
    if (wavelengths.length === 0) {
      return [];
    }

    const dir = normalize(subtract(this.p2, this.p1));
    // Each wavelength ray carries the full per-ray brightness, matching the
    // convention of all other sources (PointSource, SingleRay, etc.).
    const b = this.brightness / BRIGHTNESS_NORMALIZE;

    const rays: SimulationRay[] = [];
    let first = true;
    let idx = 0;
    for (const wavelength of wavelengths) {
      rays.push({
        origin: point(this.p1.x, this.p1.y),
        direction: dir,
        brightnessS: b * POLARIZATION_SPLIT,
        brightnessP: b * POLARIZATION_SPLIT,
        gap: first,
        isNew: true,
        wavelength,
        spectrumAdditiveBlend: true,
        sourceId: this.id,
        rayIndex: idx,
      });
      first = false;
      idx++;
    }

    return rays;
  }

  public serialize(): Record<string, unknown> {
    return {
      type: this.type,
      p1: this.p1,
      p2: this.p2,
      wavelengthMin: this.wavelengthMin,
      wavelengthStep: this.wavelengthStep,
      wavelengthMax: this.wavelengthMax,
      brightness: this.brightness,
    };
  }
}
