/**
 * StringManager.ts
 *
 * Centralizes all localized string access for the simulation.
 *
 * Strings are loaded from JSON files per locale and wrapped in reactive
 * Property objects by SceneryStack. When the user switches language in the
 * Preferences dialog, all StringProperties update automatically.
 *
 * ── How to add a locale ───────────────────────────────────────────────────────
 * 1. Create src/i18n/strings_XX.json with the same keys as strings_en.json
 * 2. Import it below and add `XX: stringsXX` to the locale map
 * 3. Add "XX" to `availableLocales` in src/init.ts
 *
 * ── How to add a string ───────────────────────────────────────────────────────
 * 1. Add the key + English value to strings_en.json
 * 2. Add the same key + translated value to ALL other locale files
 *    (TypeScript will show an error here if any locale is missing a key)
 * 3. Expose the new StringProperty via a new getter method below
 *
 * ── JSON and getter layout (fleet standard, see Baton CONVENTIONS.md §4) ──────
 * Top-level keys, in order: "title", "screens", domain groups, "a11y", "preferences".
 * Accessibility text is nested per screen: "a11y.<screenKey>" matches "screens.<screenKey>";
 * text shared by several screens goes in "a11y.common".
 * Getters: getTitleStringProperty, getScreenNames, getA11yStrings (whole a11y tree),
 * get<Screen>A11yStrings (one screen), getPreferences, and get<Group>Strings for every
 * other top-level group. Fill {{placeholders}} with PatternStringProperty or
 * StringUtils.fillIn, never String.replace.
 */

import type { ReadOnlyProperty } from "scenerystack/axon";
import { LocalizedString } from "scenerystack/chipper";
import {
  ELEMENT_TYPE_APERTURE,
  ELEMENT_TYPE_APERTURED_PARABOLIC_MIRROR,
  ELEMENT_TYPE_ARC_MIRROR,
  ELEMENT_TYPE_ARC_SOURCE,
  ELEMENT_TYPE_BEAM,
  ELEMENT_TYPE_BEAM_SPLITTER,
  ELEMENT_TYPE_BICONCAVE_LENS,
  ELEMENT_TYPE_BICONVEX_LENS,
  ELEMENT_TYPE_CIRCLE_GLASS,
  ELEMENT_TYPE_CONTINUOUS_SPECTRUM_SOURCE,
  ELEMENT_TYPE_DETECTOR,
  ELEMENT_TYPE_DIVERGENT_BEAM,
  ELEMENT_TYPE_DOVE_PRISM,
  ELEMENT_TYPE_EQUILATERAL_PRISM,
  ELEMENT_TYPE_FIBER_OPTIC,
  ELEMENT_TYPE_GLASS,
  ELEMENT_TYPE_IDEAL_LENS,
  ELEMENT_TYPE_IDEAL_MIRROR,
  ELEMENT_TYPE_LINE_BLOCKER,
  ELEMENT_TYPE_PARABOLIC_MIRROR,
  ELEMENT_TYPE_PARALLELOGRAM_PRISM,
  ELEMENT_TYPE_PLANE_GLASS,
  ELEMENT_TYPE_PLANO_CONCAVE_LENS,
  ELEMENT_TYPE_PLANO_CONVEX_LENS,
  ELEMENT_TYPE_POINT_SOURCE,
  ELEMENT_TYPE_PORRO_PRISM,
  ELEMENT_TYPE_REFLECTION_GRATING,
  ELEMENT_TYPE_RIGHT_ANGLE_PRISM,
  ELEMENT_TYPE_SEGMENT_MIRROR,
  ELEMENT_TYPE_SINGLE_RAY,
  ELEMENT_TYPE_SLAB_GLASS,
  ELEMENT_TYPE_SPHERICAL_LENS,
  ELEMENT_TYPE_TRACK,
  ELEMENT_TYPE_TRANSMISSION_GRATING,
} from "../OpticsLabIdentifiers.js";
import stringsEn from "./strings_en.json";
import stringsEs from "./strings_es.json";
import stringsFr from "./strings_fr.json";

// ── Compile-time key-parity check ─────────────────────────────────────────────
// English is the canonical shape; every other locale must match it exactly.
// TypeScript errors here if any locale file is missing (or adds) a key relative to
// English. Add one `satisfies` line per new locale so the check stays exhaustive.
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsFr satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsFr);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEs satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsEs);

// ── Build the reactive string property tree ───────────────────────────────────
const stringProperties = LocalizedString.getNestedStringProperties({
  en: stringsEn,
  fr: stringsFr,
  es: stringsEs,
});

export class StringManager {
  private static instance: StringManager | null = null;

