/**
 * OpticsLabConstants.ts
 *
 * Central repository for every named numeric constant used across the
 * OpticsLab simulation.  Colour strings and computed expressions (e.g.
 * `2 * Math.PI`) remain inline where they appear, but every bare number
 * that carries semantic meaning lives here.
 *
 * Sections
 * ────────
 *  1. App chrome (existing)
 *  2. Coordinate / scale
 *  3. Physics / simulation defaults
 *  4. Ray canvas rendering
 *  5. Edit-panel UI
 *  6. Slider ranges
 *  7. Drag handles
 *  8. Mirror & blocker rendering
 *  9. Glass / lens rendering
 * 10. Light-source rendering
 * 11+. Grid, gratings, detectors, fiber, carousel, fonts, …
 */

import { PhetFont } from "scenerystack/scenery-phet";
import { GREEN_WAVELENGTH } from "./common/model/light-sources/LightSourceConstants.js";
import OpticsLabNamespace from "./OpticsLabNamespace.js";

// ── 1. App chrome ─────────────────────────────────────────────────────────────

export const PANEL_CORNER_RADIUS = 8;
export const RESET_BUTTON_MARGIN = 10;

const BUTTON_X_MARGIN = 8;
const BUTTON_Y_MARGIN = 6;
const BUTTON_MIN_CONTENT_SIZE = 18;
const TOUCH_AREA_DILATION = 5;
const MOUSE_AREA_DILATION = 2;

export const CONTROL_ICON_SIZE = 20;
const CONTROL_PANEL_ROWS_SPACING = 12;
const CONTROL_PANEL_X_MARGIN = 12;
const CONTROL_PANEL_Y_MARGIN = 12;

// ── 2. Coordinate / scale ─────────────────────────────────────────────────────

/** Screen pixels per model metre. */
export const PIXELS_PER_METER = 100;

// ── 11. Grid ──────────────────────────────────────────────────────────────────

/** Default spacing between grid lines, in model metres. */
export const GRID_SPACING_M = 1;

/** Minimum allowed grid spacing (model metres). */
export const GRID_SPACING_MIN_M = 0.1;

/** Maximum allowed grid spacing (model metres). */
export const GRID_SPACING_MAX_M = 2.0;

/**
 * Fraction of a grid cell within which a dragged element snaps to the
 * nearest grid line.  0.35 means snap triggers within ±35 % of spacing.
 */
export const GRID_SNAP_THRESHOLD_FRACTION = 0.35;

// ── 2b. Track snap ───────────────────────────────────────────────────────────

/** Perpendicular distance (model metres) within which an element snaps to a track. */
export const TRACK_SNAP_DISTANCE_M = 0.15;
/** Perpendicular distance (model metres) beyond which a snapped element breaks free. */
export const TRACK_BREAK_DISTANCE_M = 0.3;

// ── 3. Physics / simulation defaults ─────────────────────────────────────────

export const DEFAULT_REFRACTIVE_INDEX = 1.5;
/** Cauchy B dispersion coefficient (µm²). */
export const DEFAULT_CAUCHY_B = 0.004;
/** Converts nm² → µm² in the Cauchy dispersion equation. */
export const CAUCHY_WAVELENGTH_FACTOR = 1e-6;
/** Wavelength (nm) at which an element's refractive index is specified: the yellow sodium line. */
export const REFRACTIVE_INDEX_REFERENCE_WAVELENGTH_NM = 589;
/** Default focal length for ideal optics (metres). */
export const DEFAULT_FOCAL_LENGTH = 1.0;

export const DEFAULT_MAX_RAY_DEPTH = 200;

/**
 * Startup default for the `maximumLightRayDepth` query parameter.
 * Distinct from `DEFAULT_MAX_RAY_DEPTH` (scene / tracer default when unset).
 */
export const QUERY_DEFAULT_MAX_RAY_DEPTH = 50;

/** Allowed range for `OpticsScene.maxRayDepthProperty` and `maximumLightRayDepth` query parameter (integer). */
export const MAX_RAY_DEPTH_PROPERTY_MIN = 1;
export const MAX_RAY_DEPTH_PROPERTY_MAX = 500;

/**
 * Length / distance below which a segment or vector is treated as degenerate
 * (model metres). Used for near-zero guards across model and view code.
 */
export const LENGTH_DEGENERATE_M = 1e-10;

/** Maximum number of undo history entries retained by CommandHistory. */
export const MAX_HISTORY_SIZE = 100;

export const DEFAULT_MIN_BRIGHTNESS = 0.01;
export const DEFAULT_RAY_DENSITY = 0.5;
export const RAY_DENSITY_MIN = 0.2;
export const RAY_DENSITY_MAX = 5.0;
/** Distance used as "optical infinity" in ray-tracer geometry (model units). */
export const FAR_DISTANCE = 10000;

/**
 * Hard cap on the total number of ray segments produced in a single trace.
 * Prevents a resonating cavity (e.g. two mirrors + beam splitter at high ray
 * density / depth) from flooding the BFS queue and freezing the main thread.
 */
export const MAX_TOTAL_SEGMENTS = 50_000;

// ── 4. Ray canvas rendering ───────────────────────────────────────────────────

