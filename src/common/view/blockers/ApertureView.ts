/**
 * ApertureView.ts
 *
 * Scenery node for an aperture element. Rendered as two dark line segments
 * with a gap between them. Handles at p1, p2, p3, p4 allow reshaping.
 */

import { BooleanProperty } from "scenerystack/axon";
import { Shape } from "scenerystack/kite";
import type { ModelViewTransform2 } from "scenerystack/phetcommon";
import { Path, type RichDragListener } from "scenerystack/scenery";
import type { Tandem } from "scenerystack/tandem";
import OpticsLabColors from "../../../OpticsLabColors.js";
import { MIRROR_BACK_WIDTH, MIRROR_FRONT_WIDTH } from "../../../OpticsLabConstants.js";
import OpticsLabNamespace from "../../../OpticsLabNamespace.js";
import type { ApertureElement } from "../../model/blockers/ApertureElement.js";
import { BaseOpticalElementView } from "../BaseOpticalElementView.js";
import { attachTranslationDrag, type DragHandle, makeEndpointHandle } from "../ViewHelpers.js";
import type { ViewOptionsModel } from "../ViewOptionsModel.js";

export class ApertureView extends BaseOpticalElementView {
  public readonly bodyDragListener: RichDragListener;
  private readonly backPath: Path;
  private readonly frontPath: Path;
  private readonly handle1: DragHandle;
  private readonly handle2: DragHandle;
  private readonly handle3: DragHandle;
  private readonly handle4: DragHandle;

  private readonly aperture: ApertureElement;
  private readonly modelViewTransform: ModelViewTransform2;
  public constructor(
    aperture: ApertureElement,
    modelViewTransform: ModelViewTransform2,
    tandem: Tandem,
    viewOptions?: ViewOptionsModel,
  ) {
    super(aperture);
    this.aperture = aperture;
    this.modelViewTransform = modelViewTransform;
    const handlesVisibleProperty = viewOptions?.handlesVisibleProperty ?? new BooleanProperty(true);

    this.backPath = new Path(null, {
      stroke: OpticsLabColors.blockerBackStrokeProperty,
      lineWidth: MIRROR_BACK_WIDTH,
      lineCap: "round",
    });
    this.frontPath = new Path(null, {
      stroke: OpticsLabColors.blockerFrontStrokeProperty,
      lineWidth: MIRROR_FRONT_WIDTH,
      lineCap: "round",
    });
    this.handle1 = makeEndpointHandle(
      () => aperture.p1,
      (p) => {
        aperture.p1 = p;
      },
      this,
      modelViewTransform,
      tandem.createTandem("handle1DragListener"),
      handlesVisibleProperty,
      "firstEnd",
    );
    this.handle2 = makeEndpointHandle(
      () => aperture.p2,
      (p) => {
        aperture.p2 = p;
      },
      this,
      modelViewTransform,
      tandem.createTandem("handle2DragListener"),
      handlesVisibleProperty,
      "secondEnd",
    );
    this.handle3 = makeEndpointHandle(
      () => aperture.p3,
      (p) => {
        aperture.p3 = p;
      },
      this,
      modelViewTransform,
      tandem.createTandem("handle3DragListener"),
      handlesVisibleProperty,
      "firstOpeningEdge",
    );
    this.handle4 = makeEndpointHandle(
      () => aperture.p4,
      (p) => {
        aperture.p4 = p;
      },
      this,
      modelViewTransform,
      tandem.createTandem("handle4DragListener"),
      handlesVisibleProperty,
      "secondOpeningEdge",
    );

    this.addChild(this.backPath);
    this.addChild(this.frontPath);
    this.addChild(this.handle1);
    this.addChild(this.handle2);
    this.addChild(this.handle3);
    this.addChild(this.handle4);

    this.rebuild();

    this.bodyDragListener = attachTranslationDrag(
      this.backPath,
      [
        {
          get: () => aperture.p1,
          set: (p) => {
            aperture.p1 = p;
          },
        },
        {
          get: () => aperture.p2,
          set: (p) => {
            aperture.p2 = p;
          },
        },
        {
          get: () => aperture.p3,
          set: (p) => {
            aperture.p3 = p;
          },
        },
        {
          get: () => aperture.p4,
          set: (p) => {
            aperture.p4 = p;
          },
        },
      ],
      this,
      modelViewTransform,
      tandem.createTandem("bodyDragListener"),
    );
  }

  protected override _doRebuild(): void {
    const { p1, p2, p3, p4 } = this.aperture;
    const vx1 = this.modelViewTransform.modelToViewX(p1.x);
    const vy1 = this.modelViewTransform.modelToViewY(p1.y);
    const vx2 = this.modelViewTransform.modelToViewX(p2.x);
    const vy2 = this.modelViewTransform.modelToViewY(p2.y);
    const vx3 = this.modelViewTransform.modelToViewX(p3.x);
    const vy3 = this.modelViewTransform.modelToViewY(p3.y);
    const vx4 = this.modelViewTransform.modelToViewX(p4.x);
    const vy4 = this.modelViewTransform.modelToViewY(p4.y);
    // Two segments: p1→p3 and p4→p2 (gap between p3 and p4)
    const shape = new Shape().moveTo(vx1, vy1).lineTo(vx3, vy3).moveTo(vx4, vy4).lineTo(vx2, vy2);
    this.backPath.shape = shape;
    this.frontPath.shape = shape;
    this.handle1.syncToModel();
    this.handle2.syncToModel();
    this.handle3.syncToModel();
    this.handle4.syncToModel();
  }
}

OpticsLabNamespace.register("ApertureView", ApertureView);
