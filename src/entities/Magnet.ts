import type Phaser from "phaser";
import type { MovingMagnetDef } from "../stages/schema";
import type { MagnetState } from "../physics/MagneticField";

const RADIUS = 18;
const COLOR_PLUS = 0xff2222;
const COLOR_MINUS = 0x2255ff;

/** Magnet entity supporting both static and moving poles. */
export class Magnet {
  private circle: Phaser.GameObjects.Arc;
  private label: Phaser.GameObjects.Text;

  private cx: number;
  private cy: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    public charge: number,
    private movingDef: MovingMagnetDef | null = null,
    visible = true,
  ) {
    this.cx = x;
    this.cy = y;
    const color = charge > 0 ? COLOR_PLUS : COLOR_MINUS;
    this.circle = scene.add.circle(x, y, RADIUS, color);
    this.circle.setDepth(5).setVisible(visible);
    this.label = scene.add
      .text(x, y, charge > 0 ? "+" : "−", {
        fontSize: "18px",
        color: "#ffffff",
        fontStyle: "bold",
      })
      .setOrigin(0.5, 0.5)
      .setDepth(6)
      .setVisible(visible);
  }

  update(timeMs: number): void {
    if (!this.movingDef) return;
    const t = (timeMs / 1000) * this.movingDef.omega + this.movingDef.phase;

    let px: number;
    let py: number;

    if (this.movingDef.pattern === "linear") {
      px = this.cx + Math.sin(t) * this.movingDef.amplitudeX;
      py = this.cy + Math.sin(t) * this.movingDef.amplitudeY;
    } else {
      px = this.cx + Math.cos(t) * this.movingDef.amplitudeX;
      py = this.cy + Math.sin(t) * this.movingDef.amplitudeY;
    }

    this.circle.setPosition(px, py);
    this.label.setPosition(px, py);
  }

  getState(): MagnetState {
    return { x: this.circle.x, y: this.circle.y, charge: this.charge };
  }

  /** Whether the magnet is visible (false for hidden globalField poles). */
  get visible(): boolean {
    return this.circle.visible;
  }

  destroy(): void {
    this.circle.destroy();
    this.label.destroy();
  }
}