  /** Lazily built map: element `type` string → localized component-name Property. */
  private elementTypeNameProperties: Map<string, ReadOnlyProperty<string>> | null = null;

  private constructor() {
    // Private — obtain via getInstance()
  }

  public static getInstance(): StringManager {
    if (StringManager.instance === null) {
      StringManager.instance = new StringManager();
    }
    return StringManager.instance;
  }

  public getTitleStringProperty(): ReadOnlyProperty<string> {
    return stringProperties.titleStringProperty;
  }

  /**
   * Accessibility (Interactive Description) StringProperties for the whole a11y tree:
   * one group per screen (`intro`, `lab`, `presets`, `diffraction`, each holding its
   * screen summary) plus `common` for text shared by every screen. See the shared
   * OpenLyceum ACCESSIBILITY.md convention.
   */
  public getA11yStrings() {
    return stringProperties.a11y;
  }

  /** Accessibility strings shared by every screen (`a11y.common`). */
  public getCommonA11yStrings() {
    return stringProperties.a11y.common;
  }

  public getScreenNames(): {
    introStringProperty: ReadOnlyProperty<string>;
    labStringProperty: ReadOnlyProperty<string>;
    presetsStringProperty: ReadOnlyProperty<string>;
    diffractionStringProperty: ReadOnlyProperty<string>;
  } {
    return {
      introStringProperty: stringProperties.screens.introStringProperty,
      labStringProperty: stringProperties.screens.labStringProperty,
      presetsStringProperty: stringProperties.screens.presetsStringProperty,
      diffractionStringProperty: stringProperties.screens.diffractionStringProperty,
    };
  }

  public getUIStrings(): {
    gridStringProperty: ReadOnlyProperty<string>;
    toolsStringProperty: ReadOnlyProperty<string>;
    downloadSceneStringProperty: ReadOnlyProperty<string>;
    rayDensityStringProperty: ReadOnlyProperty<string>;
    measuringTapeStringProperty: ReadOnlyProperty<string>;
    protractorStringProperty: ReadOnlyProperty<string>;
    extendedRaysStringProperty: ReadOnlyProperty<string>;
    showHandlesStringProperty: ReadOnlyProperty<string>;
    focalMarkersStringProperty: ReadOnlyProperty<string>;
    showRayArrowsStringProperty: ReadOnlyProperty<string>;
    rayStubsStringProperty: ReadOnlyProperty<string>;
    rayStubLengthStringProperty: ReadOnlyProperty<string>;
    metersUnitStringProperty: ReadOnlyProperty<string>;
    showImagesStringProperty: ReadOnlyProperty<string>;
    observerModeStringProperty: ReadOnlyProperty<string>;
    observerLabelStringProperty: ReadOnlyProperty<string>;
    detectorIntensityAxisStringProperty: ReadOnlyProperty<string>;
    detectorHitsStringProperty: ReadOnlyProperty<string>;
    detectorCountPlaceholderStringProperty: ReadOnlyProperty<string>;
    detectorIntegratedIntensityStringProperty: ReadOnlyProperty<string>;
  } {
    return {
      gridStringProperty: stringProperties.ui.gridStringProperty,
      toolsStringProperty: stringProperties.ui.toolsStringProperty,
      downloadSceneStringProperty: stringProperties.ui.downloadSceneStringProperty,
      rayDensityStringProperty: stringProperties.ui.rayDensityStringProperty,
      measuringTapeStringProperty: stringProperties.ui.measuringTapeStringProperty,
      protractorStringProperty: stringProperties.ui.protractorStringProperty,
      extendedRaysStringProperty: stringProperties.ui.extendedRaysStringProperty,
      showHandlesStringProperty: stringProperties.ui.showHandlesStringProperty,
      focalMarkersStringProperty: stringProperties.ui.focalMarkersStringProperty,
      showRayArrowsStringProperty: stringProperties.ui.showRayArrowsStringProperty,
      rayStubsStringProperty: stringProperties.ui.rayStubsStringProperty,
      rayStubLengthStringProperty: stringProperties.ui.rayStubLengthStringProperty,
      metersUnitStringProperty: stringProperties.ui.metersUnitStringProperty,
      showImagesStringProperty: stringProperties.ui.showImagesStringProperty,
      observerModeStringProperty: stringProperties.ui.observerModeStringProperty,
      observerLabelStringProperty: stringProperties.ui.observerLabelStringProperty,
      detectorIntensityAxisStringProperty: stringProperties.ui.detectorIntensityAxisStringProperty,
      detectorHitsStringProperty: stringProperties.ui.detectorHitsStringProperty,
      detectorCountPlaceholderStringProperty: stringProperties.ui.detectorCountPlaceholderStringProperty,
      detectorIntegratedIntensityStringProperty: stringProperties.ui.detectorIntegratedIntensityStringProperty,
    };
  }

