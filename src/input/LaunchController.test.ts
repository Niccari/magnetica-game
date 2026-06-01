import { describe, it, expect, vi, beforeEach } from "vitest";
import { MAX_DRAG_DIST, MAX_SPEED } from "../config";

// Phaser Graphics stub
const makeGraphicsStub = () => ({
  clear: vi.fn(),
  lineStyle: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  strokePath: vi.fn(),
  fillStyle: vi.fn(),
  fillTriangle: vi.fn(),
  setDepth: vi.fn().mockReturnThis(),
  destroy: vi.fn(),
});

const makeSceneStub = () => {
  const stub = {
    add: { graphics: vi.fn() },
    input: {
      on: vi.fn(),
      off: vi.fn(),
    },
  };
  stub.add.graphics.mockReturnValue(makeGraphicsStub());
  return stub as unknown as import("phaser").Scene;
};

const { LaunchController } = await import("./LaunchController");

describe("LaunchController.getAimVelocity", () => {
  let scene: ReturnType<typeof makeSceneStub>;
  let onLaunch: ReturnType<typeof vi.fn>;
  let controller: InstanceType<typeof LaunchController>;

  // Helper to extract pointerdown / pointermove / pointerup handlers.
  const getHandler = (eventName: string) => {
    const calls = (scene.input.on as ReturnType<typeof vi.fn>).mock.calls;
    const call = calls.find(([name]: [string]) => name === eventName);
    return call ? call[1].bind(call[2]) : null;
  };

  beforeEach(() => {
    scene = makeSceneStub();
    onLaunch = vi.fn();
    controller = new LaunchController(scene, onLaunch);
  });

  it("returns null when not dragging", () => {
    expect(controller.getAimVelocity()).toBeNull();
  });

  it("returns null when drag distance is less than 3px", () => {
    const down = getHandler("pointerdown");
    const move = getHandler("pointermove");
    down({ worldX: 100, worldY: 100 });
    move({ worldX: 101, worldY: 100 }); // 1px drag
    expect(controller.getAimVelocity()).toBeNull();
  });

  it("returns a velocity vector while dragging", () => {
    const down = getHandler("pointerdown");
    const move = getHandler("pointermove");
    down({ worldX: 100, worldY: 100 });
    move({ worldX: 40, worldY: 100 }); // 60px drag to the left → ball launches to the right
    const vel = controller.getAimVelocity();
    expect(vel).not.toBeNull();
    expect(vel!.vx).toBeGreaterThan(0); // rightward
    expect(vel!.vy).toBeCloseTo(0, 3);
  });

  it("clamps speed to MAX_SPEED when drag exceeds MAX_DRAG_DIST", () => {
    const down = getHandler("pointerdown");
    const move = getHandler("pointermove");
    down({ worldX: 200, worldY: 200 });
    move({ worldX: 200 - MAX_DRAG_DIST * 2, worldY: 200 }); // overdrag
    const vel = controller.getAimVelocity();
    const spd = Math.sqrt(vel!.vx ** 2 + vel!.vy ** 2);
    expect(spd).toBeCloseTo(MAX_SPEED, 1);
  });

  it("returns null after release", () => {
    const down = getHandler("pointerdown");
    const move = getHandler("pointermove");
    const up = getHandler("pointerup");
    down({ worldX: 100, worldY: 100 });
    move({ worldX: 50, worldY: 100 });
    up({ worldX: 50, worldY: 100 });
    expect(controller.getAimVelocity()).toBeNull();
  });
});
