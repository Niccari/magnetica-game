import type Phaser from "phaser";
import type { Segment } from "../physics/Collision";

/** Reflector wall drawn via Graphics, keeping collision and rendering in the same coordinate system. */
export class Reflector {
  private gfx: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    public segment: Segment,
  ) {
    this.gfx = scene.add.graphics();
    this.gfx.lineStyle(3, 0xffd700, 1);
    this.gfx.beginPath();
    this.gfx.moveTo(segment.x1, segment.y1);
    this.gfx.lineTo(segment.x2, segment.y2);
    this.gfx.strokePath();
    this.gfx.fillStyle(0xffd700, 1);
    this.gfx.fillCircle(segment.x1, segment.y1, 4);
    this.gfx.fillCircle(segment.x2, segment.y2, 4);
    this.gfx.setDepth(4);
  }

  destroy(): void {
    this.gfx.destroy();
  }
}