  public getControlStrings(): {
    wavelengthStringProperty: ReadOnlyProperty<string>;
    brightnessStringProperty: ReadOnlyProperty<string>;
    emissionAngleStringProperty: ReadOnlyProperty<string>;
    divergenceStringProperty: ReadOnlyProperty<string>;
    heightStringProperty: ReadOnlyProperty<string>;
    widthStringProperty: ReadOnlyProperty<string>;
    legLengthStringProperty: ReadOnlyProperty<string>;
    sizeStringProperty: ReadOnlyProperty<string>;
    lengthStringProperty: ReadOnlyProperty<string>;
    refractiveIndexStringProperty: ReadOnlyProperty<string>;
    focalLengthStringProperty: ReadOnlyProperty<string>;
    radiusOfCurvatureStringProperty: ReadOnlyProperty<string>;
    curvatureStringProperty: ReadOnlyProperty<string>;
    r1LeftSurfaceStringProperty: ReadOnlyProperty<string>;
    r2RightSurfaceStringProperty: ReadOnlyProperty<string>;
    r2RightRIPStringProperty: ReadOnlyProperty<string>;
    kappa1LeftSurfaceStringProperty: ReadOnlyProperty<string>;
    kappa2RightSurfaceStringProperty: ReadOnlyProperty<string>;
    kappa2RightRIPStringProperty: ReadOnlyProperty<string>;
    transmissionRatioStringProperty: ReadOnlyProperty<string>;
    linesDensityStringProperty: ReadOnlyProperty<string>;
    dutyCycleStringProperty: ReadOnlyProperty<string>;
    binsStringProperty: ReadOnlyProperty<string>;
    apertureSizeStringProperty: ReadOnlyProperty<string>;
    angleStringProperty: ReadOnlyProperty<string>;
    claddingRefractiveIndexStringProperty: ReadOnlyProperty<string>;
    coreRefractiveIndexStringProperty: ReadOnlyProperty<string>;
    coreFractionStringProperty: ReadOnlyProperty<string>;
  } {
    const controlStrings = stringProperties.controls;
    return {
      wavelengthStringProperty: controlStrings.wavelengthStringProperty,
      brightnessStringProperty: controlStrings.brightnessStringProperty,
      emissionAngleStringProperty: controlStrings.emissionAngleStringProperty,
      divergenceStringProperty: controlStrings.divergenceStringProperty,
      heightStringProperty: controlStrings.heightStringProperty,
      widthStringProperty: controlStrings.widthStringProperty,
      legLengthStringProperty: controlStrings.legLengthStringProperty,
      sizeStringProperty: controlStrings.sizeStringProperty,
      lengthStringProperty: controlStrings.lengthStringProperty,
      refractiveIndexStringProperty: controlStrings.refractiveIndexStringProperty,
      focalLengthStringProperty: controlStrings.focalLengthStringProperty,
      radiusOfCurvatureStringProperty: controlStrings.radiusOfCurvatureStringProperty,
      curvatureStringProperty: controlStrings.curvatureStringProperty,
      r1LeftSurfaceStringProperty: controlStrings.r1LeftSurfaceStringProperty,
      r2RightSurfaceStringProperty: controlStrings.r2RightSurfaceStringProperty,
      r2RightRIPStringProperty: controlStrings.r2RightRIPStringProperty,
      kappa1LeftSurfaceStringProperty: controlStrings.kappa1LeftSurfaceStringProperty,
      kappa2RightSurfaceStringProperty: controlStrings.kappa2RightSurfaceStringProperty,
      kappa2RightRIPStringProperty: controlStrings.kappa2RightRIPStringProperty,
      transmissionRatioStringProperty: controlStrings.transmissionRatioStringProperty,
      linesDensityStringProperty: controlStrings.linesDensityStringProperty,
      dutyCycleStringProperty: controlStrings.dutyCycleStringProperty,
      binsStringProperty: controlStrings.binsStringProperty,
      apertureSizeStringProperty: controlStrings.apertureSizeStringProperty,
      angleStringProperty: controlStrings.angleStringProperty,
      claddingRefractiveIndexStringProperty: controlStrings.claddingRefractiveIndexStringProperty,
      coreRefractiveIndexStringProperty: controlStrings.coreRefractiveIndexStringProperty,
      coreFractionStringProperty: controlStrings.coreFractionStringProperty,
    };
  }

