/**
 * BeamSource.ts
 *
 * A perfectly parallel beam of light, defined by a segment perpendicular to
 * the beam direction. Emits multiple parallel rays evenly distributed along
 * the segment.
 */

import { dotRandom, roundSymmetric } from "scenerystack/dot";
import { DEFAULT_BEAM_BRIGHTNESS } from "../../../OpticsLabConstants.js";
import { ELEMENT_TYPE_BEAM } from "../../../OpticsLabIdentifiers.js";

import type { Bounds, Point } from "../optics/Geometry.js";
import { distance, normalize, point, pointsBounds, subtract } from "../optics/Geometry.js";
import { BEAM_RAY_DENSITY_SCALE, BRIGHTNESS_CONTINUOUS_THRESHOLD } from "../optics/OpticsConstants.js";
import type { SimulationRay, ViewMode } from "../optics/OpticsTypes.js";
import { BaseLightSource } from "./BaseLightSource.js";
import { GREEN_WAVELENGTH } from "./LightSourceConstants.js";

export class BeamSource extends BaseLightSource {
  public readonly type = ELEMENT_TYPE_BEAM;

  /** First endpoint of the segment perpendicular to beam direction. */
  public p1: Point;
  /** Second endpoint of the segment perpendicular to beam direction. */
  public p2: Point;

  public constructor(p1: Point, p2: Point, brightness = DEFAULT_BEAM_BRIGHTNESS, wavelength = GREEN_WAVELENGTH) {
    super(brightness, wavelength);
    this.p1 = p1;
    this.p2 = p2;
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
    const b = Math.min(this.normalizeBrightness(rayDensity), 1);

    const rays: SimulationRay[] = [];

    let idx = 0;
    for (let i = 0.5; i <= n; i++) {
      const jitterFrac = jitter ? dotRandom.nextDouble() - 0.5 : 0;
      const x = this.p1.x + (i + jitterFrac) * stepX;
      const y = this.p1.y + (i + jitterFrac) * stepY;
      const dir = normalize(subtract(point(x + Math.sin(normal), y + Math.cos(normal)), point(x, y)));
      // sourceId/rayIndex let the tracer group this beam's rays separately from
      // other sources during image detection (rays without a sourceId all pool
      // into one shared group, producing spurious cross-source image markers).
      rays.push(this.makeRay(point(x, y), dir, b, i === 0.5, this.id, idx));
      idx++;
    }

    return rays;
  }

  public serialize(): Record<string, unknown> {
    return {
      type: this.type,
      p1: this.p1,
      p2: this.p2,
      brightness: this.brightness,
      wavelength: this.wavelength,
    };
  }
}
