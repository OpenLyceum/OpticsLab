/**
 * EditControlsResult.ts
 *
 * Shared result type returned by all per-element edit-control builders,
 * and the context bag that carries per-call display-preference options.
 */

import type { Node } from "scenerystack/scenery";
import type { SignConvention } from "../../../preferences/OpticsLabPreferencesModel.js";

/** One control and the callback that shows the element's current value in it. */
export type EditControl = { control: Node; refresh: () => void };

/** Collect an element's controls, in display order, into the form the edit panel uses. */
export function toEditControlsResult(...editControls: EditControl[]): EditControlsResult {
  return {
    controls: editControls.map(({ control }) => control),
    refreshCallback: () => {
      for (const { refresh } of editControls) {
        refresh();
      }
    },
  };
}

export type EditControlsResult = {
  controls: Node[];
  /** Called by EditContainerNode.refresh() to sync controls after a drag, an undo or a redo. */
  refreshCallback: (() => void) | null;
};

/**
 * Display-preference context forwarded to element edit-control builders.
 *
 * Collected into a single bag so that adding a new display preference only
 * requires updating this interface and the call site in EditContainerNode —
 * not the signature of every builder function.
 */
export interface EditControlContext {
  /** Sign convention used when displaying radii of curvature. */
  signConvention: SignConvention;
  /** When true, builders show curvature κ = 1/R instead of radius R. */
  useCurvatureDisplay: boolean;
}
