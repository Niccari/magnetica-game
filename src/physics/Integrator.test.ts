import { describe, it, expect } from "vitest";
import { integrate, stepOnce } from "./Integrator";

const makeBall = (vx = 100, vy = 0) => ({
  x: 0,
  y: 0,
  vx,
  vy,
  charge: 1,
});

describe("integrate", () => {
  it("state does not change when deltaMs=0", () => {
    const ball = makeBall();
    const result = integrate({ ...ball }, [], 0, 0);
    expect(result.ball.x).toBe(ball.x);
    expect(result.ball.y).toBe(ball.y);
    expect(result.steps).toBe(0);
  });

  it("moves in a straight line at constant speed with no magnets", () => {
    const ball = makeBall(100, 0);
    const result = integrate({ ...ball }, [], 0, 1000 / 120);
    expect(result.steps).toBe(1);
    expect(result.ball.x).toBeGreaterThan(0);
    expect(result.ball.y).toBeCloseTo(0, 3);
  });

  it("determinism: identical inputs always produce identical results", () => {
    const ball = makeBall(200, 50);
    const magnets = [{ x: 100, y: 100, charge: -1 }];
    const r1 = integrate({ ...ball }, magnets, 0, 500);
    const r2 = integrate({ ...ball }, magnets, 0, 500);
    expect(r1.ball.x).toBe(r2.ball.x);
    expect(r1.ball.y).toBe(r2.ball.y);
    expect(r1.ball.vx).toBe(r2.ball.vx);
    expect(r1.ball.vy).toBe(r2.ball.vy);
  });

  it("speed never exceeds MAX_SPEED", () => {
    const ball = { x: 0, y: 0, vx: 5000, vy: 5000, charge: 1 };
    let state = ball;
    for (let i = 0; i < 60; i++) {
      state = stepOnce(state, []);
    }
    const spd = Math.sqrt(state.vx * state.vx + state.vy * state.vy);
    expect(spd).toBeLessThanOrEqual(900 + 0.001);
  });
});
