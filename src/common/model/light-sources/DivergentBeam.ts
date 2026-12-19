/**
 * DivergentBeam.ts
 *
 * A divergent beam of light, defined by a segment perpendicular to the
 * nominal beam direction. Emits multiple rays from each point along the
 * segment within a finite divergence half-angle.
 */

import { dotRandom, roundSymmetric } from "scenerystack/dot";
import { DEFAULT_BEAM_BRIGHTNESS, DIVERGENT_BEAM_DEFAULT_EMIS_ANGLE_DEG } from "../../../OpticsLabConstants.js";
import { ELEMENT_TYPE_DIVERGENT_BEAM } from "../../../OpticsLabIdentifiers.js";
import type { Bounds, Point } from "../optics/Geometry.js";
import { distance, normalize, point, pointsBounds, subtract } from "../optics/Geometry.js";
import {
  BEAM_RAY_DENSITY_SCALE,
  BRIGHTNESS_CONTINUOUS_THRESHOLD,
  RAY_DENSITY_SCALE,
} from "../optics/OpticsConstants.js";
import type { SimulationRay, ViewMode } from "../optics/OpticsTypes.js";
import { BaseLightSource } from "./BaseLightSource.js";
import { GREEN_WAVELENGTH } from "./LightSourceConstants.js";

export class DivergentBeam extends BaseLightSource {
  public readonly type = ELEMENT_TYPE_DIVERGENT_BEAM;

  /** First endpoint of the segment perpendicular to beam direction. */
  public p1: Point;
  /** Second endpoint of the segment perpendicular to beam direction. */
  public p2: Point;
  /** Divergence half-angle in degrees (must be > 0). */
  public emisAngle: number;

  public constructor(
    p1: Point,
    p2: Point,
    brightness = DEFAULT_BEAM_BRIGHTNESS,
    wavelength = GREEN_WAVELENGTH,
    emisAngle = DIVERGENT_BEAM_DEFAULT_EMIS_ANGLE_DEG,
  ) {
    super(brightness, wavelength);
    this.p1 = p1;
    this.p2 = p2;
    this.emisAngle = emisAngle;
  }

  public getBounds(): Bounds {
    return pointsBounds([this.p1, this.p2]);
  }

  public override emitRays(rayDensity: number, _mode: ViewMode, jitter = false): SimulationRay[] {
    const segLen = distance(this.p1, this.p2);
    if (segLen < 1e-10) {
      return [];
    }

    const maxN = Math.max(1, roundSymmetric(segLen * rayDensity * BEAM_RAY_DENSITY_SCALE));
    const isContinuous = this.brightness >= BRIGHTNESS_CONTINUOUS_THRESHOLD;
    const n = isContinuous
      ? maxN
      : Math.max(1, roundSymmetric((this.brightness / BRIGHTNESS_CONTINUOUS_THRESHOLD) * maxN));
    const stepX = (this.p2.x - this.p1.x) / n;
    const stepY = (this.p2.y - this.p1.y) / n;
    const normal = Math.atan2(stepX, stepY) + Math.PI / 2.0;
    const halfAngle = (this.emisAngle / 180) * Math.PI;
    const angularStep = (Math.PI * 2) / Math.max(1, Math.floor(rayDensity * RAY_DENSITY_SCALE));
    const numAngledRays = 1 + Math.max(0, Math.ceil(halfAngle / angularStep) - 1) * 2;
    const brightnessFactor = 1.0 / numAngledRays;
    const b = Math.min(this.normalizeBrightness(rayDensity) * brightnessFactor, 1);

    const rays: SimulationRay[] = [];

    // sourceId/rayIndex let the tracer group this beam's rays separately from
    // other sources during image detection (rays without a sourceId all pool
    // into one shared group, producing spurious cross-source image markers).
    let idx = 0;
    for (let i = 0.5; i <= n; i++) {
      const jitterFrac = jitter ? dotRandom.nextDouble() - 0.5 : 0;
      const x = this.p1.x + (i + jitterFrac) * stepX;
      const y = this.p1.y + (i + jitterFrac) * stepY;

      rays.push(this.createRay(x, y, normal, 0, i === 0.5, b, idx++));

      for (let angle = angularStep; angle < halfAngle; angle += angularStep) {
        rays.push(this.createRay(x, y, normal, angle, false, b, idx++));
        rays.push(this.createRay(x, y, normal, -angle, false, b, idx++));
      }
    }

    return rays;
  }

  private createRay(
    x: number,
    y: number,
    normalAngle: number,
    angle: number,
    gap: boolean,
    b: number,
    rayIndex: number,
  ): SimulationRay {
    const dir = normalize(
      subtract(point(x + Math.sin(normalAngle + angle), y + Math.cos(normalAngle + angle)), point(x, y)),
    );
    return this.makeRay(point(x, y), dir, b, gap, this.id, rayIndex);
  }

  public serialize(): Record<string, unknown> {
    return {
      type: this.type,
      p1: this.p1,
      p2: this.p2,
      brightness: this.brightness,
      wavelength: this.wavelength,
      emisAngle: this.emisAngle,
    };
  }
}