/** Extension / virtual-ray colour components. */
export const EXT_R = 140;
export const EXT_G = 140;
export const EXT_B = 140;

export const RAY_LINE_WIDTH = 1.5;
export const EXT_LINE_WIDTH = 0.8;
/** Dash pattern for extension (virtual) rays: [dash, gap] in px. */
export const EXT_LINE_DASH = [4, 4];
/** brightness → alpha multiplier for forward rays. */
export const RAY_ALPHA_SCALE = 1.2;
/** brightness → alpha multiplier for extension rays. */
export const EXT_ALPHA_SCALE = 0.35;
/** Alpha below which a segment is skipped entirely. */
export const RAY_ALPHA_SKIP = 0.005;
/** Margin (px) around canvas bounds for clipping — avoids visible pop-in at edges. */
export const RAY_CLIP_MARGIN_PX = 50;
/** Number of alpha buckets for batching draw calls (→ alpha granularity = 1/n). */
export const RAY_ALPHA_BUCKETS = 20;
/** Distance threshold (pixels) for image-convergence grid quantization. */
export const RAY_CONVERGENCE_THRESHOLD = 5;

/** Default length (px) of a ray stub in "ray stubs" display mode. */
export const RAY_STUB_LENGTH_DEFAULT_PX = 50;
/** Minimum allowed ray-stub length (px). */
export const RAY_STUB_LENGTH_MIN_PX = 10;
/** Maximum allowed ray-stub length (px). */
export const RAY_STUB_LENGTH_MAX_PX = 200;

// ── 5. Edit-panel UI ──────────────────────────────────────────────────────────

export const PANEL_BOTTOM_MARGIN = 10;
export const PANEL_X_MARGIN = 12;
export const PANEL_Y_MARGIN = 8;

export const SLIDER_TRACK_WIDTH = 75;
export const SLIDER_TRACK_HEIGHT = 4;
export const SLIDER_THUMB_WIDTH = 10;
export const SLIDER_THUMB_HEIGHT = 20;

export const PANEL_CONTENT_SPACING = 8;

// ── 6. Slider ranges ──────────────────────────────────────────────────────────

export const BRIGHTNESS_MIN = 0.05;
export const BRIGHTNESS_MAX = 2;
/** Step size for brightness NumberControls. */
export const BRIGHTNESS_CONTROL_DELTA = 0.05;

export const WAVELENGTH_MIN_NM = 380;
export const WAVELENGTH_MAX_NM = 780;

export const EMISSION_ANGLE_MIN_DEG = 5;
export const EMISSION_ANGLE_MAX_DEG = 360;

export const DIVERGENCE_MIN_DEG = 0;
export const DIVERGENCE_MAX_DEG = 90;

/** Default divergence half-angle (degrees) for newly created divergent beams. */
export const DIVERGENT_BEAM_DEFAULT_EMIS_ANGLE_DEG = 10;

/** Element rotation / angle NumberControl bounds (degrees). */
export const ELEMENT_ANGLE_MIN_DEG = 0;
export const ELEMENT_ANGLE_MAX_DEG = 360;

export const SPHERICAL_RADIUS_MIN = -20;
export const SPHERICAL_RADIUS_MAX = 20;
export const SPHERICAL_R1_FALLBACK = 5;
export const SPHERICAL_R2_FALLBACK = -5;
/** Minimum radius-of-curvature magnitude for constrained (symmetric/plano) lens sliders. */
export const CONSTRAINED_LENS_RADIUS_MIN = 0.5;

export const REFRACTIVE_INDEX_MIN = 1;
export const REFRACTIVE_INDEX_MAX = 3;
/** Step size for refractive-index NumberControls. */
export const REFRACTIVE_INDEX_DELTA = 0.05;

/** Prism size / leg-length NumberControl bounds (model metres). */
export const PRISM_SIZE_MIN_M = 0.1;
export const PRISM_SIZE_MAX_M = 2.0;
/** Step size for prism size / leg-length NumberControls. */
export const PRISM_SIZE_DELTA = 0.05;

/** Dimensional glass (slab / parallelogram / Dove) width bounds (model metres). */
export const DIMENSIONAL_GLASS_WIDTH_MIN_M = 0.1;
export const DIMENSIONAL_GLASS_WIDTH_MAX_M = 3.0;
/** Dimensional glass height bounds (model metres). */
export const DIMENSIONAL_GLASS_HEIGHT_MIN_M = 0.1;
export const DIMENSIONAL_GLASS_HEIGHT_MAX_M = 2.0;
/** Step size for dimensional-glass width/height NumberControls. */
export const DIMENSIONAL_GLASS_SIZE_DELTA = 0.05;

export const ARC_MIRROR_RADIUS_MIN = 0.1;
export const ARC_MIRROR_RADIUS_MAX = 20;