  public getComponentStrings(): {
    pointSourceStringProperty: ReadOnlyProperty<string>;
    arcSourceStringProperty: ReadOnlyProperty<string>;
    beamStringProperty: ReadOnlyProperty<string>;
    beamSourceStringProperty: ReadOnlyProperty<string>;
    divergentBeamStringProperty: ReadOnlyProperty<string>;
    divergentBeamSourceStringProperty: ReadOnlyProperty<string>;
    singleRayStringProperty: ReadOnlyProperty<string>;
    continuousSpectrumStringProperty: ReadOnlyProperty<string>;
    flatMirrorStringProperty: ReadOnlyProperty<string>;
    arcMirrorStringProperty: ReadOnlyProperty<string>;
    parabolicMirrorStringProperty: ReadOnlyProperty<string>;
    aperturedMirrorStringProperty: ReadOnlyProperty<string>;
    idealMirrorStringProperty: ReadOnlyProperty<string>;
    beamSplitterStringProperty: ReadOnlyProperty<string>;
    idealLensStringProperty: ReadOnlyProperty<string>;
    circleGlassStringProperty: ReadOnlyProperty<string>;
    sphericalLensStringProperty: ReadOnlyProperty<string>;
    biconvexLensStringProperty: ReadOnlyProperty<string>;
    biconcaveLensStringProperty: ReadOnlyProperty<string>;
    planoConvexLensStringProperty: ReadOnlyProperty<string>;
    planoConcaveLensStringProperty: ReadOnlyProperty<string>;
    prismStringProperty: ReadOnlyProperty<string>;
    equilateralPrismStringProperty: ReadOnlyProperty<string>;
    rightAnglePrismStringProperty: ReadOnlyProperty<string>;
    porroPrismStringProperty: ReadOnlyProperty<string>;
    slabGlassStringProperty: ReadOnlyProperty<string>;
    parallelogramPrismStringProperty: ReadOnlyProperty<string>;
    dovePrismStringProperty: ReadOnlyProperty<string>;
    glassPrismStringProperty: ReadOnlyProperty<string>;
    halfPlaneGlassStringProperty: ReadOnlyProperty<string>;
    lineBlockerStringProperty: ReadOnlyProperty<string>;
    detectorStringProperty: ReadOnlyProperty<string>;
    apertureStringProperty: ReadOnlyProperty<string>;
    transmissionGratingStringProperty: ReadOnlyProperty<string>;
    reflectionGratingStringProperty: ReadOnlyProperty<string>;
    trackStringProperty: ReadOnlyProperty<string>;
    fiberOpticStringProperty: ReadOnlyProperty<string>;
  } {
    const c = stringProperties.components;
    return {
      pointSourceStringProperty: c.pointSourceStringProperty,
      arcSourceStringProperty: c.arcSourceStringProperty,
      beamStringProperty: c.beamStringProperty,
      beamSourceStringProperty: c.beamSourceStringProperty,
      divergentBeamStringProperty: c.divergentBeamStringProperty,
      divergentBeamSourceStringProperty: c.divergentBeamSourceStringProperty,
      singleRayStringProperty: c.singleRayStringProperty,
      continuousSpectrumStringProperty: c.continuousSpectrumStringProperty,
      flatMirrorStringProperty: c.flatMirrorStringProperty,
      arcMirrorStringProperty: c.arcMirrorStringProperty,
      parabolicMirrorStringProperty: c.parabolicMirrorStringProperty,
      aperturedMirrorStringProperty: c.aperturedMirrorStringProperty,
      idealMirrorStringProperty: c.idealMirrorStringProperty,
      beamSplitterStringProperty: c.beamSplitterStringProperty,
      idealLensStringProperty: c.idealLensStringProperty,
      circleGlassStringProperty: c.circleGlassStringProperty,
      sphericalLensStringProperty: c.sphericalLensStringProperty,
      biconvexLensStringProperty: c.biconvexLensStringProperty,
      biconcaveLensStringProperty: c.biconcaveLensStringProperty,
      planoConvexLensStringProperty: c.planoConvexLensStringProperty,
      planoConcaveLensStringProperty: c.planoConcaveLensStringProperty,
      prismStringProperty: c.prismStringProperty,
      equilateralPrismStringProperty: c.equilateralPrismStringProperty,
      rightAnglePrismStringProperty: c.rightAnglePrismStringProperty,
      porroPrismStringProperty: c.porroPrismStringProperty,
      slabGlassStringProperty: c.slabGlassStringProperty,
      parallelogramPrismStringProperty: c.parallelogramPrismStringProperty,
      dovePrismStringProperty: c.dovePrismStringProperty,
      glassPrismStringProperty: c.glassPrismStringProperty,
      halfPlaneGlassStringProperty: c.halfPlaneGlassStringProperty,
      lineBlockerStringProperty: c.lineBlockerStringProperty,
      detectorStringProperty: c.detectorStringProperty,
      apertureStringProperty: c.apertureStringProperty,
      transmissionGratingStringProperty: c.transmissionGratingStringProperty,
      reflectionGratingStringProperty: c.reflectionGratingStringProperty,
      trackStringProperty: c.trackStringProperty,
      fiberOpticStringProperty: c.fiberOpticStringProperty,
    };
  }

