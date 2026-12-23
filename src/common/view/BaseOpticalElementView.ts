/**
 * BaseOpticalElementView.ts
 *
 * Abstract base class shared by every optical-element view node.
 * Encapsulates the three structural members that are identical across
 * all element views:
 *
 *  • bodyDragListener – the drag listener that translates the whole element.
 *    Declared abstract so each subclass assigns the concrete instance it
 *    creates with attachTranslationDrag().
 *
 *  • rebuildEmitter – emitted at the end of every rebuild(). External
 *    observers (e.g. EditContainerNode) add listeners to stay in sync.
 *
 *  • rebuild() – public abstract template method that updates all visual
 *    geometry (shapes, handle positions, focal markers, …) to match the
 *    current model state.  Subclasses implement this; it replaces the
 *    previous private rebuild() pattern, making it properly overridable.
 */

import { Emitter, type TReadOnlyProperty } from "scenerystack/axon";
import { Bounds2 } from "scenerystack/dot";
import { Node, Rectangle, type RichDragListener } from "scenerystack/scenery";
import { StringManager } from "../../i18n/StringManager.js";
import OpticsLabColors from "../../OpticsLabColors.js";
import { SELECTION_PAD_PX } from "../../OpticsLabConstants.js";

import OpticsLabNamespace from "../../OpticsLabNamespace.js";
import type { BaseElement } from "../model/optics/BaseElement.js";
import { unlinkHandleVisibility } from "./ViewHelpers.js";

export abstract class BaseOpticalElementView extends Node {
  /** Drag listener used to translate the element as a whole. */
  public abstract readonly bodyDragListener: RichDragListener;

  private readonly _selectionFrame: Rectangle;
  private _isSelected = false;
  private readonly _decorationNodes = new Set<Node>();
  /** Unlinks tracked attribute listeners on dispose. */
  private readonly _unlinkAttributes: Array<() => void> = [];

  /** The model element shown by this view. */
  public readonly element: BaseElement;

  /** Localized name of the element type, used in the accessible names of the element's parts. */
  public readonly elementNameProperty: TReadOnlyProperty<string>;

  /** The focusable node that drags the whole element. */
  private bodyNode: Node | null = null;

  protected constructor(element: BaseElement) {
    super();
    this.element = element;
    const strings = StringManager.getInstance();
    this.elementNameProperty =
      strings.getElementTypeNameStrings().get(element.type) ??
      strings.getCommonA11yStrings().selectedElementStringProperty;
    this.accessibleName = this.elementNameProperty;
    // Wrap children in a labelled container element so screen readers can
    // identify each optical element by name and navigate between them.
    this.tagName = "div";

    // Selection frame – added first so it renders behind all content children.
    this._selectionFrame = new Rectangle(0, 0, 0, 0, 4, 4, {
      stroke: OpticsLabColors.selectionFrameStrokeProperty,
      lineWidth: 2,
      lineDash: [5, 3],
      fill: null,
      pickable: false,
      visible: false,
    });
    this.addChild(this._selectionFrame);

    // Keep the frame in sync whenever geometry changes after a rebuild().
    this.rebuildEmitter.addListener(() => {
      if (this._isSelected) {
        this._refreshSelectionFrame();
      }
    });
  }

  public setBodyNode(node: Node): void {
    this.bodyNode = node;
  }

  /** Move keyboard focus to the element, ready to be moved with the arrow keys. */
  public focusBody(): void {
    this.bodyNode?.focus();
  }

  /** Show or hide the selection highlight rectangle around this element. */
  public setSelected(isSelected: boolean): void {
    this._isSelected = isSelected;
    if (isSelected) {
      this._refreshSelectionFrame();
      this._selectionFrame.visible = true;
    } else {
      this._selectionFrame.visible = false;
    }
  }

  /**
   * Mark a child node as decoration (e.g. a focal marker) so it is excluded
   * from the selection-highlight bounding box.
   */
  protected excludeFromSelectionBounds(node: Node): void {
    this._decorationNodes.add(node);
  }

  /**
   * Recompute the selection-frame bounds from all content children (index 1+),
   * skipping the frame at index 0 and any decoration nodes to avoid the box
   * expanding to include far-away markers such as focal points.
   */
  private _refreshSelectionFrame(): void {
    let b = Bounds2.NOTHING;
    for (let i = 1; i < this.children.length; i++) {
      const child = this.children[i];
      if (child === undefined || this._decorationNodes.has(child)) {
        continue;
      }
      b = b.union(child.bounds);
    }
    if (!b.isFinite() || b.isEmpty()) {
      return;
    }
    this._selectionFrame.setRect(
      b.minX - SELECTION_PAD_PX,
      b.minY - SELECTION_PAD_PX,
      b.width + 2 * SELECTION_PAD_PX,
      b.height + 2 * SELECTION_PAD_PX,
    );
  }

  /**
   * Like `property.linkAttribute(node, attr)` but also registers for automatic
   * cleanup on dispose, preventing global properties from retaining disposed views.
   */
  protected trackLinkAttribute<T, K extends string>(
    property: TReadOnlyProperty<T>,
    object: Record<K, T>,
    attributeName: K,
  ): void {
    // linkAttribute() returns void, so we must store the listener explicitly.
    const listener = (value: T) => {
      object[attributeName] = value;
    };
    property.link(listener);
    this._unlinkAttributes.push(() => property.unlink(listener));
  }

  /**
   * Emitted after every rebuild(). External observers (e.g. EditContainerNode)
   * add listeners to sync UI controls with updated geometry.
   */
  public readonly rebuildEmitter = new Emitter();

  /**
   * Recompute all visual geometry to match the current model state.
   * Guards against being called after disposal (e.g. from a drag-end handler
   * that fires after the element was returned to the carousel and deleted).
   */
  public rebuild(): void {
    if (this.isDisposed) {
      return;
    }
    this._doRebuild();
    this.rebuildEmitter.emit();
  }

  /** Subclass implementation of rebuild(). Called only when not disposed. */
  protected abstract _doRebuild(): void;

  /**
   * Release resources held by this view to prevent memory leaks.
   * Disposes the rebuildEmitter (removing all external listeners) and the
   * bodyDragListener (removing isPressedProperty observers), then delegates
   * to Node.dispose() for Scenery-managed cleanup (input listeners, children).
   *
   * Subclasses that hold additional disposable resources (e.g. axon Properties)
   * should override this and call super.dispose().
   */
  public override dispose(): void {
    // Unlink all tracked linkAttribute handles so global properties
    // (handlesVisibleProperty, focalMarkersVisibleProperty, etc.) no longer
    // retain references to this view's child nodes.
    for (const unlink of this._unlinkAttributes) {
      unlink();
    }
    this._unlinkAttributes.length = 0;

    // Dispose the full subtree so nested handles/labels (and their Property
    // links) are released. Node.dispose() alone leaves grandchildren alive.
    // Snapshot the array since disposeSubtree mutates children.
    for (const child of [...this.children]) {
      unlinkHandleVisibility(child);
      child.disposeSubtree();
    }

    this.rebuildEmitter.dispose();
    this.bodyDragListener.dispose();
    super.dispose();
  }
}

OpticsLabNamespace.register("BaseOpticalElementView", BaseOpticalElementView);
