/** Base screen size (S stage = one screen). */
export const SCREEN_W = 480;
export const SCREEN_H = 640;

/** Ball radius (px). */
export const BALL_RADIUS = 12;

/**
 * Magnetic force constant (1/r falloff).
 * F = K × q_ball × q_magnet / r
 * - At 100px: F = K/100 px/s²
 * - With K = 6000: 100px → 60 px/s², 200px → 30 px/s²
 */
export const MAGNETIC_K = 6_000;

/** Minimum distance for denominator clamping (px). */
export const MIN_DIST = 30;

/** Minimum distance squared for clamping inside computeMagneticForce. */
export const MIN_DIST_SQ = MIN_DIST * MIN_DIST;

/** Maximum ball speed (px/s). */
export const MAX_SPEED = 900;

/** Maximum drag distance (px) — maps to MAX_SPEED at this length. */
export const MAX_DRAG_DIST = 120;

/** Fixed physics timestep (seconds). */
export const FIXED_DT = 1 / 120;

/** Simple air resistance coefficient (applied per speed). */
export const DAMPING = 0.0012;

/** Out-of-bounds margin for retry detection (multiples of ball radius). */
export const OUT_OF_BOUNDS_MARGIN = 5;

/**
 * Radius within which a hole generates attraction (px).
 * Holes beyond this distance have no force, so they don't disturb trajectories from afar.
 */
export const HOLE_ATTRACT_NEAR_RADIUS = 60;

/** Near-field hole attraction strength (fraction of a standard charge-1 magnet). */
export const HOLE_ATTRACT_NEAR_CHARGE = 0.8;

/**
 * Goal detection radius scale factor.
 * Widens the hit area slightly beyond the visible circle for better feel (1.0 = exact match).
 */
export const GOAL_JUDGE_SCALE = 1.25;