  /**
   * Localized accessible names for placed optical elements, keyed by model
   * `type` string (the ELEMENT_TYPE_* constants). Values are reactive
   * ReadOnlyProperties so screen-reader names update with the locale. Types with
   * no user-facing component label (e.g. the internal FiberCoreGlass) are absent,
   * letting callers fall back to a generated name.
   */
  public getElementTypeNameStrings(): ReadonlyMap<string, ReadOnlyProperty<string>> {
    if (this.elementTypeNameProperties === null) {
      const c = stringProperties.components;
      // Keyed by element `type`, which is not always the carousel ComponentKey
      // (e.g. type "Mirror" ↔ key "flatMirror", type "Glass" ↔ key "prism").
      this.elementTypeNameProperties = new Map<string, ReadOnlyProperty<string>>([
        [ELEMENT_TYPE_POINT_SOURCE, c.pointSourceStringProperty],
        [ELEMENT_TYPE_BEAM, c.beamStringProperty],
        [ELEMENT_TYPE_DIVERGENT_BEAM, c.divergentBeamStringProperty],
        [ELEMENT_TYPE_SINGLE_RAY, c.singleRayStringProperty],
        [ELEMENT_TYPE_ARC_SOURCE, c.arcSourceStringProperty],
        [ELEMENT_TYPE_CONTINUOUS_SPECTRUM_SOURCE, c.continuousSpectrumStringProperty],
        [ELEMENT_TYPE_SEGMENT_MIRROR, c.flatMirrorStringProperty],
        [ELEMENT_TYPE_ARC_MIRROR, c.arcMirrorStringProperty],
        [ELEMENT_TYPE_PARABOLIC_MIRROR, c.parabolicMirrorStringProperty],
        [ELEMENT_TYPE_APERTURED_PARABOLIC_MIRROR, c.aperturedMirrorStringProperty],
        [ELEMENT_TYPE_IDEAL_MIRROR, c.idealMirrorStringProperty],
        [ELEMENT_TYPE_BEAM_SPLITTER, c.beamSplitterStringProperty],
        [ELEMENT_TYPE_GLASS, c.prismStringProperty],
        [ELEMENT_TYPE_EQUILATERAL_PRISM, c.equilateralPrismStringProperty],
        [ELEMENT_TYPE_RIGHT_ANGLE_PRISM, c.rightAnglePrismStringProperty],
        [ELEMENT_TYPE_PORRO_PRISM, c.porroPrismStringProperty],
        [ELEMENT_TYPE_SLAB_GLASS, c.slabGlassStringProperty],
        [ELEMENT_TYPE_PARALLELOGRAM_PRISM, c.parallelogramPrismStringProperty],
        [ELEMENT_TYPE_DOVE_PRISM, c.dovePrismStringProperty],
        [ELEMENT_TYPE_SPHERICAL_LENS, c.sphericalLensStringProperty],
        [ELEMENT_TYPE_CIRCLE_GLASS, c.circleGlassStringProperty],
        [ELEMENT_TYPE_PLANE_GLASS, c.halfPlaneGlassStringProperty],
        [ELEMENT_TYPE_IDEAL_LENS, c.idealLensStringProperty],
        [ELEMENT_TYPE_BICONVEX_LENS, c.biconvexLensStringProperty],
        [ELEMENT_TYPE_BICONCAVE_LENS, c.biconcaveLensStringProperty],
        [ELEMENT_TYPE_PLANO_CONVEX_LENS, c.planoConvexLensStringProperty],
        [ELEMENT_TYPE_PLANO_CONCAVE_LENS, c.planoConcaveLensStringProperty],
        [ELEMENT_TYPE_APERTURE, c.apertureStringProperty],
        [ELEMENT_TYPE_LINE_BLOCKER, c.lineBlockerStringProperty],
        [ELEMENT_TYPE_DETECTOR, c.detectorStringProperty],
        [ELEMENT_TYPE_REFLECTION_GRATING, c.reflectionGratingStringProperty],
        [ELEMENT_TYPE_TRANSMISSION_GRATING, c.transmissionGratingStringProperty],
        [ELEMENT_TYPE_TRACK, c.trackStringProperty],
        [ELEMENT_TYPE_FIBER_OPTIC, c.fiberOpticStringProperty],
      ]);
    }
    return this.elementTypeNameProperties;
  }

