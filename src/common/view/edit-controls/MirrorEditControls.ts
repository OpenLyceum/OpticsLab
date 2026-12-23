/**
 * MirrorEditControls.ts
 *
 * Edit-panel control builders for mirrors, gratings, detectors, segment
 * elements (SegmentMirror / LineBlocker / TrackElement), and BeamSplitter.
 */

import type { ReadOnlyProperty } from "scenerystack/axon";
import { Range, roundSymmetric } from "scenerystack/dot";
import { StringManager } from "../../../i18n/StringManager.js";
import {
  APERTURED_MIRROR_APERTURE_MAX_M,
  APERTURED_MIRROR_APERTURE_MIN_M,
  BEAM_SPLITTER_TRANSMIT_DELTA,
  BEAM_SPLITTER_TRANSMIT_MAX,
  BEAM_SPLITTER_TRANSMIT_MIN,
  DETECTOR_BINS_MAX,
  DETECTOR_BINS_MIN,
  FIBER_CORE_FRACTION_DELTA,
  FIBER_CORE_FRACTION_MAX,
  FIBER_CORE_FRACTION_MIN,
  FIBER_OPTIC_OUTER_RADIUS_MAX_M,
  FIBER_OPTIC_OUTER_RADIUS_MIN_M,
  GRATING_DUTY_CYCLE_DELTA,
  GRATING_DUTY_CYCLE_MAX,
  GRATING_DUTY_CYCLE_MIN,
  GRATING_LINES_DENSITY_MAX,
  GRATING_LINES_DENSITY_MIN,
  LINES_DENSITY_CONTROL_DELTA,
  REFRACTIVE_INDEX_DELTA,
  REFRACTIVE_INDEX_MAX,
  REFRACTIVE_INDEX_MIN,
} from "../../../OpticsLabConstants.js";
import type { ApertureElement } from "../../model/blockers/ApertureElement.js";
import type { LineBlocker } from "../../model/blockers/LineBlocker.js";
import type { DetectorElement } from "../../model/detectors/DetectorElement.js";
import type { FiberOpticElement } from "../../model/fiber/FiberOpticElement.js";
import type { ReflectionGrating } from "../../model/gratings/ReflectionGrating.js";
import type { TransmissionGrating } from "../../model/gratings/TransmissionGrating.js";
import type { TrackElement } from "../../model/guides/TrackElement.js";
import type { AperturedParabolicMirror } from "../../model/mirrors/AperturedParabolicMirror.js";
import type { ArcMirror } from "../../model/mirrors/ArcMirror.js";
import type { BeamSplitterElement } from "../../model/mirrors/BeamSplitterElement.js";
import type { IdealCurvedMirror } from "../../model/mirrors/IdealCurvedMirror.js";
import type { SegmentMirror } from "../../model/mirrors/SegmentMirror.js";
import {
  buildAngleControl,
  buildArcRadiusControl,
  buildEditControl,
  buildFocalLengthControl,
  buildSegmentAngleControl,
  buildSegmentLengthControl,
  rotateSegment,
  segmentAngleDeg,
  segmentLength,
} from "./EditControlHelpers.js";
import { type EditControl, type EditControlsResult, toEditControlsResult } from "./EditControlsResult.js";

export function buildArcMirrorControls(
  element: ArcMirror,
  triggerRebuild: () => void,
  useCurvatureDisplay: boolean,
): EditControlsResult {
  return toEditControlsResult(buildArcRadiusControl(element, triggerRebuild, useCurvatureDisplay));
}

export function buildIdealCurvedMirrorControls(
  element: IdealCurvedMirror,
  triggerRebuild: () => void,
): EditControlsResult {
  return toEditControlsResult(
    buildFocalLengthControl(element, triggerRebuild),
    buildSegmentLengthControl(element, triggerRebuild),
    buildSegmentAngleControl(element, triggerRebuild),
  );
}

export function buildAperturedMirrorControls(
  element: AperturedParabolicMirror,
  triggerRebuild: () => void,
): EditControlsResult {
  const controlStrings = StringManager.getInstance().getControlStrings();
  return toEditControlsResult(
    buildEditControl({
      element,
      label: controlStrings.apertureSizeStringProperty,
      range: new Range(APERTURED_MIRROR_APERTURE_MIN_M, APERTURED_MIRROR_APERTURE_MAX_M),
      delta: 0.01,
      read: () => element.apertureHalfWidth,
      write: (v) => {
        element.apertureHalfWidth = v;
      },
      triggerRebuild,
    }),
  );
}

export function buildDetectorControls(
  element: DetectorElement,
  triggerRebuild: () => void,
  useCurvatureDisplay = false,
): EditControlsResult {
  const controlStrings = StringManager.getInstance().getControlStrings();
  return toEditControlsResult(
    buildArcRadiusControl(element, triggerRebuild, useCurvatureDisplay),
    // The control point p3 stays where it is, so lengthening the chord flattens the arc.
    buildSegmentLengthControl(element, triggerRebuild),
    buildEditControl({
      element,
      label: controlStrings.binsStringProperty,
      range: new Range(DETECTOR_BINS_MIN, DETECTOR_BINS_MAX),
      delta: 1,
      read: () => element.numBins,
      write: (v) => {
        element.numBins = roundSymmetric(v);
        element.clearAcquisition();
      },
      triggerRebuild,
    }),
  );
}

