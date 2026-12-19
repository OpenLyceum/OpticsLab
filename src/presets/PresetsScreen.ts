import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { Screen, type ScreenOptions } from "scenerystack/sim";
import type { OpticsLabScreenOptions } from "../common/RayTracingCommonScreen.js";
import { OpticsLabKeyboardHelpContent } from "../common/view/OpticsLabKeyboardHelpContent.js";
import OpticsLabNamespace from "../OpticsLabNamespace.js";
import { PresetsModel } from "./model/PresetsModel.js";
import { PresetsScreenView } from "./view/PresetsScreenView.js";

export class PresetsScreen extends Screen<PresetsModel, PresetsScreenView> {
  public constructor(options: OpticsLabScreenOptions) {
    super(
      () => new PresetsModel(options.tandem.createTandem("model")),
      (model) =>
        new PresetsScreenView(
          model,
          options.opticsLabPreferences,
          { tandem: options.tandem.createTandem("view"), screenKey: "presets" },
          options.carouselComponents,
        ),
      optionize<OpticsLabScreenOptions, EmptySelfOptions, ScreenOptions>()(
        {
          createKeyboardHelpNode: () => new OpticsLabKeyboardHelpContent({ withPresetSelector: true }),
        },
        options,
      ),
    );
  }
}

OpticsLabNamespace.register("PresetsScreen", PresetsScreen);
