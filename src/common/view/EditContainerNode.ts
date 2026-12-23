/**
 * EditContainerNode.ts
 *
 * A panel shown at the bottom of the screen whenever an optical element is
 * selected. Displays numeric property controls appropriate to the element type
 * and a Delete button.
 *
 * Design notes
 * ─────────────
 * • The panel content is rebuilt from scratch each time the selected element
 *   changes (kept simple because the element set is small).
 * • `onRebuildView` is a required constructor parameter; controls invoke it
 *   directly, so there is no null window between rendering controls and the
 *   callback becoming available.
 */

import type { Property, TReadOnlyProperty } from "scenerystack/axon";
import type { Bounds2 } from "scenerystack/dot";
import { HBox, Node, Text } from "scenerystack/scenery";
import { CloseButton, TrashButton } from "scenerystack/scenery-phet";
import { FlatAppearanceStrategy, Panel } from "scenerystack/sun";
import { Tandem } from "scenerystack/tandem";
import { StringManager } from "../../i18n/StringManager.js";
import OpticsLabColors from "../../OpticsLabColors.js";
import {
  FONT_BOLD_12PX,
  PANEL_BOTTOM_MARGIN,
  PANEL_CONTENT_SPACING,
  PANEL_CORNER_RADIUS,
  PANEL_X_MARGIN,
  PANEL_Y_MARGIN,
} from "../../OpticsLabConstants.js";
import OpticsLabNamespace from "../../OpticsLabNamespace.js";
import type { SignConvention } from "../../preferences/OpticsLabPreferencesModel.js";
import type { OpticalElement } from "../model/optics/OpticsTypes.js";
import { buildEditControls } from "./EditControlFactory.js";
import { getElementLabel } from "./ElementRegistry.js";

// ── Constants ─────────────────────────────────────────────────────────────────

const TITLE_FONT = FONT_BOLD_12PX;

// ── EditContainerNode ────────────────────────────────────────────────────────

export class EditContainerNode extends Node {
  /** Triggers a visual rebuild of the selected element's view when a control changes. */
  private readonly _onRebuildView: (element: OpticalElement) => void;

  /**
   * Set by EditControlFactory for elements whose geometry can change via
   * drag (e.g. ArcMirror).  Calling refresh() invokes this to push the
   * current model value back into the displayed NumberProperty.
   */
  private _refreshCallback: (() => void) | null = null;

  private readonly _visibleBoundsProperty: TReadOnlyProperty<Bounds2>;
  private _currentPanel: Panel | null = null;
  /** Items created per-render that must be disposed before the next render. */
  private _disposables: Node[] = [];
  private readonly _signConventionProperty: TReadOnlyProperty<SignConvention>;
  private readonly _useCurvatureDisplayProperty: TReadOnlyProperty<boolean>;

  public constructor(
    selectedElementProperty: Property<OpticalElement | null>,
    onDelete: (element: OpticalElement) => void,
    onRebuildView: (element: OpticalElement) => void,
    visibleBoundsProperty: TReadOnlyProperty<Bounds2>,
    signConventionProperty: TReadOnlyProperty<SignConvention>,
    useCurvatureDisplayProperty: TReadOnlyProperty<boolean>,
  ) {
    super({
      // Group property controls under a labelled landmark so screen readers
      // can navigate directly to the element-properties panel.
      tagName: "section",
      accessibleHeading: StringManager.getInstance().getCommonA11yStrings().elementPropertiesStringProperty,
    });

    this._onRebuildView = onRebuildView;
    this._visibleBoundsProperty = visibleBoundsProperty;
    this._signConventionProperty = signConventionProperty;
    this._useCurvatureDisplayProperty = useCurvatureDisplayProperty;
    this.visible = false;

    // Track the current element so sign-convention changes can re-render it.
    let currentElement: OpticalElement | null = null;

    selectedElementProperty.link((element) => {
      currentElement = element;
      this._renderFor(element, onDelete, () => {
        selectedElementProperty.value = null;
      });
    });

    const onDismiss = (): void => {
      selectedElementProperty.value = null;
    };

    // Re-render when the sign convention changes (affects SphericalLens R₂ display).
    signConventionProperty.lazyLink(() => {
      if (currentElement) {
        this._renderFor(currentElement, onDelete, onDismiss);
      }
    });

    // Re-render when curvature display mode changes (affects all radius sliders).
    useCurvatureDisplayProperty.lazyLink(() => {
      if (currentElement) {
        this._renderFor(currentElement, onDelete, onDismiss);
      }
    });

    // Reposition when the visible area changes (e.g. browser resize).
    visibleBoundsProperty.link(() => this._repositionPanel());
  }

