import { describe, it, expect } from "vitest";
import { computeForcePerSource, computeMagneticForce, type MagnetState } from "./MagneticField";

describe("computeMagneticForce", () => {
  it("same poles (+/+) repel (force points away from magnet)", () => {
    const force = computeMagneticForce({ x: 100, y: 0 }, 1, [{ x: 0, y: 0, charge: 1 }]);
    expect(force.x).toBeGreaterThan(0);
    expect(force.y).toBeCloseTo(0, 5);
  });

  it("opposite poles (+/-) attract (force points toward magnet)", () => {
    const force = computeMagneticForce({ x: 100, y: 0 }, 1, [{ x: 0, y: 0, charge: -1 }]);
    expect(force.x).toBeLessThan(0);
    expect(force.y).toBeCloseTo(0, 5);
  });

  it("no magnets produces zero force", () => {
    const force = computeMagneticForce({ x: 100, y: 0 }, 1, []);
    expect(force.x).toBe(0);
    expect(force.y).toBe(0);
  });

  it("force stays finite at near-zero distance (clamped)", () => {
    const force = computeMagneticForce({ x: 0, y: 0 }, 1, [{ x: 0, y: 0, charge: 1 }]);
    expect(Number.isFinite(force.x)).toBe(true);
    expect(Number.isFinite(force.y)).toBe(true);
  });

  it("total force from multiple magnets is the superposition", () => {
    const fSingle = computeMagneticForce({ x: 100, y: 0 }, 1, [{ x: 0, y: 0, charge: 1 }]);
    const fDouble = computeMagneticForce({ x: 100, y: 0 }, 1, [
      { x: 0, y: 0, charge: 1 },
      { x: 0, y: 0, charge: 1 },
    ]);
    expect(fDouble.x).toBeCloseTo(fSingle.x * 2, 5);
  });
});

describe("computeForcePerSource", () => {
  it("returns force vector and position per magnet", () => {
    const ball = { x: 100, y: 100 };
    const magnets: MagnetState[] = [
      { x: 200, y: 100, charge: -1 },
      { x: 100, y: 200, charge: 1 },
    ];
    const contribs = computeForcePerSource(ball, 1, magnets);
    expect(contribs).toHaveLength(2);
    // first: opposite pole to the right (attraction) → +x direction
    expect(contribs[0].source).toEqual({ x: 200, y: 100 });
    expect(contribs[0].force.x).toBeGreaterThan(0);
    // second: same pole below (repulsion) → upward (-y)
    expect(contribs[1].source).toEqual({ x: 100, y: 200 });
    expect(contribs[1].force.y).toBeLessThan(0);
  });

  it("sum of individual forces equals the total force", () => {
    const ball = { x: 100, y: 100 };
    const magnets: MagnetState[] = [
      { x: 220, y: 140, charge: -1 },
      { x: 60, y: 240, charge: 1 },
    ];
    const total = computeMagneticForce(ball, 1, magnets);
    const sum = computeForcePerSource(ball, 1, magnets).reduce(
      (a, c) => ({ x: a.x + c.force.x, y: a.y + c.force.y }),
      { x: 0, y: 0 },
    );
    expect(sum.x).toBeCloseTo(total.x, 9);
    expect(sum.y).toBeCloseTo(total.y, 9);
  });
});
