import type Phaser from "phaser";
import { MAX_DRAG_DIST, MAX_SPEED } from "../config";

export interface LaunchVector {
  vx: number;
  vy: number;
}

/**
 * Handles drag-and-release launch input.
 * Works on both mouse (PC) and touch (mobile).
 */
export class LaunchController {
  private isDragging = false;
  private startX = 0;
  private startY = 0;
  private currentX = 0;
  private currentY = 0;

  private aimGraphics: Phaser.GameObjects.Graphics;
  private onLaunch: (v: LaunchVector) => void;

  constructor(
    private scene: Phaser.Scene,
    onLaunch: (v: LaunchVector) => void,
  ) {
    this.onLaunch = onLaunch;
    this.aimGraphics = scene.add.graphics().setDepth(20);

    scene.input.on("pointerdown", this.onPointerDown, this);
    scene.input.on("pointermove", this.onPointerMove, this);
    scene.input.on("pointerup", this.onPointerUp, this);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    this.isDragging = true;
    this.startX = pointer.worldX;
    this.startY = pointer.worldY;
    this.currentX = pointer.worldX;
    this.currentY = pointer.worldY;
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.isDragging) return;
    this.currentX = pointer.worldX;
    this.currentY = pointer.worldY;
  }

  private onPointerUp(_pointer: Phaser.Input.Pointer): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.aimGraphics.clear();

    const dx = this.startX - this.currentX;
    const dy = this.startY - this.currentY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 5) return;

    const ratio = Math.min(dist, MAX_DRAG_DIST) / MAX_DRAG_DIST;
    const speed = ratio * MAX_SPEED;
    const norm = dist > 0 ? 1 / dist : 0;
    this.onLaunch({ vx: dx * norm * speed, vy: dy * norm * speed });
  }

  drawAim(ballX: number, ballY: number): void {
    this.aimGraphics.clear();
    if (!this.isDragging) return;

    const dx = this.startX - this.currentX;
    const dy = this.startY - this.currentY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 3) return;

    const ratio = Math.min(dist, MAX_DRAG_DIST) / MAX_DRAG_DIST;
    const ux = dx / dist;
    const uy = dy / dist;
    // Visual length is 5× the drag distance so short drags remain legible.
    const visLen = ratio * MAX_DRAG_DIST * 5;
    const tipX = ballX + ux * visLen;
    const tipY = ballY + uy * visLen;

    const HEAD_LEN = 14;
    const WING = 7;
    const px = -uy;
    const py = ux;

    this.aimGraphics.lineStyle(2, 0xffffff, 0.6);
    this.aimGraphics.beginPath();
    this.aimGraphics.moveTo(ballX, ballY);
    this.aimGraphics.lineTo(tipX - ux * HEAD_LEN, tipY - uy * HEAD_LEN);
    this.aimGraphics.strokePath();

    this.aimGraphics.fillStyle(0xffffff, 0.85);
    this.aimGraphics.fillTriangle(
      tipX,
      tipY,
      tipX - ux * HEAD_LEN + px * WING,
      tipY - uy * HEAD_LEN + py * WING,
      tipX - ux * HEAD_LEN - px * WING,
      tipY - uy * HEAD_LEN - py * WING,
    );
  }

  getAimVelocity(): LaunchVector | null {
    if (!this.isDragging) return null;
    const dx = this.startX - this.currentX;
    const dy = this.startY - this.currentY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 3) return null;
    const ratio = Math.min(dist, MAX_DRAG_DIST) / MAX_DRAG_DIST;
    const speed = ratio * MAX_SPEED;
    const norm = 1 / dist;
    return { vx: dx * norm * speed, vy: dy * norm * speed };
  }

  get dragging(): boolean {
    return this.isDragging;
  }

  setEnabled(enabled: boolean): void {
    if (enabled) {
      this.scene.input.on("pointerdown", this.onPointerDown, this);
      this.scene.input.on("pointermove", this.onPointerMove, this);
      this.scene.input.on("pointerup", this.onPointerUp, this);
    } else {
      this.scene.input.off("pointerdown", this.onPointerDown, this);
      this.scene.input.off("pointermove", this.onPointerMove, this);
      this.scene.input.off("pointerup", this.onPointerUp, this);
      this.isDragging = false;
      this.aimGraphics.clear();
    }
  }

  destroy(): void {
    this.setEnabled(false);
    this.aimGraphics.destroy();
  }
}