  public getPreferences(): {
    simulationStringProperty: ReadOnlyProperty<string>;
    snapToGridStringProperty: ReadOnlyProperty<string>;
    snapToGridDescriptionStringProperty: ReadOnlyProperty<string>;
    gridSpacingStringProperty: ReadOnlyProperty<string>;
    gridSpacingDescriptionStringProperty: ReadOnlyProperty<string>;
    signConventionStringProperty: ReadOnlyProperty<string>;
    signConventionDescriptionStringProperty: ReadOnlyProperty<string>;
    newCartesianStringProperty: ReadOnlyProperty<string>;
    newCartesianDescriptionStringProperty: ReadOnlyProperty<string>;
    realIsPositiveStringProperty: ReadOnlyProperty<string>;
    realIsPositiveDescriptionStringProperty: ReadOnlyProperty<string>;
    partialReflectionStringProperty: ReadOnlyProperty<string>;
    partialReflectionDescriptionStringProperty: ReadOnlyProperty<string>;
    curvatureDisplayStringProperty: ReadOnlyProperty<string>;
    curvatureDisplayDescriptionStringProperty: ReadOnlyProperty<string>;
    lensRimBlockingStringProperty: ReadOnlyProperty<string>;
    lensRimBlockingDescriptionStringProperty: ReadOnlyProperty<string>;
    maxRayDepthStringProperty: ReadOnlyProperty<string>;
    maxRayDepthDescriptionStringProperty: ReadOnlyProperty<string>;
  } {
    const p = stringProperties.preferences;
    return {
      simulationStringProperty: p.simulationStringProperty,
      snapToGridStringProperty: p.snapToGridStringProperty,
      snapToGridDescriptionStringProperty: p.snapToGridDescriptionStringProperty,
      gridSpacingStringProperty: p.gridSpacingStringProperty,
      gridSpacingDescriptionStringProperty: p.gridSpacingDescriptionStringProperty,
      signConventionStringProperty: p.signConventionStringProperty,
      signConventionDescriptionStringProperty: p.signConventionDescriptionStringProperty,
      newCartesianStringProperty: p.newCartesianStringProperty,
      newCartesianDescriptionStringProperty: p.newCartesianDescriptionStringProperty,
      realIsPositiveStringProperty: p.realIsPositiveStringProperty,
      realIsPositiveDescriptionStringProperty: p.realIsPositiveDescriptionStringProperty,
      partialReflectionStringProperty: p.partialReflectionStringProperty,
      partialReflectionDescriptionStringProperty: p.partialReflectionDescriptionStringProperty,
      curvatureDisplayStringProperty: p.curvatureDisplayStringProperty,
      curvatureDisplayDescriptionStringProperty: p.curvatureDisplayDescriptionStringProperty,
      lensRimBlockingStringProperty: p.lensRimBlockingStringProperty,
      lensRimBlockingDescriptionStringProperty: p.lensRimBlockingDescriptionStringProperty,
      maxRayDepthStringProperty: p.maxRayDepthStringProperty,
      maxRayDepthDescriptionStringProperty: p.maxRayDepthDescriptionStringProperty,
    };
  }

  public getPresetsStrings(): {
    choosePresetStringProperty: ReadOnlyProperty<string>;
    emptyLabStringProperty: ReadOnlyProperty<string>;
    convexLensFocusStringProperty: ReadOnlyProperty<string>;
    mirrorReflectionStringProperty: ReadOnlyProperty<string>;
    prismRefractionStringProperty: ReadOnlyProperty<string>;
    biconcaveDivergingStringProperty: ReadOnlyProperty<string>;
    planoConvexFocusStringProperty: ReadOnlyProperty<string>;
    parabolicMirrorFocusStringProperty: ReadOnlyProperty<string>;
    beamSplitterStringProperty: ReadOnlyProperty<string>;
    glassSlabObliqueStringProperty: ReadOnlyProperty<string>;
    microscopeStringProperty: ReadOnlyProperty<string>;
    telescopeStringProperty: ReadOnlyProperty<string>;
  } {
    const p = stringProperties.presets;
    return {
      choosePresetStringProperty: p.choosePresetStringProperty,
      emptyLabStringProperty: p.emptyLabStringProperty,
      convexLensFocusStringProperty: p.convexLensFocusStringProperty,
      mirrorReflectionStringProperty: p.mirrorReflectionStringProperty,
      prismRefractionStringProperty: p.prismRefractionStringProperty,
      biconcaveDivergingStringProperty: p.biconcaveDivergingStringProperty,
      planoConvexFocusStringProperty: p.planoConvexFocusStringProperty,
      parabolicMirrorFocusStringProperty: p.parabolicMirrorFocusStringProperty,
      beamSplitterStringProperty: p.beamSplitterStringProperty,
      glassSlabObliqueStringProperty: p.glassSlabObliqueStringProperty,
      microscopeStringProperty: p.microscopeStringProperty,
      telescopeStringProperty: p.telescopeStringProperty,
    };
  }

