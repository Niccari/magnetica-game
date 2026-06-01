import type { Segment, Circle } from "../physics/Collision";

export type StageSize = "S" | "M" | "L";
export type MovePattern = "linear" | "ellipse";

export interface MovingMagnetDef {
  /** Center position. */
  cx: number;
  cy: number;
  charge: number;
  pattern: MovePattern;
  /** Oscillation half-width (px), or ellipse X radius. */
  amplitudeX: number;
  /** Ellipse Y radius (ignored for linear pattern). */
  amplitudeY: number;
  /** Angular velocity (rad/s). */
  omega: number;
  /** Initial phase (rad). */
  phase: number;
}

export interface GuidePoint {
  x: number;
  y: number;
}

export interface StageData {
  id: number;
  /** Display name. */
  name: string;
  size: StageSize;
  /** Whether this is a tutorial stage. */
  isTutorial: boolean;
  /** Ball starting position. */
  ballStart: { x: number; y: number };
  /** Initial ball polarity: +1 or -1. */
  ballCharge: number;
  /** Goal area. */
  goal: Circle;
  /** Static magnets. */
  magnets: Array<{ x: number; y: number; charge: number }>;
  /** Holes (ball falls in → retry). */
  holes: Circle[];
  /** Reflector walls (line segments). */
  reflectors: Segment[];
  /** Moving magnets. */
  movingMagnets: MovingMagnetDef[];
  /** Tutorial guide path (polyline). */
  guideLine: GuidePoint[] | null;
  /** Tutorial instruction text (hidden on launch). */
  tutorialText: string | null;
  /** Persistent on-screen hint (optional, mainly for tutorials). */
  hint?: string;
}

export function validateStageData(data: unknown): StageData {
  const d = data as Partial<StageData>;
  if (typeof d.id !== "number") throw new Error("stage.id must be number");
  if (typeof d.name !== "string") throw new Error("stage.name must be string");
  if (!["S", "M", "L"].includes(d.size as string)) throw new Error("stage.size must be S/M/L");
  if (!d.ballStart) throw new Error("stage.ballStart required");
  if (!d.goal) throw new Error("stage.goal required");
  return d as StageData;
}
