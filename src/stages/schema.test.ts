import { describe, it, expect } from "vitest";
import { validateStageData } from "./schema";

const minimalStage = {
  id: 1,
  name: "Test",
  size: "S",
  isTutorial: false,
  ballStart: { x: 100, y: 100 },
  ballCharge: 1,
  goal: { x: 400, y: 400, radius: 30 },
  magnets: [],
  holes: [],
  reflectors: [],
  movingMagnets: [],
  guideLine: null,
  tutorialText: null,
};

describe("validateStageData", () => {
  it("returns valid data as-is", () => {
    const result = validateStageData(minimalStage);
    expect(result.id).toBe(1);
    expect(result.name).toBe("Test");
  });

  it("throws when id is not a number", () => {
    expect(() => validateStageData({ ...minimalStage, id: "1" })).toThrow();
  });

  it("throws when size is not S, M, or L", () => {
    expect(() => validateStageData({ ...minimalStage, size: "XL" })).toThrow();
  });

  it("throws when ballStart is missing", () => {
    const { ballStart: _, ...noStart } = minimalStage;
    expect(() => validateStageData(noStart)).toThrow();
  });
});