  /**
   * Push the current model state back into the displayed controls.
   * Called by views (e.g. ArcMirrorView) after a drag changes geometry.
   */
  public refresh(): void {
    this._refreshCallback?.();
  }

  // ── Private ───────────────────────────────────────────────────────────────

  private _renderFor(
    element: OpticalElement | null,
    onDelete: (e: OpticalElement) => void,
    onDismiss: () => void,
  ): void {
    // End any slider interaction first (e.g. Escape or Delete while an arrow key is held). A slider
    // disposed mid-interaction would leave the keyboard pointer attached and block every other slider.
    this.interruptSubtreeInput();

    // Dispose the previous panel subtree. Node.dispose() leaves children
    // (NumberControl layout wrappers, button chrome, Texts linked to string
    // Properties) alive — disposeSubtree releases them.
    for (const d of this._disposables) {
      d.disposeSubtree();
    }
    this._disposables = [];
    this.removeAllChildren();
    this._refreshCallback = null;

    if (!element) {
      this._currentPanel = null;
      this.visible = false;
      return;
    }

    this.visible = true;

    const triggerRebuild = (): void => {
      this._onRebuildView(element);
    };

    // ── Title ──────────────────────────────────────────────────────────────
    // Label comes from the single registry source of truth; falls back to the
    // raw type string when the element is not registered (should never happen
    // in production, but keeps the panel usable during development).
    const typeLabel: TReadOnlyProperty<string> | string = getElementLabel(element.type) ?? element.type;
    const titleText = new Text(typeLabel, { font: TITLE_FONT, fill: OpticsLabColors.overlayValueFillProperty });

    const a11yStrings = StringManager.getInstance().getCommonA11yStrings();
    const dismissBtn = new CloseButton({
      accessibleName: a11yStrings.closeEditPanelStringProperty,
      listener: onDismiss,
      baseColor: OpticsLabColors.panelFillProperty,
      iconLength: 8,
      tandem: Tandem.OPTIONAL,
    });

    const deleteBtn = new TrashButton({
      accessibleName: a11yStrings.deleteElementStringProperty,
      listener: () => onDelete(element),
      baseColor: OpticsLabColors.deleteButtonBaseColorProperty,
      iconOptions: { fill: OpticsLabColors.overlayValueFillProperty },
      buttonAppearanceStrategy: FlatAppearanceStrategy,
      tandem: Tandem.OPTIONAL,
    });

    // ── Type-specific controls ─────────────────────────────────────────────
    const { controls, refreshCallback } = buildEditControls(element, triggerRebuild, {
      signConvention: this._signConventionProperty.value,
      useCurvatureDisplay: this._useCurvatureDisplayProperty.value,
    });
    this._refreshCallback = refreshCallback;

    // ── Assemble panel — dismiss left, title, controls, trash right ─────────
    const content = new HBox({
      spacing: PANEL_CONTENT_SPACING,
      align: "center",
      children: [dismissBtn, titleText, ...controls, deleteBtn],
    });

    const panel = new Panel(content, {
      fill: OpticsLabColors.panelFillProperty,
      stroke: OpticsLabColors.panelStrokeProperty,
      cornerRadius: PANEL_CORNER_RADIUS,
      xMargin: PANEL_X_MARGIN,
      yMargin: PANEL_Y_MARGIN,
    });

    // Track all disposable items. Dispose order: controls first (they own
    // sliders/arrow buttons), then buttons, then container, then panel.
    this._disposables = [...controls, dismissBtn, deleteBtn, titleText, content, panel];

    this.addChild(panel);
    this._currentPanel = panel;
    this._repositionPanel();
  }

  private _repositionPanel(): void {
    if (!this._currentPanel) {
      return;
    }
    const visibleBounds = this._visibleBoundsProperty.value;
    this._currentPanel.centerX = visibleBounds.centerX;
    this._currentPanel.bottom = visibleBounds.maxY - PANEL_BOTTOM_MARGIN;
  }
}

OpticsLabNamespace.register("EditContainerNode", EditContainerNode);