/** Curvature display (κ = 1/R) slider ranges, in m⁻¹. */
export const ARC_MIRROR_CURVATURE_MIN = 0.05; // = 1/ARC_MIRROR_RADIUS_MAX
export const ARC_MIRROR_CURVATURE_MAX = 10; // = 1/ARC_MIRROR_RADIUS_MIN
/** Curvature range for symmetric/plano lenses whose magnitude is constrained ≥ 0.5 m. */
export const CONSTRAINED_CURVATURE_MIN = 0.05; // = 1/SPHERICAL_RADIUS_MAX
export const CONSTRAINED_CURVATURE_MAX = 2; // = 1/CONSTRAINED_LENS_RADIUS_MIN
/** Curvature range for the general SphericalLens (signed). */
export const SPHERICAL_CURVATURE_MIN = -10; // m⁻¹
export const SPHERICAL_CURVATURE_MAX = 10; // m⁻¹

/** Focal-length slider bounds in metres (displayed; stored as ×100 in model). */
export const FOCAL_LENGTH_MIN_M = -3;
export const FOCAL_LENGTH_MAX_M = 3;
/** Focal-length step, and the smallest magnitude offered: zero is not a focal length. */
export const FOCAL_LENGTH_STEP_M = 0.1;

/** Length slider bounds for line-segment elements (blocker, flat mirror, ideal lens/mirror). */
export const SEGMENT_LENGTH_MIN = 0.1;
export const SEGMENT_LENGTH_MAX = 5.0;

// ── 7. Drag handles ───────────────────────────────────────────────────────────

export const HANDLE_RADIUS = 6; // px – fixed visual size
export const HANDLE_LINE_WIDTH = 1.5;
/** Half-width (px) of the invisible filled rectangle used as the drag target for line-segment elements. */
export const LINE_HIT_HALF_WIDTH_PX = 10;

/** Padding (px) around content bounds for the selection rectangle. */
export const SELECTION_PAD_PX = 8;

/** Radius (px) of real/virtual image markers in images mode. Same visual size as HANDLE_RADIUS. */
export const IMAGE_MARKER_RADIUS_PX = 6;
/** Gap (px) between image marker edge and its label. */
const IMAGE_LABEL_GAP_PX = 3;
/** Horizontal offset (px) from image marker centre to label. */
export const IMAGE_LABEL_OFFSET_X_PX = IMAGE_MARKER_RADIUS_PX + IMAGE_LABEL_GAP_PX;

// ── 8. Mirror & blocker rendering ────────────────────────────────────────────

/** Shared back-face stroke width for mirrors and blockers. */
export const MIRROR_BACK_WIDTH = 5;
/** Shared front-face stroke width for mirrors and blockers. */
export const MIRROR_FRONT_WIDTH = 2.5;

export const ARC_MIRROR_SAMPLE_COUNT = 60;
export const PARABOLIC_MIRROR_SEGMENT_COUNT = 80;

export const IDEAL_MIRROR_LINE_WIDTH = 3;
export const IDEAL_MIRROR_TICK_LINE_WIDTH = 1.5;
export const IDEAL_MIRROR_TICK_LENGTH_M = 0.06;
export const IDEAL_MIRROR_TICK_COUNT = 5;

/** Size of the focal-point diamond marker on mirrors and lenses (model metres, half-diagonal). */
export const MIRROR_FOCAL_MARKER_SIZE_M = 0.03;

/** Half-length of the alignment dash line drawn at the midpoint of ideal lens/mirror (model metres). */
export const ALIGNMENT_MARK_HALF_LENGTH_M = 0.12;
/** Line width for the alignment dash mark. */
export const ALIGNMENT_MARK_LINE_WIDTH = 1;
/** Dash pattern [dash, gap] in view pixels for the alignment mark. */
export const ALIGNMENT_MARK_LINE_DASH = [4, 3];

// ── 9. Glass / lens rendering ─────────────────────────────────────────────────

/**
 * Fraction of the lens aperture used as the default centre-thickness when
 * constructing a new SphericalLens.  thickness = aperture × this value.
 */
export const SPHERICAL_LENS_THICKNESS_SCALE = 0.3;

/**
 * Minimum allowed centre-thickness (m) when constructing a new SphericalLens.
 * Applied as: thickness = max(aperture × SPHERICAL_LENS_THICKNESS_SCALE, this).
 */
export const SPHERICAL_LENS_THICKNESS_MIN_M = 0.2;

export const IDEAL_LENS_LINE_WIDTH = 3;
export const IDEAL_LENS_ARROW_SIZE_M = 0.2;
/** arrowPath lineWidth = IDEAL_LENS_LINE_WIDTH * this factor. */
export const IDEAL_LENS_ARROW_WIDTH_FACTOR = 1.5;
/** Arrowhead arm cross-width = IDEAL_LENS_ARROW_SIZE_M * this factor. */
export const IDEAL_LENS_ARROW_ARM_FACTOR = 0.5;

/** Stroke width for circle-glass and polygon-glass outlines. */
export const GLASS_STROKE_WIDTH = 1.5;

/** Radius (px) of add-vertex button on prism edges. */
export const PRISM_EDGE_ADD_RADIUS = 5;
/** Radius (px) of remove-vertex button on prism handles. */
export const PRISM_VERTEX_REMOVE_RADIUS = 4;

export const HALF_PLANE_BORDER_WIDTH = 2;
/** Distance (px) the boundary line extends beyond the handles on each end. */
export const HALF_PLANE_LINE_EXTEND_PX = 5000;
/** Distance (px) the glass-side fill extends from the boundary. */
export const HALF_PLANE_GLASS_DEPTH_PX = 5000;

