/**
 * OpticsLabKeyboardHelpContent.ts
 *
 * Keyboard-help dialog content: moving components (PhET-standard draggable help),
 * parameter adjustment, tools, and basic sim actions. Wired into each Screen
 * via the createKeyboardHelpNode screen option (never in main.ts).
 */

import type { HotkeyData } from "scenerystack/scenery";
import {
  BasicActionsKeyboardHelpSection,
  ComboBoxKeyboardHelpSection,
  KeyboardHelpIconFactory,
  KeyboardHelpSection,
  KeyboardHelpSectionRow,
  LetterKeyNode,
  MoveDraggableItemsKeyboardHelpSection,
  SliderControlsKeyboardHelpSection,
  TextKeyNode,
  TwoColumnKeyboardHelpContent,
} from "scenerystack/scenery-phet";
import { StringManager } from "../../i18n/StringManager.js";
import OpticsLabColors from "../../OpticsLabColors.js";
import { KEYBOARD_HELP_TEXT_MAX_WIDTH } from "../../OpticsLabConstants.js";

import { EDIT_HOTKEYS, TOOL_HOTKEYS } from "./OpticsLabHotkeys.js";

export class OpticsLabKeyboardHelpContent extends TwoColumnKeyboardHelpContent {
  public constructor({ withPresetSelector = false } = {}) {
    const strings = StringManager.getInstance().getInstructionsStrings();

    const sectionOptions = {
      textMaxWidth: KEYBOARD_HELP_TEXT_MAX_WIDTH,
      headingOptions: {
        fill: OpticsLabColors.controlPanelTextColorProperty,
      },
    };

    const row = (hotkey: HotkeyData): KeyboardHelpSectionRow => {
      // SceneryStack's icon factory lacks Ctrl and several letters. Show the primary
      // shortcut for these rows, deriving the key from the same binding as the listener.
      const primary = hotkey.keyDescriptorsProperty.value[0];
      const letter = primary?.key.length === 1 ? new LetterKeyNode(primary.key.toUpperCase()) : null;
      const icon =
        letter && primary?.modifierKeys.includes("ctrl")
          ? KeyboardHelpIconFactory.iconPlusIcon(new TextKeyNode("Ctrl"), letter)
          : letter;
      return KeyboardHelpSectionRow.fromHotkeyData(hotkey, {
        icon,
        labelWithIconOptions: { labelOptions: { fill: OpticsLabColors.controlPanelTextColorProperty } },
      });
    };

    const adjustmentSection = new KeyboardHelpSection(
      strings.sections.parameterAdjustmentStringProperty,
      Object.values(EDIT_HOTKEYS).map(row),
      sectionOptions,
    );
    const toolsSection = new KeyboardHelpSection(
      strings.sections.toolsStringProperty,
      Object.values(TOOL_HOTKEYS).map(row),
      sectionOptions,
    );

    const left = [new MoveDraggableItemsKeyboardHelpSection(), toolsSection];
    const right = [
      new SliderControlsKeyboardHelpSection(),
      adjustmentSection,
      new BasicActionsKeyboardHelpSection({ ...sectionOptions, withCheckboxContent: true }),
    ];
    if (withPresetSelector) {
      left.push(new ComboBoxKeyboardHelpSection());
    }
    KeyboardHelpSection.alignHelpSectionIcons(left);
    KeyboardHelpSection.alignHelpSectionIcons(right);
    super(left, right);
  }
}