  public getInfoDialogStrings(): {
    titleStringProperty: ReadOnlyProperty<string>;
    tab1LabelStringProperty: ReadOnlyProperty<string>;
    tab2LabelStringProperty: ReadOnlyProperty<string>;
    addElementsTitleStringProperty: ReadOnlyProperty<string>;
    addElementsBodyStringProperty: ReadOnlyProperty<string>;
    moveElementsTitleStringProperty: ReadOnlyProperty<string>;
    moveElementsBodyStringProperty: ReadOnlyProperty<string>;
    editElementsTitleStringProperty: ReadOnlyProperty<string>;
    editElementsBodyStringProperty: ReadOnlyProperty<string>;
    removeElementsTitleStringProperty: ReadOnlyProperty<string>;
    removeElementsBodyStringProperty: ReadOnlyProperty<string>;
    raysTitleStringProperty: ReadOnlyProperty<string>;
    raysBodyStringProperty: ReadOnlyProperty<string>;
    toolsPanelTitleStringProperty: ReadOnlyProperty<string>;
    toolsPanelBodyStringProperty: ReadOnlyProperty<string>;
    measureTitleStringProperty: ReadOnlyProperty<string>;
    measureBodyStringProperty: ReadOnlyProperty<string>;
    extendedRaysTitleStringProperty: ReadOnlyProperty<string>;
    extendedRaysBodyStringProperty: ReadOnlyProperty<string>;
    gridTitleStringProperty: ReadOnlyProperty<string>;
    gridBodyStringProperty: ReadOnlyProperty<string>;
    shortcutsTitleStringProperty: ReadOnlyProperty<string>;
    shortcutsBodyStringProperty: ReadOnlyProperty<string>;
    a11y: {
      tab1StringProperty: ReadOnlyProperty<string>;
      tab2StringProperty: ReadOnlyProperty<string>;
    };
  } {
    const d = stringProperties.infoDialog;
    return {
      titleStringProperty: d.titleStringProperty,
      tab1LabelStringProperty: d.tab1LabelStringProperty,
      tab2LabelStringProperty: d.tab2LabelStringProperty,
      addElementsTitleStringProperty: d.addElementsTitleStringProperty,
      addElementsBodyStringProperty: d.addElementsBodyStringProperty,
      moveElementsTitleStringProperty: d.moveElementsTitleStringProperty,
      moveElementsBodyStringProperty: d.moveElementsBodyStringProperty,
      editElementsTitleStringProperty: d.editElementsTitleStringProperty,
      editElementsBodyStringProperty: d.editElementsBodyStringProperty,
      removeElementsTitleStringProperty: d.removeElementsTitleStringProperty,
      removeElementsBodyStringProperty: d.removeElementsBodyStringProperty,
      raysTitleStringProperty: d.raysTitleStringProperty,
      raysBodyStringProperty: d.raysBodyStringProperty,
      toolsPanelTitleStringProperty: d.toolsPanelTitleStringProperty,
      toolsPanelBodyStringProperty: d.toolsPanelBodyStringProperty,
      measureTitleStringProperty: d.measureTitleStringProperty,
      measureBodyStringProperty: d.measureBodyStringProperty,
      extendedRaysTitleStringProperty: d.extendedRaysTitleStringProperty,
      extendedRaysBodyStringProperty: d.extendedRaysBodyStringProperty,
      gridTitleStringProperty: d.gridTitleStringProperty,
      gridBodyStringProperty: d.gridBodyStringProperty,
      shortcutsTitleStringProperty: d.shortcutsTitleStringProperty,
      shortcutsBodyStringProperty: d.shortcutsBodyStringProperty,
      a11y: {
        tab1StringProperty: d.a11y.tab1StringProperty,
        tab2StringProperty: d.a11y.tab2StringProperty,
      },
    };
  }