/** Minimum path.length for a fully-built spherical lens. */
export const SPHERICAL_MIN_VERTEX_COUNT = 6;

/** Minimum optical-axis separation between arc apices (m); prevents curvature handle crossing. */
export const SPHERICAL_CURVATURE_D_MIN = 0.005;
/** Half-extent used when searching for aperture boundary points (model units). */
export const SPHERICAL_LENS_APERTURE_SEARCH_HALF_EXTENT = 10;

// Rotation handle (spherical lens) ────────────────────────────────────────────
/** Same visual size as HANDLE_RADIUS. */
export const ROTATION_HANDLE_RADIUS = 6;
export const ROTATION_INDICATOR_RADIUS = 14; // px – curved-arrow orbit radius
export const ROTATION_INDICATOR_LINE_WIDTH = 1.5;
export const ROTATION_INDICATOR_ARROW_SIZE = 4; // px – arrowhead arm length
/** Start angle (rad) of the curved rotation-indicator arc (−135°). */
export const ROTATION_INDICATOR_START_ANGLE = -Math.PI * 0.75;
/** End angle (rad) of the curved rotation-indicator arc (+135°). */
export const ROTATION_INDICATOR_END_ANGLE = Math.PI * 0.75;
/** Half-spread angle (rad) between the two arrowhead arms. */
export const ROTATION_INDICATOR_ARROW_SPREAD = 0.5;

// Typed prism drag constraints ─────────────────────────────────────────────────
/** Minimum allowed distance from centroid to any vertex (model metres). */
export const PRISM_MIN_VERTEX_DIST_M = 0.05;
/** Minimum top-face width of a Dove prism (width − height, model metres). */
export const DOVE_MIN_TOP_FACE_M = 0.05;
/** Distance threshold below which a vertex position is considered degenerate (model metres). Same as LENGTH_DEGENERATE_M. */
export const PRISM_DEGENERATE_DIST = 1e-10;
/** Drag-delta magnitude below which a rotation drag move is ignored (model metres). */
export const ROTATION_DRAG_DELTA_MIN = 1e-12;

/**
 * Minimum optical-axis offset (m) of a plano/symmetric lens apex from the
 * mid-plane. Prevents the apex from crossing flat during curvature drags.
 */
export const LENS_APEX_MIN_OFFSET_M = 0.02;

// ── 10. Light-source rendering ────────────────────────────────────────────────

/** Stroke width for the central glow disc circle (point & arc sources). */
export const SOURCE_GLOW_STROKE_WIDTH = 2;

// Point source ────────────────────────────────────────────────────────────────
export const POINT_SOURCE_GLOW_RADIUS_PX = 14;
export const POINT_SOURCE_SPOKE_LINE_WIDTH = 1.2;
export const POINT_SOURCE_SPOKE_COUNT = 12;
export const POINT_SOURCE_SPOKE_OUTER_PX = 26;

// Beam source ─────────────────────────────────────────────────────────────────
export const BEAM_SOURCE_SHIELD_WIDTH = 6;
export const BEAM_SOURCE_BEAM_WIDTH = 3;
export const BEAM_SOURCE_DIV_LINE_WIDTH = 1.2;
export const BEAM_SOURCE_DIV_ARM_LENGTH_M = 0.8;

// Arc light source ────────────────────────────────────────────────────────────
export const ARC_SOURCE_RIM_RADIUS_M = 0.4;
export const ARC_SOURCE_GLOW_RADIUS_PX = 12;
export const ARC_SOURCE_SECTOR_LINE_WIDTH = 1.5;
export const ARC_SOURCE_RIM_LINE_WIDTH = 1;
export const ARC_SOURCE_BOUNDARY_LINE_WIDTH = 1.2;
export const ARC_SOURCE_SPOKE_LINE_WIDTH = 1.1;
export const ARC_SOURCE_SPOKE_COUNT = 12;
export const ARC_SOURCE_SECTOR_SAMPLE_N = 48;
/** emissionAngle gap below 2π that still counts as a full circle. */
export const ARC_SOURCE_FULL_CIRCLE_GAP = 1e-4;
/** Pixel inset from view-rim to spoke outer endpoint. */
export const ARC_SOURCE_SPOKE_OUTER_OFFSET_PX = 4;
export const ARC_SOURCE_MIN_SPOKE_COUNT = 2;
export const ARC_SOURCE_MIN_EMISSION_ANGLE = 0.01;

// Continuous-spectrum source ──────────────────────────────────────────────────
export const CONT_SPECTRUM_RADIUS_PX = 9;
export const CONT_SPECTRUM_STROKE_WIDTH = 2.5;
export const CONT_SPECTRUM_DIR_LINE_WIDTH = 1.5;
export const CONT_SPECTRUM_ARROW_LINE_WIDTH = 1.5;
export const CONT_SPECTRUM_ARROW_ARM_M = 0.1;
/** Arrowhead cross-width = CONT_SPECTRUM_ARROW_ARM_M * this factor. */
export const CONT_SPECTRUM_ARROW_ARM_FACTOR = 0.4;
/** Wavelengths sampled for the rainbow disc and icon (nm). */
export const CONT_SPECTRUM_SAMPLE_WL = [380, 440, 490, 530, 580, 625, 700] as const;

