/**
 * TrackView.ts
 *
 * View for the TrackElement — a dashed guide line with two endpoint handles.
 * Registers with the TrackRegistry so other elements can snap to it.
 */

import { BooleanProperty } from "scenerystack/axon";
import { Shape } from "scenerystack/kite";
import type { ModelViewTransform2 } from "scenerystack/phetcommon";
import { Path, type RichDragListener } from "scenerystack/scenery";
import type { Tandem } from "scenerystack/tandem";
import OpticsLabColors from "../../../OpticsLabColors.js";
import { TRACK_LINE_DASH, TRACK_LINE_WIDTH } from "../../../OpticsLabConstants.js";

import OpticsLabNamespace from "../../../OpticsLabNamespace.js";
import type { TrackElement } from "../../model/guides/TrackElement.js";
import { BaseOpticalElementView } from "../BaseOpticalElementView.js";
import { trackRegistry } from "../TrackRegistry.js";
import {
  attachTranslationDrag,
  buildLineHitShape,
  createLineBodyHitPath,
  type DragHandle,
  makeEndpointHandle,
} from "../ViewHelpers.js";
import type { ViewOptionsModel } from "../ViewOptionsModel.js";

export class TrackView extends BaseOpticalElementView {
  public readonly bodyDragListener: RichDragListener;
  private readonly trackPath: Path;
  private readonly bodyHitPath: Path;
  private readonly handle1: DragHandle;
  private readonly handle2: DragHandle;

  private readonly track: TrackElement;
  private readonly modelViewTransform: ModelViewTransform2;
  public constructor(
    track: TrackElement,
    modelViewTransform: ModelViewTransform2,
    tandem: Tandem,
    viewOptions?: ViewOptionsModel,
  ) {
    super(track);
    this.track = track;
    this.modelViewTransform = modelViewTransform;
    const handlesVisibleProperty = viewOptions?.handlesVisibleProperty ?? new BooleanProperty(true);

    this.trackPath = new Path(null, {
      stroke: OpticsLabColors.trackStrokeProperty,
      lineWidth: TRACK_LINE_WIDTH,
      lineDash: TRACK_LINE_DASH,
      lineCap: "round",
      pickable: false,
    });
    this.bodyHitPath = createLineBodyHitPath();
    this.handle1 = makeEndpointHandle(
      () => track.p1,
      (p) => {
        track.p1 = p;
      },
      this,
      modelViewTransform,
      tandem.createTandem("handle1DragListener"),
      handlesVisibleProperty,
      "firstEnd",
    );
    this.handle2 = makeEndpointHandle(
      () => track.p2,
      (p) => {
        track.p2 = p;
      },
      this,
      modelViewTransform,
      tandem.createTandem("handle2DragListener"),
      handlesVisibleProperty,
      "secondEnd",
    );

    this.addChild(this.trackPath);
    this.addChild(this.bodyHitPath);
    this.addChild(this.handle1);
    this.addChild(this.handle2);

    this.rebuild();

    this.bodyDragListener = attachTranslationDrag(
      this.bodyHitPath,
      [
        {
          get: () => track.p1,
          set: (p) => {
            track.p1 = p;
          },
        },
        {
          get: () => track.p2,
          set: (p) => {
            track.p2 = p;
          },
        },
      ],
      this,
      modelViewTransform,
      tandem.createTandem("bodyDragListener"),
    );

    // Register with the track registry for snap logic.
    trackRegistry.register(
      track.id,
      viewOptions?.scopeId ?? "unscoped",
      () => track.p1,
      () => track.p2,
    );
  }

  protected override _doRebuild(): void {
    const { p1, p2 } = this.track;
    const vx1 = this.modelViewTransform.modelToViewX(p1.x);
    const vy1 = this.modelViewTransform.modelToViewY(p1.y);
    const vx2 = this.modelViewTransform.modelToViewX(p2.x);
    const vy2 = this.modelViewTransform.modelToViewY(p2.y);
    const shape = new Shape().moveTo(vx1, vy1).lineTo(vx2, vy2);
    this.trackPath.shape = shape;
    this.bodyHitPath.shape = buildLineHitShape(vx1, vy1, vx2, vy2);
    this.handle1.syncToModel();
    this.handle2.syncToModel();
  }

  public override dispose(): void {
    trackRegistry.unregister(this.track.id);
    super.dispose();
  }
}

OpticsLabNamespace.register("TrackView", TrackView);
