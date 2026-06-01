import { DAMPING, FIXED_DT, MAX_SPEED } from "../config";
import { computeMagneticForce, type MagnetState, type Vec2 } from "./MagneticField";

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  charge: number;
}

export interface IntegrationResult {
  ball: BallState;
  /** Number of fixed steps actually executed. */
  steps: number;
}

/**
 * Advances physics using a fixed-timestep accumulator.
 * Always steps with FIXED_DT to guarantee deterministic trajectories.
 */
export function integrate(
  ball: BallState,
  magnets: MagnetState[],
  accumMs: number,
  deltaMs: number,
): IntegrationResult {
  let acc = accumMs + deltaMs;
  let steps = 0;

  while (acc >= FIXED_DT * 1000) {
    ball = stepOnce(ball, magnets);
    acc -= FIXED_DT * 1000;
    steps++;
  }

  return { ball, steps };
}

export function stepOnce(ball: BallState, magnets: MagnetState[]): BallState {
  const force = computeMagneticForce({ x: ball.x, y: ball.y }, ball.charge, magnets);

  const ax = force.x;
  const ay = force.y;

  let vx = ball.vx + ax * FIXED_DT;
  let vy = ball.vy + ay * FIXED_DT;

  const speed = Math.sqrt(vx * vx + vy * vy);
  if (speed > 0) {
    const damp = 1 - DAMPING * speed * FIXED_DT;
    vx *= damp;
    vy *= damp;
  }

  const newSpeed = Math.sqrt(vx * vx + vy * vy);
  if (newSpeed > MAX_SPEED) {
    const ratio = MAX_SPEED / newSpeed;
    vx *= ratio;
    vy *= ratio;
  }

  return {
    ...ball,
    x: ball.x + vx * FIXED_DT,
    y: ball.y + vy * FIXED_DT,
    vx,
    vy,
  };
}

export function speed(ball: Pick<BallState, "vx" | "vy">): number {
  return Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
}

export function addVec(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}
