/** Screen-wide shortcuts shared by the active optical bench and its keyboard help. */
import type { TReadOnlyProperty } from "scenerystack/axon";
import { HotkeyData, type OneKeyStroke } from "scenerystack/scenery";
import { StringManager } from "../../i18n/StringManager.js";

const strings = StringManager.getInstance().getInstructionsStrings();

function shortcut(
  keys: OneKeyStroke[],
  labelProperty: TReadOnlyProperty<string>,
  descriptionProperty: TReadOnlyProperty<string> = labelProperty,
): HotkeyData {
  return new HotkeyData({
    keys,
    global: true,
    repoName: "optics-lab",
    keyboardHelpDialogLabelStringProperty: labelProperty,
    keyboardHelpDialogPDOMLabelStringProperty: descriptionProperty,
  });
}

function tool(key: OneKeyStroke, label: keyof typeof strings.tools): HotkeyData {
  return shortcut([key], strings.tools[label], strings.a11y.tools[label]);
}

export const EDIT_HOTKEYS = {
  deselect: shortcut(["escape"], StringManager.getInstance().getCommonA11yStrings().deselectElementStringProperty),
  remove: shortcut(
    ["backspace", "delete"],
    strings.adjust.removeSelectedElementStringProperty,
    strings.a11y.adjust.removeSelectedElementStringProperty,
  ),
  undo: shortcut(
    ["ctrl+z", "meta+z"],
    strings.adjust.undoActionStringProperty,
    strings.a11y.adjust.undoActionStringProperty,
  ),
  redo: shortcut(
    ["ctrl+y", "meta+y", "ctrl+shift+z", "meta+shift+z"],
    strings.adjust.redoActionStringProperty,
    strings.a11y.adjust.redoActionStringProperty,
  ),
} as const;

// The original tools accepted either case, including Shift plus the letter.
export const TOOL_HOTKEYS = {
  measuringTape: tool("shift?+m", "toggleMeasuringTapeStringProperty"),
  protractor: tool("shift?+p", "toggleProtractorStringProperty"),
  extendedRays: tool("shift?+e", "toggleExtendedRaysStringProperty"),
  handles: tool("shift?+k", "toggleShowHandlesStringProperty"),
  focalMarkers: tool("shift?+f", "toggleFocalMarkersStringProperty"),
  grid: tool("shift?+g", "toggleGridStringProperty"),
  snapToGrid: tool("shift?+s", "toggleSnapToGridStringProperty"),
  rayArrows: tool("shift?+a", "toggleRayArrowsStringProperty"),
  rayStubs: tool("shift?+r", "toggleRayStubsStringProperty"),
} as const;