// Single-ray source ───────────────────────────────────────────────────────────
export const SINGLE_RAY_ORIGIN_RADIUS_PX = 9;
export const SINGLE_RAY_ORIGIN_STROKE_WIDTH = 2;
export const SINGLE_RAY_DIR_LINE_WIDTH = 1.5;
export const SINGLE_RAY_ARROW_LINE_WIDTH = 1.5;
export const SINGLE_RAY_ARROW_ARM_M = 0.1;

/** Arrowhead cross-width = SINGLE_RAY_ARROW_ARM_M * this factor. */
export const SINGLE_RAY_ARROW_ARM_FACTOR = 0.4;

// ── 12. Grating rendering ────────────────────────────────────────────────────

/**
 * Minimum normalised sinc² intensity for a diffraction order to be traced.
 * Weaker propagating orders are omitted; their share of the incident power is
 * counted as truncation rather than added to the orders that remain.
 */
export const GRATING_MIN_DIFFRACTION_INTENSITY = 0.001;

/** Number of groove ticks drawn on the transmission grating visual. */
export const TRANSMISSION_GRATING_TICK_COUNT = 12;
/** Half-length of each tick mark in pixels. */
export const TRANSMISSION_GRATING_TICK_HALF_PX = 4;
/** Number of groove hatch marks drawn on the reflection grating visual. */
export const REFLECTION_GRATING_GROOVE_COUNT = 14;
/** Length of each groove hatch mark in pixels. */
export const REFLECTION_GRATING_GROOVE_LENGTH_PX = 6;

/** Default groove density for new gratings (lines / mm). */
export const GRATING_DEFAULT_LINES_DENSITY = 600;
/** Default wavelength (nm) used when a grating ray carries no wavelength. */
export const GRATING_DEFAULT_WAVELENGTH_NM = GREEN_WAVELENGTH;
/** Maximum diffraction order to compute. */
export const GRATING_MAX_DIFFRACTION_ORDER = 10;
/** Default slit-width / line-spacing ratio for new gratings. */
export const GRATING_DEFAULT_DUTY_CYCLE = 0.5;
/** Groove-density NumberControl bounds (lines / mm). */
export const GRATING_LINES_DENSITY_MIN = 1;
export const GRATING_LINES_DENSITY_MAX = 2500;
/** Duty-cycle NumberControl bounds and step. */
export const GRATING_DUTY_CYCLE_MIN = 0.01;
export const GRATING_DUTY_CYCLE_MAX = 0.99;
export const GRATING_DUTY_CYCLE_DELTA = 0.01;

// ── 13. Apertured Parabolic Mirror ───────────────────────────────────────────

/** Default half-width (m) of the central aperture for new AperturedParabolicMirror instances. */
export const APERTURED_MIRROR_APERTURE_DEFAULT_M = 0.15;
/** Minimum aperture half-width (m) for the slider. */
export const APERTURED_MIRROR_APERTURE_MIN_M = 0.0;
/** Maximum aperture half-width (m) for the slider. */
export const APERTURED_MIRROR_APERTURE_MAX_M = 0.5;
/**
 * Maximum fraction of the mirror's chord half-width that the effective
 * aperture may reach.  Clamping below 1.0 ensures at least a sliver of
 * reflecting surface always remains.
 */
export const APERTURED_MIRROR_MAX_APERTURE_FRACTION = 0.99;

// ── 14. Detector ─────────────────────────────────────────────────────────────

export const DETECTOR_CHART_WIDTH = 200;
export const DETECTOR_CHART_HEIGHT = 120;
/** Default number of histogram bins for the detector irradiance chart. */
export const DETECTOR_NUM_BINS = 50;
/** Minimum allowed bin count for the detector histogram slider. */
export const DETECTOR_BINS_MIN = 5;
/** Maximum allowed bin count for the detector histogram slider. */
export const DETECTOR_BINS_MAX = 200;
/** Duration (seconds) of a single acquisition pass. */
export const ACQUISITION_DURATION_S = 2.0;
/** Number of extra model-only simulation passes per animation frame during acquisition. */
export const ACQUISITION_PASSES_PER_FRAME = 100;
/** Initial horizontal offset (px) of the floating chart from the detector midpoint. */
export const DETECTOR_INITIAL_CHART_OFFSET_X = 200;
/** Initial vertical offset (px) of the floating chart from the detector midpoint. */
export const DETECTOR_INITIAL_CHART_OFFSET_Y = 10;
/** Controls the Bézier bulge of the wire connecting detector to chart. */
export const DETECTOR_WIRE_NORMAL_MAGNITUDE = 40;
/**
 * Maximum hit samples retained by a detector (reservoir sampling).
 * Caps memory while keeping a uniform random sample of irradiance hits.
 */
export const DETECTOR_MAX_HITS = 2000;
/** Headroom factor applied above the max bin value when autoscaling the chart Y axis. */
export const DETECTOR_CHART_Y_HEADROOM = 1.25;

// ── 14. Glass model defaults ─────────────────────────────────────────────────

