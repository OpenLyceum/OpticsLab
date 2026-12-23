/**
 * LightSourceEditControls.ts
 *
 * Edit-panel control builders for light-source element types:
 * ArcLightSource, PointSourceElement, BeamSource, SingleRaySource.
 */

import { Range } from "scenerystack/dot";
import { StringManager } from "../../../i18n/StringManager.js";
import {
  BRIGHTNESS_CONTROL_DELTA,
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  DIVERGENCE_MAX_DEG,
  DIVERGENCE_MIN_DEG,
  EMISSION_ANGLE_MAX_DEG,
  EMISSION_ANGLE_MIN_DEG,
} from "../../../OpticsLabConstants.js";
import type { ArcLightSource } from "../../model/light-sources/ArcLightSource.js";
import type { BeamSource } from "../../model/light-sources/BeamSource.js";
import type { ContinuousSpectrumSource } from "../../model/light-sources/ContinuousSpectrumSource.js";
import type { DivergentBeam } from "../../model/light-sources/DivergentBeam.js";
import type { PointSourceElement } from "../../model/light-sources/PointSourceElement.js";
import type { SingleRaySource } from "../../model/light-sources/SingleRaySource.js";
import type { BaseElement } from "../../model/optics/BaseElement.js";
import {
  buildAngleControl,
  buildDirectionAngleAboutP1Control,
  buildEditControl,
  buildSegmentAngleControl,
  buildSegmentLengthControl,
  buildWavelengthControl,
  radiansToDegrees360,
} from "./EditControlHelpers.js";
import { type EditControl, type EditControlsResult, toEditControlsResult } from "./EditControlsResult.js";

function buildBrightnessControl(
  element: BaseElement & { brightness: number },
  triggerRebuild: () => void,
): EditControl {
  return buildEditControl({
    element,
    label: StringManager.getInstance().getControlStrings().brightnessStringProperty,
    range: new Range(BRIGHTNESS_MIN, BRIGHTNESS_MAX),
    delta: BRIGHTNESS_CONTROL_DELTA,
    read: () => element.brightness,
    write: (v) => {
      element.brightness = v;
    },
    triggerRebuild,
  });
}

function buildBeamHeightControl(element: BeamSource | DivergentBeam, triggerRebuild: () => void): EditControl {
  return buildSegmentLengthControl(element, triggerRebuild, {
    label: StringManager.getInstance().getControlStrings().heightStringProperty,
  });
}

export function buildArcLightSourceControls(element: ArcLightSource, triggerRebuild: () => void): EditControlsResult {
  return toEditControlsResult(
    buildBrightnessControl(element, triggerRebuild),
    buildAngleControl(
      element,
      () => radiansToDegrees360(element.direction),
      (deg) => {
        element.direction = deg * (Math.PI / 180);
      },
      triggerRebuild,
    ),
    buildEditControl({
      element,
      label: StringManager.getInstance().getControlStrings().emissionAngleStringProperty,
      range: new Range(EMISSION_ANGLE_MIN_DEG, EMISSION_ANGLE_MAX_DEG),
      delta: 1,
      read: () => element.emissionAngle * (180 / Math.PI),
      write: (v) => {
        element.emissionAngle = v * (Math.PI / 180);
      },
      triggerRebuild,
    }),
    buildWavelengthControl(element, triggerRebuild),
  );
}

export function buildPointSourceControls(element: PointSourceElement, triggerRebuild: () => void): EditControlsResult {
  return toEditControlsResult(
    buildBrightnessControl(element, triggerRebuild),
    buildWavelengthControl(element, triggerRebuild),
  );
}

export function buildBeamSourceControls(element: BeamSource, triggerRebuild: () => void): EditControlsResult {
  return toEditControlsResult(
    buildBrightnessControl(element, triggerRebuild),
    buildSegmentAngleControl(element, triggerRebuild),
    buildBeamHeightControl(element, triggerRebuild),
    buildWavelengthControl(element, triggerRebuild),
  );
}

export function buildDivergentBeamControls(element: DivergentBeam, triggerRebuild: () => void): EditControlsResult {
  return toEditControlsResult(
    buildBrightnessControl(element, triggerRebuild),
    buildSegmentAngleControl(element, triggerRebuild),
    buildEditControl({
      element,
      label: StringManager.getInstance().getControlStrings().divergenceStringProperty,
      range: new Range(DIVERGENCE_MIN_DEG, DIVERGENCE_MAX_DEG),
      delta: 1,
      read: () => element.emisAngle,
      write: (v) => {
        element.emisAngle = v;
      },
      triggerRebuild,
    }),
    buildBeamHeightControl(element, triggerRebuild),
    buildWavelengthControl(element, triggerRebuild),
  );
}

export function buildSingleRaySourceControls(element: SingleRaySource, triggerRebuild: () => void): EditControlsResult {
  return toEditControlsResult(
    buildBrightnessControl(element, triggerRebuild),
    buildDirectionAngleAboutP1Control(element, triggerRebuild),
    buildWavelengthControl(element, triggerRebuild),
  );
}

export function buildContinuousSpectrumSourceControls(
  element: ContinuousSpectrumSource,
  triggerRebuild: () => void,
): EditControlsResult {
  return toEditControlsResult(
    buildBrightnessControl(element, triggerRebuild),
    buildDirectionAngleAboutP1Control(element, triggerRebuild),
  );
}
