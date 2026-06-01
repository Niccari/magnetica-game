import { MAGNETIC_K, MIN_DIST_SQ } from "../config";

export interface Vec2 {
  x: number;
  y: number;
}

export interface MagnetState {
  x: number;
  y: number;
  /** Pole strength. Normal magnets use +1 / -1; a large-field pole has a large absolute value. */
  charge: number;
}

/**
 * Computes the total magnetic force acting on the ball.
 *
 * F = Σ ( K × q_ball × q_magnet × unit_vec ) / max(dist, minDist)
 *
 * Uses 1/r falloff (gentler than the physical 1/r²) so the force
 * remains noticeable at long range, making trajectories easier to predict.
 */
export function computeMagneticForce(
  ballPos: Vec2,
  ballCharge: number,
  magnets: MagnetState[],
): Vec2 {
  let fx = 0;
  let fy = 0;

  for (const m of magnets) {
    const dx = ballPos.x - m.x;
    const dy = ballPos.y - m.y;
    // Clamp to MIN_DIST_SQ to prevent divergence at very short range (minDist = 30px).
    const distSq = Math.max(dx * dx + dy * dy, MIN_DIST_SQ);
    const dist = Math.sqrt(distSq);
    // 1/r falloff: use dist instead of distSq.
    const scalar = (MAGNETIC_K * ballCharge * m.charge) / dist;
    fx += (scalar * dx) / dist;
    fy += (scalar * dy) / dist;
  }

  return { x: fx, y: fy };
}

/** Per-source force contribution (used for visualization). */
export interface ForceContribution {
  /** Position of the force source (magnet or hole). */
  source: Vec2;
  /** Force vector the ball receives from this source. */
  force: Vec2;
}

/**
 * Returns the force each magnet exerts on the ball individually (not summed).
 * Used to visualize which direction each source is pulling or pushing.
 */
export function computeForcePerSource(
  ballPos: Vec2,
  ballCharge: number,
  magnets: MagnetState[],
): ForceContribution[] {
  const out: ForceContribution[] = [];
  for (const m of magnets) {
    const dx = ballPos.x - m.x;
    const dy = ballPos.y - m.y;
    const distSq = Math.max(dx * dx + dy * dy, MIN_DIST_SQ);
    const dist = Math.sqrt(distSq);
    const scalar = (MAGNETIC_K * ballCharge * m.charge) / dist;
    out.push({
      source: { x: m.x, y: m.y },
      force: { x: (scalar * dx) / dist, y: (scalar * dy) / dist },
    });
  }
  return out;
}
