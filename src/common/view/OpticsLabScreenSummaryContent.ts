/** Live bench summary shared by all four OpticsLab screens; each screen supplies its own static text. */
import { DerivedProperty, DynamicProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { StringManager } from "../../i18n/StringManager.js";
import type { OpticsScene } from "../model/optics/OpticsScene.js";
import type { OpticalElement } from "../model/optics/OpticsTypes.js";

/** Keys of the `screens` / `a11y.<screenKey>` JSON groups. */
export type OpticsLabScreenKey = "intro" | "lab" | "presets" | "diffraction";

export class OpticsLabScreenSummaryContent extends ScreenSummaryContent {
  public constructor(
    scene: OpticsScene,
    selectedElementProperty: TReadOnlyProperty<OpticalElement | null>,
    screenKey: OpticsLabScreenKey,
  ) {
    const strings = StringManager.getInstance();
    const a11y = strings.getCommonA11yStrings();
    const screenSummary = strings.getA11yStrings()[screenKey].screenSummary;
    const elementNames = strings.getElementTypeNameStrings();
    const nameProperty = new DerivedProperty([selectedElementProperty], (element) =>
      element ? (elementNames.get(element.type) ?? a11y.selectedElementStringProperty) : a11y.noSelectionStringProperty,
    );
    const name = new DynamicProperty<string, string, TReadOnlyProperty<string>>(nameProperty);
    const currentDetailsProperty = new DerivedProperty(
      [
        scene.opticalElementsGroup.countProperty,
        selectedElementProperty,
        name,
        a11y.currentDetailsPatternStringProperty,
        a11y.selectedPatternStringProperty,
      ],
      (count, selected, label, pattern, selectedPattern) =>
        StringUtils.fillIn(pattern, {
          count,
          selection: selected ? StringUtils.fillIn(selectedPattern, { name: label }) : label,
        }),
    );
    super({
      playAreaContent: screenSummary.playAreaStringProperty,
      controlAreaContent: screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: screenSummary.interactionHintStringProperty,
    });
    this.disposeEmitter.addListener(() => {
      currentDetailsProperty.dispose();
      name.dispose();
      nameProperty.dispose();
    });
  }
}