export const SLAB_GLASS_DEFAULT_WIDTH_M = 0.84;
export const SLAB_GLASS_DEFAULT_HEIGHT_M = 0.3;
export const DOVE_PRISM_DEFAULT_WIDTH_M = 0.78;
export const DOVE_PRISM_DEFAULT_HEIGHT_M = 0.36;
export const EQUILATERAL_PRISM_DEFAULT_SIZE_M = 0.5;
/** Default leg length (m) for newly created RightAnglePrism instances. */
export const RIGHT_ANGLE_PRISM_DEFAULT_LEG_LENGTH_M = 0.54;
/** Default leg length (m) for newly created PorroPrism instances. */
export const PORRO_PRISM_DEFAULT_LEG_LENGTH_M = 0.6;
/** Default width (m) for newly created ParallelogramPrism instances. */
export const PARALLELOGRAM_PRISM_DEFAULT_WIDTH_M = 0.54;
/** Default height (m) for newly created ParallelogramPrism instances. */
export const PARALLELOGRAM_PRISM_DEFAULT_HEIGHT_M = 0.42;

// ── 15. ContinuousSpectrumSource defaults ────────────────────────────────────

/** Same lower bound as WAVELENGTH_MIN_NM. */
export const CONT_SPECTRUM_DEFAULT_WL_MIN_NM = 380;
export const CONT_SPECTRUM_DEFAULT_WL_STEP_NM = 10;
export const CONT_SPECTRUM_DEFAULT_WL_MAX_NM = 700;
export const CONT_SPECTRUM_DEFAULT_BRIGHTNESS = 0.5;
/**
 * Scales per-ray alpha when drawing continuous-spectrum rays with additive
 * blending (`lighter`); keeps individual rays faint while overlaps read white.
 */
export const CONT_SPECTRUM_RAY_ALPHA_MULTIPLIER = 0.055;

// ── 16. Fiber Optic defaults ──────────────────────────────────────────────────

/** Default half-width (m) of the fiber optic cladding boundary. */
export const FIBER_OPTIC_DEFAULT_OUTER_RADIUS_M = 0.04;
/** Minimum allowed outer radius (m). */
export const FIBER_OPTIC_OUTER_RADIUS_MIN_M = 0.01;
/** Maximum allowed outer radius (m). */
export const FIBER_OPTIC_OUTER_RADIUS_MAX_M = 0.25;
/**
 * Default core-radius fraction for new FiberOpticElement instances.
 * coreRadius = outerRadius × this value.
 */
export const FIBER_CORE_RADIUS_FRACTION_DEFAULT = 0.45;
/** Core-radius-fraction NumberControl bounds and step. */
export const FIBER_CORE_FRACTION_MIN = 0.05;
export const FIBER_CORE_FRACTION_MAX = 0.95;
export const FIBER_CORE_FRACTION_DELTA = 0.05;
/** Catmull–Rom tension used when sampling the fiber centreline spline. */
export const FIBER_SPLINE_TENSION = 0.5;
/** Sample intervals per Catmull–Rom segment when building the fiber ribbon. */
export const FIBER_SAMPLES_PER_SEGMENT = 8;

// ── 17. Carousel ─────────────────────────────────────────────────────────────

/** Icon bounding box size (px) for carousel item icons. */
export const CAROUSEL_ICON_SIZE_PX = 40;
export const CAROUSEL_ITEMS_PER_PAGE = 6;
export const CAROUSEL_ITEM_SPACING = 10;
export const CAROUSEL_ITEM_MARGIN = 8;
export const CAROUSEL_CORNER_RADIUS = 8;
export const CAROUSEL_PAGE_CONTROL_DOT_RADIUS = 4;
export const CAROUSEL_PAGE_CONTROL_DOT_SPACING = 8;
/** Gap (px) between the left edge of the visible area and the page control. */
export const CAROUSEL_PAGE_CONTROL_MARGIN = 8;
/** Gap (px) between the page control right edge and the carousel left edge. */
export const CAROUSEL_OFFSET_FROM_PAGE_CONTROL = 6;
/** Default half-size (m) of newly created elements. */
export const CAROUSEL_DEFAULT_HALF_SIZE_M = 0.6;

// ── 17. RayTracingCommonView / UI layout ────────────────────────────────────────────

/** Gap (px) between the carousel bottom edge and the grid scale indicator. */
export const GRID_SCALE_INDICATOR_MARGIN = 10;

export const PROTRACTOR_SCALE = 0.5;
export const RAY_DENSITY_DELTA = 0.05;
/** AccordionBox expand/collapse button x-margin. */
export const ACCORDION_BUTTON_X_MARGIN = 8;
/** AccordionBox expand/collapse button y-margin. */
export const ACCORDION_BUTTON_Y_MARGIN = 6;
/** AccordionBox spacing between title and content. */
export const ACCORDION_CONTENT_Y_SPACING = 6;
/** VBox spacing inside the accordion content. */
export const ACCORDION_CONTENT_SPACING = 8;

// ── 18. Keyboard shortcuts overlay ───────────────────────────────────────────

export const KEYBOARD_HELP_TEXT_MAX_WIDTH = 1000;

// ── 19. SymmetricWavelengthThumb ─────────────────────────────────────────────