  public getInstructionsStrings(): {
    sections: {
      parameterAdjustmentStringProperty: ReadOnlyProperty<string>;
      toolsStringProperty: ReadOnlyProperty<string>;
    };
    adjust: {
      removeSelectedElementStringProperty: ReadOnlyProperty<string>;
      undoActionStringProperty: ReadOnlyProperty<string>;
      redoActionStringProperty: ReadOnlyProperty<string>;
    };
    tools: {
      toggleMeasuringTapeStringProperty: ReadOnlyProperty<string>;
      toggleProtractorStringProperty: ReadOnlyProperty<string>;
      toggleExtendedRaysStringProperty: ReadOnlyProperty<string>;
      toggleShowHandlesStringProperty: ReadOnlyProperty<string>;
      toggleFocalMarkersStringProperty: ReadOnlyProperty<string>;
      toggleGridStringProperty: ReadOnlyProperty<string>;
      toggleSnapToGridStringProperty: ReadOnlyProperty<string>;
      toggleRayArrowsStringProperty: ReadOnlyProperty<string>;
      toggleRayStubsStringProperty: ReadOnlyProperty<string>;
    };
    a11y: {
      adjust: {
        removeSelectedElementStringProperty: ReadOnlyProperty<string>;
        undoActionStringProperty: ReadOnlyProperty<string>;
        redoActionStringProperty: ReadOnlyProperty<string>;
      };
      tools: {
        toggleMeasuringTapeStringProperty: ReadOnlyProperty<string>;
        toggleProtractorStringProperty: ReadOnlyProperty<string>;
        toggleExtendedRaysStringProperty: ReadOnlyProperty<string>;
        toggleShowHandlesStringProperty: ReadOnlyProperty<string>;
        toggleFocalMarkersStringProperty: ReadOnlyProperty<string>;
        toggleGridStringProperty: ReadOnlyProperty<string>;
        toggleSnapToGridStringProperty: ReadOnlyProperty<string>;
        toggleRayArrowsStringProperty: ReadOnlyProperty<string>;
        toggleRayStubsStringProperty: ReadOnlyProperty<string>;
      };
    };
  } {
    const instructionStrings = stringProperties.instructions;
    return {
      sections: {
        parameterAdjustmentStringProperty: instructionStrings.sections.parameterAdjustmentStringProperty,
        toolsStringProperty: instructionStrings.sections.toolsStringProperty,
      },
      adjust: {
        removeSelectedElementStringProperty: instructionStrings.adjust.removeSelectedElementStringProperty,
        undoActionStringProperty: instructionStrings.adjust.undoActionStringProperty,
        redoActionStringProperty: instructionStrings.adjust.redoActionStringProperty,
      },
      tools: {
        toggleMeasuringTapeStringProperty: instructionStrings.tools.toggleMeasuringTapeStringProperty,
        toggleProtractorStringProperty: instructionStrings.tools.toggleProtractorStringProperty,
        toggleExtendedRaysStringProperty: instructionStrings.tools.toggleExtendedRaysStringProperty,
        toggleShowHandlesStringProperty: instructionStrings.tools.toggleShowHandlesStringProperty,
        toggleFocalMarkersStringProperty: instructionStrings.tools.toggleFocalMarkersStringProperty,
        toggleGridStringProperty: instructionStrings.tools.toggleGridStringProperty,
        toggleSnapToGridStringProperty: instructionStrings.tools.toggleSnapToGridStringProperty,
        toggleRayArrowsStringProperty: instructionStrings.tools.toggleRayArrowsStringProperty,
        toggleRayStubsStringProperty: instructionStrings.tools.toggleRayStubsStringProperty,
      },
      a11y: {
        adjust: {
          removeSelectedElementStringProperty: instructionStrings.a11y.adjust.removeSelectedElementStringProperty,
          undoActionStringProperty: instructionStrings.a11y.adjust.undoActionStringProperty,
          redoActionStringProperty: instructionStrings.a11y.adjust.redoActionStringProperty,
        },
        tools: {
          toggleMeasuringTapeStringProperty: instructionStrings.a11y.tools.toggleMeasuringTapeStringProperty,
          toggleProtractorStringProperty: instructionStrings.a11y.tools.toggleProtractorStringProperty,
          toggleExtendedRaysStringProperty: instructionStrings.a11y.tools.toggleExtendedRaysStringProperty,
          toggleShowHandlesStringProperty: instructionStrings.a11y.tools.toggleShowHandlesStringProperty,
          toggleFocalMarkersStringProperty: instructionStrings.a11y.tools.toggleFocalMarkersStringProperty,
          toggleGridStringProperty: instructionStrings.a11y.tools.toggleGridStringProperty,
          toggleSnapToGridStringProperty: instructionStrings.a11y.tools.toggleSnapToGridStringProperty,
          toggleRayArrowsStringProperty: instructionStrings.a11y.tools.toggleRayArrowsStringProperty,
          toggleRayStubsStringProperty: instructionStrings.a11y.tools.toggleRayStubsStringProperty,
        },
      },
    };
  }
}
