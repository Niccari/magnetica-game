import { describe, it, expect } from "vitest";
import { isBallInGoal, isBallInHole, isOutOfBounds, resolveSegmentCollision } from "./Collision";

const makeBall = (x: number, y: number, vx = 0, vy = 0) => ({ x, y, vx, vy, charge: 1 });

describe("resolveSegmentCollision", () => {
  it("no collision with a distant segment", () => {
    const ball = makeBall(200, 200, 0, -100);
    const seg = { x1: 0, y1: 0, x2: 100, y2: 0 };
    expect(resolveSegmentCollision(ball, seg)).toBeNull();
  });

  it("corrects position and reflects velocity on penetration", () => {
    const ball = makeBall(50, 5, 0, -100);
    const seg = { x1: 0, y1: 12, x2: 100, y2: 12 };
    const result = resolveSegmentCollision(ball, seg);
    expect(result).not.toBeNull();
    expect(result!.y).toBeLessThanOrEqual(12 - 12);
    expect(result!.vy).toBeGreaterThan(0);
  });
});

describe("isBallInHole", () => {
  it("center inside hole → falls regardless of speed", () => {
    expect(isBallInHole(makeBall(50, 50, 10, 0), { x: 50, y: 50, radius: 20 })).toBe(true);
  });

  it("falls even at high speed if inside the hole", () => {
    expect(isBallInHole(makeBall(50, 50, 500, 0), { x: 50, y: 50, radius: 20 })).toBe(true);
  });

  it("outside the hole → does not fall", () => {
    expect(isBallInHole(makeBall(200, 200, 0, 0), { x: 50, y: 50, radius: 20 })).toBe(false);
  });
});

describe("isBallInGoal", () => {
  it("ball inside goal", () => {
    expect(isBallInGoal(makeBall(50, 50), { x: 50, y: 50, radius: 30 })).toBe(true);
  });

  it("ball outside goal", () => {
    expect(isBallInGoal(makeBall(200, 200), { x: 50, y: 50, radius: 30 })).toBe(false);
  });

  it("detects goal slightly outside the visual radius (expanded 1.25×)", () => {
    // radius=30 → detection radius 37.5. Distance 35 is outside the visual radius but inside the expanded one.
    expect(isBallInGoal(makeBall(50 + 35, 50), { x: 50, y: 50, radius: 30 })).toBe(true);
    // Distance 40 is outside even the expanded radius.
    expect(isBallInGoal(makeBall(50 + 40, 50), { x: 50, y: 50, radius: 30 })).toBe(false);
  });
});

describe("isOutOfBounds", () => {
  it("returns false when inside bounds", () => {
    const ball = makeBall(240, 320);
    expect(isOutOfBounds(ball, 480, 640, 5)).toBe(false);
  });

  it("returns true when more than 5 ball-widths outside bounds", () => {
    const ball = makeBall(-61 - 1, 320);
    expect(isOutOfBounds(ball, 480, 640, 5)).toBe(true);
  });
});