/** Outline stroke width of the bowtie thumb shape. */
export const WAVELENGTH_THUMB_OUTLINE_WIDTH = 0.75;
/** Touch/mouse area dilation (px) on each axis for the wavelength thumb. */
export const WAVELENGTH_THUMB_HIT_AREA_DILATION = 4;

// ── 20. EditControlFactory ───────────────────────────────────────────────────

/** Step size for the wavelength (λ) number control. */
export const WAVELENGTH_CONTROL_DELTA = 1;
/** Step size for the grating lines-density number control. */
export const LINES_DENSITY_CONTROL_DELTA = 10;

// ── 21. Component factory — default construction parameters ───────────────────
//
// These values define the physics parameters and initial geometry used when
// ComponentFactory creates a fresh instance of each optical element type.

/** Default glass/lens refractive index for newly created elements. Same as DEFAULT_REFRACTIVE_INDEX. */
export const DEFAULT_COMPONENT_GLASS_INDEX = 1.5;
/** Default radius of curvature (m) for the convex surface of new biconvex / plano-convex lenses. */
export const DEFAULT_CONVEX_RADIUS_M = 1.2;
/** Default radius of curvature (m) for the concave surface of new biconcave / plano-concave lenses. */
export const DEFAULT_BICONCAVE_RADIUS_M = -1.2;
/** Default focal length (m) for a newly created ideal lens. */
export const DEFAULT_IDEAL_LENS_FOCAL_M = 1.2;
/** Default focal length (m) for a newly created ideal curved mirror. */
export const DEFAULT_IDEAL_MIRROR_FOCAL_M = 0.8;

/** Default brightness for newly created beam and divergent-beam sources. */
export const DEFAULT_BEAM_BRIGHTNESS = 0.5;
/**
 * Default wavelength (nm) for newly created beam, divergent-beam, and
 * single-ray sources.  532 nm corresponds to a standard green (Nd:YAG) laser.
 */
export const DEFAULT_BEAM_WAVELENGTH_NM = GREEN_WAVELENGTH;
/** Beam-splitter transmission NumberControl bounds. */
export const BEAM_SPLITTER_TRANSMIT_MIN = 0;
export const BEAM_SPLITTER_TRANSMIT_MAX = 1;
/** Step size for beam-splitter transmission NumberControls. */
export const BEAM_SPLITTER_TRANSMIT_DELTA = 0.05;
/** Default brightness for newly created single-ray sources. */
export const DEFAULT_SINGLE_RAY_BRIGHTNESS = 1;
/** Default opening half-angle (rad) for newly created arc light sources. */
export const DEFAULT_ARC_CONE_HALF_ANGLE_RAD = Math.PI / 6;
/** Default brightness for newly created arc light sources. */
export const DEFAULT_ARC_BRIGHTNESS = 0.5;
/** Default brightness for newly created point sources. */
export const DEFAULT_POINT_SOURCE_BRIGHTNESS = 0.6;
/** Default transmission ratio for newly created beam-splitter elements. */
export const DEFAULT_BEAM_SPLITTER_TRANSMIT = 0.5;

// Factory shape-scale multipliers — fractions of CAROUSEL_DEFAULT_HALF_SIZE_M ─

/** Fraction of the carousel half-size used as the radius of a new circle-glass element. */
export const FACTORY_CIRCLE_GLASS_RADIUS_SCALE = 0.7;
/** Fraction of the carousel half-size for the apex y-offset of a free-form prism. */
export const FACTORY_PRISM_APEX_SCALE = 0.8;
/** Fraction of the carousel half-size for the base corner x-offset of a free-form prism. */
export const FACTORY_PRISM_BASE_CORNER_SCALE = 0.7;
/** Fraction of the carousel half-size for the base y-depth of a free-form prism. */
export const FACTORY_PRISM_BASE_DEPTH_SCALE = 0.6;
/** Size multiplier for a newly created equilateral prism relative to the carousel half-size. */
export const FACTORY_EQUILATERAL_SCALE = 0.8;
/** Size multiplier for a newly created right-angle prism relative to the carousel half-size. */
export const FACTORY_RIGHT_ANGLE_SCALE = 0.9;
/** Size multiplier for a newly created Porro prism relative to the carousel half-size. */
export const FACTORY_PORRO_SCALE = 1.0;
/** Width multiplier for a newly created slab glass relative to the carousel half-size. */
export const FACTORY_SLAB_WIDTH_SCALE = 1.4;
/** Thickness multiplier for a newly created slab glass relative to the carousel half-size. */
export const FACTORY_SLAB_THICKNESS_SCALE = 0.5;
/** Width multiplier for a newly created parallelogram prism relative to the carousel half-size. */
export const FACTORY_PARALLELOGRAM_WIDTH_SCALE = 0.9;
/** Skew offset multiplier for a newly created parallelogram prism relative to the carousel half-size. */
export const FACTORY_PARALLELOGRAM_SKEW_SCALE = 0.7;
/** Length multiplier for a newly created Dove prism relative to the carousel half-size. */
export const FACTORY_DOVE_LENGTH_SCALE = 1.3;
/** Thickness multiplier for a newly created Dove prism relative to the carousel half-size. */
export const FACTORY_DOVE_THICKNESS_SCALE = 0.6;
/** Half-span multiplier for a newly created half-plane glass relative to the carousel half-size. */
export const FACTORY_HALF_PLANE_SPAN_SCALE = 1.5;
/** Bulge-point x-offset multiplier for new arc/parabolic mirror and detector elements. */
export const FACTORY_CURVED_MIRROR_BULGE_SCALE = 0.5;
/** Notch half-size multiplier for a newly created aperture element. */
export const FACTORY_APERTURE_NOTCH_SCALE = 0.2;
/** Diagonal half-size multiplier for a newly created beam-splitter element. */
export const FACTORY_BEAM_SPLITTER_DIAG_SCALE = 0.7;
/** Length multiplier for the fiber-optic element relative to the carousel half-size. */
export const FACTORY_FIBER_OPTIC_LENGTH_SCALE = 1.5;

