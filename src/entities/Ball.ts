import type Phaser from "phaser";
import { BALL_RADIUS } from "../config";

/** Manages the ball's rendering game objects. */
export class Ball {
  private circle: Phaser.GameObjects.Arc;
  private polarityIndicator: Phaser.GameObjects.Arc;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    public charge: number,
  ) {
    this.circle = scene.add.circle(x, y, BALL_RADIUS, 0xffffff);
    this.circle.setDepth(10);

    this.polarityIndicator = scene.add.circle(
      x,
      y,
      BALL_RADIUS * 0.5,
      charge > 0 ? 0xff4444 : 0x4444ff,
    );
    this.polarityIndicator.setDepth(11);
  }

  setPosition(x: number, y: number): void {
    this.circle.setPosition(x, y);
    this.polarityIndicator.setPosition(x, y);
  }

  setCharge(charge: number): void {
    this.charge = charge;
    this.polarityIndicator.setFillStyle(charge > 0 ? 0xff4444 : 0x4444ff);
  }

  get x(): number {
    return this.circle.x;
  }
  get y(): number {
    return this.circle.y;
  }

  get gameObject(): Phaser.GameObjects.Arc {
    return this.circle;
  }

  destroy(): void {
    this.circle.destroy();
    this.polarityIndicator.destroy();
  }
}
