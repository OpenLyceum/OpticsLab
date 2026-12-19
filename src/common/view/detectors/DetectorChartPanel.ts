/**
 * DetectorChartPanel.ts
 *
 * A Panel containing a Bamboo histogram that displays the irradiance
 * profile recorded by a DetectorElement. Hits are binned along the
 * detector and shown as two BarPlot layers:
 *
 *  • liveBars     — current simulation frame, binned (faint)
 *  • acquiredBars — accumulated from an acquisition pass (bright), shown
 *                   only after the Acquire button has been used
 *
 * An "Acquire" button below the chart triggers a multi-frame acquisition
 * pass. Bin count is controlled by the element's edit panel slider.
 *
 * Reference tick marks at t = 0, 0.25, 0.5, 0.75, 1.0 cross the bottom
 * border of the chart, matching the ticks drawn on the detector arc itself.
 * A rotated y-axis label identifies the quantity as "Intensity (a.u.)".
 */

import { StringProperty } from "scenerystack/axon";
import { BarPlot, ChartRectangle, ChartTransform } from "scenerystack/bamboo";
import { Range, Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { Circle, HBox, Node, Path, Text, VBox } from "scenerystack/scenery";
import { FlatAppearanceStrategy, Panel, RoundPushButton } from "scenerystack/sun";
import { Tandem } from "scenerystack/tandem";
import { StringManager } from "../../../i18n/StringManager.js";
import OpticsLabColors from "../../../OpticsLabColors.js";
import {
  DETECTOR_CHART_HEIGHT,
  DETECTOR_CHART_WIDTH,
  DETECTOR_CHART_Y_HEADROOM,
  DETECTOR_NUM_BINS,
  FONT_9PX,
  FONT_BOLD_9PX,
  HANDLE_LINE_WIDTH,
  PANEL_CORNER_RADIUS,
  PANEL_X_MARGIN,
  PANEL_Y_MARGIN,
} from "../../../OpticsLabConstants.js";
import OpticsLabNamespace from "../../../OpticsLabNamespace.js";
import type { DetectorHit } from "../../model/detectors/DetectorElement.js";

/** Normalized positions (0–1) at which reference ticks are drawn. */
const TICK_POSITIONS = [0, 0.25, 0.5, 0.75, 1.0] as const;

/** Format a power value for display: 3 sig-figs, exponential for extreme magnitudes. */
function formatPower(v: number): string {
  if (v === 0) {
    return "0";
  }
  const abs = Math.abs(v);
  if (abs >= 1e4 || abs < 1e-2) {
    return v.toExponential(2);
  }
  return parseFloat(v.toPrecision(3)).toString();
}

/** Tick extends this many px inward (upward into chart) from the bottom border. */
const TICK_INNER_PX = 4;
/** Tick extends this many px outward (downward below bottom border). */
const TICK_OUTER_PX = 5;
/** Endpoint ticks (t=0 and t=1) are taller to mark the full span. */
const ENDPOINT_INNER_PX = 6;
const ENDPOINT_OUTER_PX = 7;

function buildChartTicksShape(chartTransform: ChartTransform): Shape {
  const shape = new Shape();
  for (const t of TICK_POSITIONS) {
    const vx = chartTransform.modelToViewX(t);
    const inner = t === 0 || t === 1 ? ENDPOINT_INNER_PX : TICK_INNER_PX;
    const outer = t === 0 || t === 1 ? ENDPOINT_OUTER_PX : TICK_OUTER_PX;
    shape.moveTo(vx, DETECTOR_CHART_HEIGHT - inner);
    shape.lineTo(vx, DETECTOR_CHART_HEIGHT + outer);
  }
  return shape;
}

export class DetectorChartPanel extends Panel {
  private readonly chartTransform: ChartTransform;
  private readonly liveBars: BarPlot;
  private readonly acquiredBars: BarPlot;
  private currentNumBins: number;
  private readonly hitCountStringProperty: StringProperty;
  private readonly totalPowerStringProperty: StringProperty;

  /**
   * Descendant nodes that link to long-lived global Properties — the
   * OpticsLabColors ProfileColorProperties and the StringManager string
   * Properties.  Panel/Node.dispose() does NOT recursively dispose children,
   * so these must be disposed explicitly or the global Properties retain them
   * (and, via scenery's child→parent back-references, the whole DetectorView).
   */
  private readonly disposeNodes: Node[];

  public constructor(options: { onAcquire: () => void }, tandem?: Tandem) {
    const chartTransform = new ChartTransform({
      viewWidth: DETECTOR_CHART_WIDTH,
      viewHeight: DETECTOR_CHART_HEIGHT,
      modelXRange: new Range(0, 1),
      modelYRange: new Range(0, 1),
    });

    const chartRectangle = new ChartRectangle(chartTransform, {
      fill: OpticsLabColors.detectorChartBackgroundProperty,
      stroke: OpticsLabColors.panelStrokeProperty,
      lineWidth: 0.5,
    });

    const initialBarWidth = DETECTOR_CHART_WIDTH / DETECTOR_NUM_BINS;

    // Faint live histogram (current frame)
    const liveBars = new BarPlot(chartTransform, [], {
      barWidth: initialBarWidth,
      pointToPaintableFields: () => ({ fill: OpticsLabColors.detectorChartBarFillProperty }),
      opacity: 0.35,
    });

    // Bright acquired histogram (post-acquisition)
    const acquiredBars = new BarPlot(chartTransform, [], {
      barWidth: initialBarWidth,
      pointToPaintableFields: () => ({ fill: OpticsLabColors.detectorChartBarFillProperty }),
    });
    acquiredBars.visible = false;

    // Reference tick marks crossing the bottom border of the chart
    const chartTicksPath = new Path(buildChartTicksShape(chartTransform), {
      stroke: OpticsLabColors.detectorTickStrokeProperty,
      lineWidth: HANDLE_LINE_WIDTH,
      lineCap: "round",
      pickable: false,
    });

    // Y-axis label — rotated 90° to the left of the chart area
    const yAxisLabel = new Text(StringManager.getInstance().getUIStrings().detectorIntensityAxisStringProperty, {
      font: FONT_9PX,
      fill: OpticsLabColors.detectorFrontStrokeProperty,
      rotation: -Math.PI / 2,
      pickable: false,
    });
    // Center vertically; place just left of the chart rectangle
    yAxisLabel.centerY = DETECTOR_CHART_HEIGHT / 2;
    yAxisLabel.right = -8;

    const chartNode = new Node({
      children: [chartRectangle, liveBars, acquiredBars, chartTicksPath, yAxisLabel],
    });

    const recordDot = new Circle(8, { fill: OpticsLabColors.detectorRecordDotFillProperty });
    const acquireButton = new RoundPushButton({
      content: recordDot,
      listener: options.onAcquire,
      xMargin: 6,
      yMargin: 6,
      baseColor: OpticsLabColors.panelFillProperty,
      buttonAppearanceStrategy: FlatAppearanceStrategy,
      accessibleName: StringManager.getInstance().getCommonA11yStrings().acquireDetectorStringProperty,
      tandem: tandem?.createTandem("acquireButton") ?? Tandem.OPTIONAL,
    });

    // Readouts for integrated intensity
    const hitCountLabel = new Text(StringManager.getInstance().getUIStrings().detectorHitsStringProperty, {
      font: FONT_9PX,
      fill: OpticsLabColors.detectorFrontStrokeProperty,
      pickable: false,
    });
    const uiStrings = StringManager.getInstance().getUIStrings();
    const hitCountStringProperty = new StringProperty(uiStrings.detectorCountPlaceholderStringProperty.value);
    const hitCountValue = new Text(hitCountStringProperty, {
      font: FONT_BOLD_9PX,
      fill: OpticsLabColors.detectorFrontStrokeProperty,
      pickable: false,
    });
    const powerLabel = new Text(StringManager.getInstance().getUIStrings().detectorIntegratedIntensityStringProperty, {
      font: FONT_9PX,
      fill: OpticsLabColors.detectorFrontStrokeProperty,
      pickable: false,
    });
    const totalPowerStringProperty = new StringProperty(uiStrings.detectorCountPlaceholderStringProperty.value);
    const totalPowerValue = new Text(totalPowerStringProperty, {
      font: FONT_BOLD_9PX,
      fill: OpticsLabColors.detectorFrontStrokeProperty,
      pickable: false,
    });

    const readoutRow = new HBox({
      children: [
        new HBox({ children: [hitCountLabel, hitCountValue], spacing: 3, align: "center" }),
        new HBox({ children: [powerLabel, totalPowerValue], spacing: 3, align: "center" }),
      ],
      spacing: 14,
      align: "center",
    });

    const content = new VBox({
      children: [chartNode, acquireButton, readoutRow],
      spacing: 6,
      align: "center",
    });

    super(content, {
      tagName: "div",
      focusable: true,
      accessibleName: StringManager.getInstance().getCommonA11yStrings().moveDetectorChartStringProperty,
      fill: OpticsLabColors.panelFillProperty,
      stroke: OpticsLabColors.panelStrokeProperty,
      cornerRadius: PANEL_CORNER_RADIUS,
      xMargin: PANEL_X_MARGIN,
      yMargin: PANEL_Y_MARGIN,
      tandem: tandem ?? Tandem.OPTIONAL,
    });

    this.chartTransform = chartTransform;
    this.liveBars = liveBars;
    this.acquiredBars = acquiredBars;
    this.currentNumBins = DETECTOR_NUM_BINS;
    this.hitCountStringProperty = hitCountStringProperty;
    this.totalPowerStringProperty = totalPowerStringProperty;

    // Every node created here that links to a global color/string Property.
    // The bars and ChartRectangle also observe chartTransform, so they are
    // disposed before chartTransform.dispose() below.
    this.disposeNodes = [
      chartRectangle,
      liveBars,
      acquiredBars,
      chartTicksPath,
      yAxisLabel,
      hitCountLabel,
      hitCountValue,
      powerLabel,
      totalPowerValue,
      acquireButton,
    ];
  }

  public override dispose(): void {
    // disposeSubtree: Panel/Node.dispose() leaves nested HBox/VBox/Text children
    // that still listen to global string and color Properties.
    for (const node of this.disposeNodes) {
      node.disposeSubtree();
    }
    this.hitCountStringProperty.dispose();
    this.totalPowerStringProperty.dispose();
    this.chartTransform.dispose();
    super.dispose();
  }

  public update(
    hits: DetectorHit[],
    acquiredBins: number[] | null,
    numBins: number,
    totalHitCount: number,
    totalPower: number,
  ): void {
    // Update bar widths if bin count changed
    if (numBins !== this.currentNumBins) {
      this.currentNumBins = numBins;
      this.liveBars.barWidth = DETECTOR_CHART_WIDTH / numBins;
    }

    // Bin current hits
    const liveBins = new Array(numBins).fill(0) as number[];
    for (const hit of hits) {
      const bin = Math.min(numBins - 1, Math.floor(hit.t * numBins));
      liveBins[bin] = (liveBins[bin] ?? 0) + hit.brightness;
    }

    // Determine Y-axis scale
    let maxVal = 1e-10;
    for (const v of liveBins) {
      if (v > maxVal) {
        maxVal = v;
      }
    }
    if (acquiredBins) {
      for (const v of acquiredBins) {
        if (v > maxVal) {
          maxVal = v;
        }
      }
    }
    this.chartTransform.modelYRange = new Range(0, maxVal * DETECTOR_CHART_Y_HEADROOM);

    // Update live bars
    const liveData = liveBins.map((v, i) => new Vector2((i + 0.5) / numBins, v));
    this.liveBars.setDataSet(liveData);

    // Update acquired bars (display at whatever resolution they were collected)
    if (acquiredBins) {
      const acqN = acquiredBins.length;
      this.acquiredBars.barWidth = DETECTOR_CHART_WIDTH / acqN;
      const acquiredData = acquiredBins.map((v, i) => new Vector2((i + 0.5) / acqN, v));
      this.acquiredBars.setDataSet(acquiredData);
      this.acquiredBars.visible = true;
    } else {
      this.acquiredBars.setDataSet([]);
      this.acquiredBars.visible = false;
    }

    // Update integrated intensity readouts
    this.hitCountStringProperty.value = totalHitCount.toLocaleString();
    this.totalPowerStringProperty.value = formatPower(totalPower);
  }
}

OpticsLabNamespace.register("DetectorChartPanel", DetectorChartPanel);