export function buildSegmentControls(
  element: SegmentMirror | LineBlocker | TrackElement,
  triggerRebuild: () => void,
): EditControlsResult {
  return toEditControlsResult(
    buildSegmentLengthControl(element, triggerRebuild),
    buildSegmentAngleControl(element, triggerRebuild),
  );
}

export function buildApertureControls(element: ApertureElement, triggerRebuild: () => void): EditControlsResult {
  // Rotate the whole line while preserving the fractional positions of the gap edges (p3/p4) along it.
  const setAngle = (deg: number): void => {
    const { p1, p2, p3, p4 } = element;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const lenSq = segmentLength(p1, p2) ** 2;
    const t3 = lenSq > 1e-20 ? ((p3.x - p1.x) * dx + (p3.y - p1.y) * dy) / lenSq : 0.25;
    const t4 = lenSq > 1e-20 ? ((p4.x - p1.x) * dx + (p4.y - p1.y) * dy) / lenSq : 0.75;
    const rotated = rotateSegment(p1, p2, deg);
    const ndx = rotated.p2.x - rotated.p1.x;
    const ndy = rotated.p2.y - rotated.p1.y;
    element.p1 = rotated.p1;
    element.p2 = rotated.p2;
    element.p3 = { x: rotated.p1.x + t3 * ndx, y: rotated.p1.y + t3 * ndy };
    element.p4 = { x: rotated.p1.x + t4 * ndx, y: rotated.p1.y + t4 * ndy };
  };
  return toEditControlsResult(
    buildAngleControl(element, () => segmentAngleDeg(element.p1, element.p2), setAngle, triggerRebuild),
  );
}

export function buildGratingControls(
  element: TransmissionGrating | ReflectionGrating,
  triggerRebuild: () => void,
): EditControlsResult {
  const controlStrings = StringManager.getInstance().getControlStrings();
  return toEditControlsResult(
    buildEditControl({
      element,
      label: controlStrings.linesDensityStringProperty,
      range: new Range(GRATING_LINES_DENSITY_MIN, GRATING_LINES_DENSITY_MAX),
      delta: LINES_DENSITY_CONTROL_DELTA,
      read: () => element.linesDensity,
      write: (v) => {
        element.linesDensity = v;
      },
      triggerRebuild,
    }),
    buildEditControl({
      element,
      label: controlStrings.dutyCycleStringProperty,
      range: new Range(GRATING_DUTY_CYCLE_MIN, GRATING_DUTY_CYCLE_MAX),
      delta: GRATING_DUTY_CYCLE_DELTA,
      read: () => element.dutyCycle,
      write: (v) => {
        element.dutyCycle = v;
      },
      triggerRebuild,
    }),
    buildSegmentLengthControl(element, triggerRebuild),
  );
}

export function buildBeamSplitterControls(
  element: BeamSplitterElement,
  triggerRebuild: () => void,
): EditControlsResult {
  const controlStrings = StringManager.getInstance().getControlStrings();
  return toEditControlsResult(
    buildEditControl({
      element,
      label: controlStrings.transmissionRatioStringProperty,
      range: new Range(BEAM_SPLITTER_TRANSMIT_MIN, BEAM_SPLITTER_TRANSMIT_MAX),
      delta: BEAM_SPLITTER_TRANSMIT_DELTA,
      read: () => element.transRatio,
      write: (v) => {
        element.transRatio = v;
      },
      triggerRebuild,
    }),
  );
}

export function buildFiberOpticControls(element: FiberOpticElement, triggerRebuild: () => void): EditControlsResult {
  const controlStrings = StringManager.getInstance().getControlStrings();
  const buildIndexControl = (key: "refIndex" | "coreRefIndex", label: ReadOnlyProperty<string>): EditControl =>
    buildEditControl({
      element,
      label,
      range: new Range(REFRACTIVE_INDEX_MIN, REFRACTIVE_INDEX_MAX),
      delta: REFRACTIVE_INDEX_DELTA,
      read: () => element[key],
      write: (v) => {
        element[key] = v;
      },
      triggerRebuild,
    });
  return toEditControlsResult(
    buildEditControl({
      element,
      label: controlStrings.widthStringProperty,
      range: new Range(FIBER_OPTIC_OUTER_RADIUS_MIN_M * 2, FIBER_OPTIC_OUTER_RADIUS_MAX_M * 2),
      delta: 0.01,
      read: () => element.outerRadius * 2,
      write: (v) => {
        element.outerRadius = v / 2;
      },
      triggerRebuild,
    }),
    buildEditControl({
      element,
      label: controlStrings.coreFractionStringProperty,
      range: new Range(FIBER_CORE_FRACTION_MIN, FIBER_CORE_FRACTION_MAX),
      delta: FIBER_CORE_FRACTION_DELTA,
      read: () => element.coreRadiusFraction,
      write: (v) => {
        element.coreRadiusFraction = v;
      },
      triggerRebuild,
    }),
    buildIndexControl("refIndex", controlStrings.claddingRefractiveIndexStringProperty),
    buildIndexControl("coreRefIndex", controlStrings.coreRefractiveIndexStringProperty),
  );
}