// ── 22. Element archetype defaults ────────────────────────────────────────────

/**
 * Wavelength (nm) used when a ray segment has no wavelength (canvas/SVG
 * rendering fallback) and in the PhET-iO group archetype element state.
 */
export const FALLBACK_RAY_WAVELENGTH_NM = 550;
/**
 * Wavelength (nm) used in the PhET-iO group archetype element state.
 * Same as FALLBACK_RAY_WAVELENGTH_NM.
 */
export const ARCHETYPE_DEFAULT_WAVELENGTH_NM = 550;

// ── 22b. Observer defaults ───────────────────────────────────────────────────

/** Default observer position X (model metres). */
export const DEFAULT_OBSERVER_X_M = 0.3;
/** Default observer position Y (model metres). */
export const DEFAULT_OBSERVER_Y_M = 0;
/** Default observer collection radius (model metres). */
export const DEFAULT_OBSERVER_RADIUS_M = 0.12;
/** Minimum observer collection radius (model metres). */
export const OBSERVER_RADIUS_MIN_M = 0.02;
/** Centre-dot radius (px) for the observer node. */
export const OBSERVER_CENTER_DOT_RADIUS_PX = 7;
/** Rim-handle radius (px) for resizing the observer collection radius. */
export const OBSERVER_RIM_HANDLE_RADIUS_PX = 5;

// ── 22c. Track / spatial-index ───────────────────────────────────────────────

/** Stroke width for track guide lines. */
export const TRACK_LINE_WIDTH = 2;
/** Dash pattern [dash, gap] for track guide lines. */
export const TRACK_LINE_DASH = [8, 4];
/** Default spatial-hash cell size (model metres). */
export const SPATIAL_INDEX_CELL_SIZE_M = 2.0;
/**
 * Maximum cells traversed along a ray before SpatialIndex falls back to
 * testing every element.
 */
export const SPATIAL_INDEX_MAX_TRAVERSAL_STEPS = 200;

// ── 23. Fiber optic physics parameters ───────────────────────────────────────

/** Refractive index of the fiber-optic core (must be > cladding index for TIR guiding). */
export const FIBER_OPTIC_CORE_REFRACTIVE_INDEX = 1.62;

/**
 * Bend loss coefficient (dB/m per (1/R) unit).
 * Controls how strongly curvature attenuates rays. Higher values produce
 * more aggressive attenuation at tight bends. Set to 0 to disable.
 */
export const FIBER_OPTIC_DEFAULT_BEND_LOSS_COEFF = 2.0;

/**
 * Critical bend radius (m) below which bend loss kicks in.
 * Above this radius, loss is negligible. Below it, loss scales with 1/R.
 */
export const FIBER_OPTIC_CRITICAL_BEND_RADIUS = 0.5;

// ── 24. Fonts ─────────────────────────────────────────────────────────────────
//
// Shared PhetFont instances for UI text (Font objects are immutable, so one instance can be
// shared by many Text nodes). Centralise here so that a global font change only requires one edit.

export const FONT_9PX = new PhetFont(9);
export const FONT_BOLD_9PX = new PhetFont({ size: 9, weight: "bold" });
export const FONT_11PX = new PhetFont(11);
export const FONT_12PX = new PhetFont(12);
export const FONT_BOLD_12PX = new PhetFont({ size: 12, weight: "bold" });
export const FONT_13PX = new PhetFont(13);
export const FONT_BOLD_13PX = new PhetFont({ size: 13, weight: "bold" });

// ─────────────────────────────────────────────────────────────────────────────

const OpticsLabConstants = {
  panelCornerRadius: PANEL_CORNER_RADIUS,
  resetButtonMargin: RESET_BUTTON_MARGIN,
  buttonXMargin: BUTTON_X_MARGIN,
  buttonYMargin: BUTTON_Y_MARGIN,
  buttonMinContentSize: BUTTON_MIN_CONTENT_SIZE,
  touchAreaDilation: TOUCH_AREA_DILATION,
  mouseAreaDilation: MOUSE_AREA_DILATION,
  controlIconSize: CONTROL_ICON_SIZE,
  controlPanelRowsSpacing: CONTROL_PANEL_ROWS_SPACING,
  controlPanelXMargin: CONTROL_PANEL_X_MARGIN,
  controlPanelYMargin: CONTROL_PANEL_Y_MARGIN,
};

OpticsLabNamespace.register("OpticsLabConstants", OpticsLabConstants);
