import { BALL_RADIUS, GOAL_JUDGE_SCALE } from "../config";
import type { BallState } from "./Integrator";
import { type Vec2 } from "./MagneticField";

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Circle {
  x: number;
  y: number;
  radius: number;
}

/**
 * Detects a collision between the ball and a line segment (reflector),
 * resolves penetration, and reflects the velocity.
 * Returns the updated state on collision, or null if no collision occurred.
 */
export function resolveSegmentCollision(ball: BallState, seg: Segment): BallState | null {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return null;

  const t = Math.max(0, Math.min(1, ((ball.x - seg.x1) * dx + (ball.y - seg.y1) * dy) / lenSq));
  const closestX = seg.x1 + t * dx;
  const closestY = seg.y1 + t * dy;

  const cdx = ball.x - closestX;
  const cdy = ball.y - closestY;
  const distSq = cdx * cdx + cdy * cdy;

  if (distSq >= BALL_RADIUS * BALL_RADIUS) return null;

  const dist = Math.sqrt(distSq);
  if (dist === 0) return null;

  const nx = cdx / dist;
  const ny = cdy / dist;

  const penetration = BALL_RADIUS - dist;
  const newX = ball.x + nx * penetration;
  const newY = ball.y + ny * penetration;

  const dot = ball.vx * nx + ball.vy * ny;
  const newVx = ball.vx - 2 * dot * nx;
  const newVy = ball.vy - 2 * dot * ny;

  return { ...ball, x: newX, y: newY, vx: newVx, vy: newVy };
}

/**
 * Returns true if the ball has fallen into a hole.
 * Triggers as soon as the ball's center enters the hole's radius, regardless of speed.
 */
export function isBallInHole(ball: BallState, hole: Circle): boolean {
  const dx = ball.x - hole.x;
  const dy = ball.y - hole.y;
  return dx * dx + dy * dy < hole.radius * hole.radius;
}

/**
 * Returns true if the ball has entered the goal area.
 * The effective radius is scaled by GOAL_JUDGE_SCALE so the feel matches the visual circle.
 */
export function isBallInGoal(ball: BallState, goal: Circle): boolean {
  const dx = ball.x - goal.x;
  const dy = ball.y - goal.y;
  const r = goal.radius * GOAL_JUDGE_SCALE;
  return dx * dx + dy * dy < r * r;
}

/**
 * Returns true if the ball has traveled more than `margin` ball-widths outside the stage bounds.
 */
export function isOutOfBounds(
  ball: BallState,
  stageWidth: number,
  stageHeight: number,
  margin: number,
): boolean {
  const m = BALL_RADIUS * margin;
  return ball.x < -m || ball.x > stageWidth + m || ball.y < -m || ball.y > stageHeight + m;
}

export function reflect(velocity: Vec2, normal: Vec2): Vec2 {
  const dot = velocity.x * normal.x + velocity.y * normal.y;
  return {
    x: velocity.x - 2 * dot * normal.x,
    y: velocity.y - 2 * dot * normal.y,
  };
}
