import Phaser from "phaser";
import type { StageData } from "../stages/schema";
import type { BallState } from "../physics/Integrator";
import { computeMagneticForce, type MagnetState } from "../physics/MagneticField";
import { integrate, stepOnce } from "../physics/Integrator";
import {
  isBallInGoal,
  isBallInHole,
  isOutOfBounds,
  resolveSegmentCollision,
} from "../physics/Collision";
import { Ball } from "../entities/Ball";
import { Magnet } from "../entities/Magnet";
import { Reflector } from "../entities/Reflector";
import { LaunchController } from "../input/LaunchController";
import { getAllStages, getStage, getTotalStages } from "../stages/loader";
import {
  FIXED_DT,
  HOLE_ATTRACT_NEAR_CHARGE,
  HOLE_ATTRACT_NEAR_RADIUS,
  OUT_OF_BOUNDS_MARGIN,
  SCREEN_H,
  SCREEN_W,
} from "../config";
import type { StageRecord } from "../records/RecordStore";
import { RecordStore, type RunRecord } from "../records/RecordStore";
import { t } from "../i18n";
import { TitleScene } from "./TitleScene";

const STAGE_WIDTHS: Record<string, number> = {
  S: SCREEN_W,
  M: SCREEN_W * 2,
  L: SCREEN_W * 2,
};
const STAGE_HEIGHTS: Record<string, number> = {
  S: SCREEN_H,
  M: SCREEN_H,
  L: SCREEN_H * 2,
};

const REPULSION_COLOR = 0xff6644;
const ATTRACTION_COLOR = 0x44aaff;

export interface GameSceneInitData {
  stageId: number;
  /** In-progress run record (accumulated across stages). */
  runRecord?: Partial<RunRecord>;
  /** Cumulative retry count (carried over via scene.restart). */
  retries?: number;
  /** Accumulated elapsed time across retries (ms). */
  accumulatedElapsedMs?: number;
}

export class GameScene extends Phaser.Scene {
  static readonly KEY = "GameScene";

  private stage!: StageData;
  private stageWidth = 0;
  private stageHeight = 0;

  private ballState!: BallState;
  private ballEntity!: Ball;
  private magnets: Magnet[] = [];
  private reflectors: Reflector[] = [];
  private holeGraphics: Phaser.GameObjects.Graphics[] = [];
  private guideGraphics: Phaser.GameObjects.Graphics | null = null;
  private tutorialText: Phaser.GameObjects.Text | null = null;

  private launcher!: LaunchController;
  private goalArrow: Phaser.GameObjects.Graphics | null = null;
  private forceGraphics!: Phaser.GameObjects.Graphics;
  private trailGraphics!: Phaser.GameObjects.Graphics;
  private predictionGraphics!: Phaser.GameObjects.Graphics;
  private trail: { x: number; y: number; t: number }[] = [];

  private accumMs = 0;
  private inFlight = false;
  private retries = 0;
  private stageBaseMs = 0;
  private flightStartTime = 0;
  private dialogOpen = false;

  private spaceKey!: Phaser.Input.Keyboard.Key;
  private rKey!: Phaser.Input.Keyboard.Key;
  private escKey!: Phaser.Input.Keyboard.Key;
  private hud!: Phaser.GameObjects.Text;

  private runRecord!: Partial<RunRecord>;
  private recordStore = new RecordStore();
  private stageElapsedMs = 0;

  constructor() {
    super({ key: GameScene.KEY });
  }

  init(data: GameSceneInitData): void {
    this.stage = getStage(data.stageId);
    this.runRecord = data.runRecord ?? { date: "", totalElapsedMs: 0, stages: [] };
    if (!this.runRecord.stages) this.runRecord.stages = [];
    if (!this.runRecord.totalElapsedMs) this.runRecord.totalElapsedMs = 0;
    this.retries = data.retries ?? 0;
    this.stageBaseMs = data.accumulatedElapsedMs ?? 0;
    this.flightStartTime = 0;
    this.dialogOpen = false;
    // scene.restart() reuses the same instance; explicitly reset arrays and trail.
    this.magnets = [];
    this.reflectors = [];
    this.holeGraphics = [];
    this.trail = [];
    this.goalArrow = null;
    this.recordStore.markPlayed();
  }

  create(): void {
    this.stageWidth = STAGE_WIDTHS[this.stage.size];
    this.stageHeight = STAGE_HEIGHTS[this.stage.size];

    this.cameras.main.setBounds(0, 0, this.stageWidth, this.stageHeight);
    this.cameras.main.setBackgroundColor(0x1a1a2e);

    this.drawBackground();
    this.spawnGoal();
    this.spawnHoles();
    this.spawnReflectors();
    this.spawnMagnets();
    this.resetBall();
    this.drawGuideLine();
    this.drawHint();
    this.createHUD();
    this.createButtons();
    this.createGoalArrow();
    this.forceGraphics = this.add.graphics().setDepth(12);
    this.trailGraphics = this.add.graphics().setDepth(9);
    this.predictionGraphics = this.add.graphics().setDepth(8);

    this.launcher = new LaunchController(this, (v) => {
      if (this.inFlight) return;
      this.ballState = { ...this.ballState, vx: v.vx, vy: v.vy };
      this.inFlight = true;
      this.flightStartTime = Date.now();
      if (this.tutorialText) this.tutorialText.setVisible(false);
    });

    const kb = this.input.keyboard!;
    this.spaceKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.rKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.escKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    this.accumMs = 0;
  }

  update(time: number, delta: number): void {
    if (this.dialogOpen) return;

    this.updateGoalArrow();

    // Key input is active regardless of flight state.
    if (Phaser.Input.Keyboard.JustDown(this.escKey)) {
      this.showRestartDialog();
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.rKey)) {
      this.doRetry();
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
      this.switchPolarity();
    }

    if (!this.inFlight) {
      this.launcher.drawAim(this.ballState.x, this.ballState.y);
      const aimVel = this.launcher.getAimVelocity();
      if (aimVel) {
        this.drawPrediction({ ...this.ballState, vx: aimVel.vx, vy: aimVel.vy });
      } else {
        this.predictionGraphics.clear();
      }
      this.forceGraphics.clear();
      this.trailGraphics.clear();
      this.cameras.main.stopFollow();
      return;
    }

    this.cameras.main.startFollow(this.ballEntity.gameObject);

    const magnetStates = this.getMagnetStates(time);
    this.drawForceViz();

    const result = integrate({ ...this.ballState }, magnetStates, this.accumMs, delta);
    this.ballState = result.ball;
    this.accumMs = (this.accumMs + delta) % (FIXED_DT * 1000);

    for (const ref of this.reflectors) {
      const resolved = resolveSegmentCollision(this.ballState, ref.segment);
      if (resolved) this.ballState = resolved;
    }

    this.ballEntity.setPosition(this.ballState.x, this.ballState.y);
    this.drawPrediction(this.ballState);

    // Trail: keep the last 1 second of positions.
    const now = Date.now();
    this.trail.push({ x: this.ballState.x, y: this.ballState.y, t: now });
    while (this.trail.length > 0 && now - this.trail[0].t > 1000) {
      this.trail.shift();
    }
    this.drawTrail();

    this.updateHUD();

    if (isOutOfBounds(this.ballState, this.stageWidth, this.stageHeight, OUT_OF_BOUNDS_MARGIN)) {
      this.doRetry();
      return;
    }

    for (const hole of this.stage.holes) {
      if (isBallInHole(this.ballState, hole)) {
        this.doRetry();
        return;
      }
    }

    if (isBallInGoal(this.ballState, this.stage.goal)) {
      this.doStageClear();
      return;
    }
  }

  private drawBackground(): void {
    const g = this.add.graphics();
    g.fillStyle(0x16213e);
    g.fillRect(0, 0, this.stageWidth, this.stageHeight);
    g.lineStyle(1, 0x0f3460, 0.4);
    const gridSize = 80;
    for (let x = 0; x <= this.stageWidth; x += gridSize) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, this.stageHeight);
      g.strokePath();
    }
    for (let y = 0; y <= this.stageHeight; y += gridSize) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(this.stageWidth, y);
      g.strokePath();
    }
    g.setDepth(0);
  }

  private spawnGoal(): void {
    this.add
      .circle(this.stage.goal.x, this.stage.goal.y, this.stage.goal.radius, 0x00ff88, 0.7)
      .setDepth(3);
    this.add
      .text(this.stage.goal.x, this.stage.goal.y, "GOAL", {
        fontSize: "10px",
        color: "#003322",
        fontStyle: "bold",
      })
      .setOrigin(0.5, 0.5)
      .setDepth(4);
  }

  private spawnHoles(): void {
    for (const h of this.stage.holes) {
      const g = this.add.graphics();
      g.fillStyle(0x000000);
      g.fillCircle(h.x, h.y, h.radius);
      g.lineStyle(2, 0x333333);
      g.strokeCircle(h.x, h.y, h.radius);
      g.setDepth(3);
      this.holeGraphics.push(g);
    }
  }

  private spawnReflectors(): void {
    for (const seg of this.stage.reflectors) {
      this.reflectors.push(new Reflector(this, seg));
    }
  }

  private spawnMagnets(): void {
    for (const m of this.stage.magnets) {
      this.magnets.push(new Magnet(this, m.x, m.y, m.charge));
    }
    for (const md of this.stage.movingMagnets) {
      this.magnets.push(new Magnet(this, md.cx, md.cy, md.charge, md));
    }
  }

  private resetBall(): void {
    this.ballState = {
      x: this.stage.ballStart.x,
      y: this.stage.ballStart.y,
      vx: 0,
      vy: 0,
      charge: this.stage.ballCharge,
    };
    if (this.ballEntity) this.ballEntity.destroy();
    this.ballEntity = new Ball(this, this.ballState.x, this.ballState.y, this.ballState.charge);
    this.inFlight = false;
    this.accumMs = 0;
    this.cameras.main.centerOn(this.ballState.x, this.ballState.y);
  }

  private drawGuideLine(): void {
    if (this.stage.guideLine && this.stage.guideLine.length >= 2) {
      this.guideGraphics = this.add.graphics().setDepth(2);
      this.guideGraphics.lineStyle(2, 0xffff00, 0.5);
      this.guideGraphics.beginPath();
      const pts = this.stage.guideLine;
      this.guideGraphics.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        this.guideGraphics.lineTo(pts[i].x, pts[i].y);
      }
      this.guideGraphics.strokePath();
    }

    const tutText = t().tutorialText(this.stage.id);
    if (tutText) {
      this.tutorialText = this.add
        .text(this.stageWidth / 2, this.stageHeight - 60, tutText, {
          fontSize: "14px",
          color: "#ffffff",
          align: "center",
          wordWrap: { width: this.stageWidth - 40 },
          backgroundColor: "#00000088",
          padding: { x: 8, y: 6 },
        })
        .setOrigin(0.5, 1)
        .setDepth(30)
        .setScrollFactor(0);
    }
  }

  private drawHint(): void {
    if (!this.stage.hint) return;
    this.add
      .text(SCREEN_W / 2, 36, this.stage.hint, {
        fontSize: "13px",
        color: "#ffffaa",
        align: "center",
        wordWrap: { width: SCREEN_W - 24 },
        backgroundColor: "#00000088",
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(30);
  }

  private createHUD(): void {
    this.hud = this.add
      .text(8, 8, "", {
        fontSize: "14px",
        color: "#ffffff",
        backgroundColor: "#00000066",
        padding: { x: 6, y: 4 },
      })
      .setScrollFactor(0)
      .setDepth(30);
    this.updateHUD();
  }

  private createButtons(): void {
    const i18n = t();

    // Retry button (bottom-left, large enough for mobile taps).
    this.add
      .text(12, SCREEN_H - 12, i18n.retryButton, {
        fontSize: "14px",
        color: "#ff9966",
        backgroundColor: "#00000066",
        padding: { x: 8, y: 6 },
      })
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(30)
      .setInteractive({ useHandCursor: true })
      .on("pointerup", () => this.doRetry());

    // Polarity toggle button (bottom-right).
    this.add
      .text(SCREEN_W - 12, SCREEN_H - 12, i18n.polarityButton, {
        fontSize: "16px",
        color: "#ffffff",
        align: "center",
        backgroundColor: "#3344aaee",
        padding: { x: 14, y: 10 },
      })
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(30)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => this.switchPolarity());

    // Tutorial skip button (shown on all tutorial stages).
    if (this.stage.isTutorial) {
      this.add
        .text(SCREEN_W / 2, 36, i18n.skipTutorial, {
          fontSize: "13px",
          color: "#ffdd88",
          backgroundColor: "#00000088",
          padding: { x: 8, y: 4 },
        })
        .setOrigin(0.5, 0)
        .setScrollFactor(0)
        .setDepth(30)
        .setInteractive({ useHandCursor: true })
        .on("pointerup", () => this.skipTutorial());
    }
  }

  private skipTutorial(): void {
    const firstNormalId = getAllStages().find((s) => !s.isTutorial)?.id ?? 5;
    this.scene.start(GameScene.KEY, {
      stageId: firstNormalId,
      retries: 0,
    } satisfies GameSceneInitData);
  }

  private updateHUD(): void {
    let sec: string | undefined;
    if (!this.stage.isTutorial) {
      const flightElapsed = this.inFlight ? Date.now() - this.flightStartTime : 0;
      sec = ((this.stageBaseMs + flightElapsed) / 1000).toFixed(1);
    }
    this.hud.setText(t().stageHUD(this.stage.id, getTotalStages(), this.retries, sec));
  }

  private switchPolarity(): void {
    this.ballState = { ...this.ballState, charge: -this.ballState.charge };
    this.ballEntity.setCharge(this.ballState.charge);
  }

  private getMagnetStates(time: number): MagnetState[] {
    for (const m of this.magnets) {
      m.update(time);
    }
    const states: MagnetState[] = this.magnets.map((m) => m.getState());
    // Holes attract only within HOLE_ATTRACT_NEAR_RADIUS.
    // Long-range attraction would let holes cancel out guidance from regular magnets.
    const nearRadSq = HOLE_ATTRACT_NEAR_RADIUS * HOLE_ATTRACT_NEAR_RADIUS;
    const { x: bx, y: by, charge: bc } = this.ballState;
    for (const h of this.stage.holes) {
      const dx = bx - h.x;
      const dy = by - h.y;
      if (dx * dx + dy * dy < nearRadSq) {
        states.push({ x: h.x, y: h.y, charge: -bc * HOLE_ATTRACT_NEAR_CHARGE });
      }
    }
    return states;
  }

  /**
   * Visualizes net repulsive and attractive forces as separate arrows (in-flight only).
   * - Red arrow: net repulsion vector
   * - Blue arrow: net attraction vector (includes hole forces)
   */
  private drawForceViz(): void {
    const g = this.forceGraphics;
    g.clear();
    const bx = this.ballState.x;
    const by = this.ballState.y;
    const bc = this.ballState.charge;

    const repSources: MagnetState[] = [];
    const attSources: MagnetState[] = [];

    for (const m of this.magnets) {
      if (!m.visible) continue;
      const s = m.getState();
      if (bc * s.charge > 0) {
        repSources.push(s);
      } else {
        attSources.push(s);
      }
    }

    // Holes always act as attraction sources.
    const nearRadSq = HOLE_ATTRACT_NEAR_RADIUS * HOLE_ATTRACT_NEAR_RADIUS;
    for (const h of this.stage.holes) {
      const dx = bx - h.x;
      const dy = by - h.y;
      if (dx * dx + dy * dy < nearRadSq) {
        attSources.push({ x: h.x, y: h.y, charge: -bc * HOLE_ATTRACT_NEAR_CHARGE });
      }
    }

    if (repSources.length > 0) {
      const f = computeMagneticForce({ x: bx, y: by }, bc, repSources);
      const mag = Math.hypot(f.x, f.y);
      if (mag >= 2) {
        const len = Math.min(60, 12 + mag * 0.2);
        this.drawArrow(g, bx, by, bx + (f.x / mag) * len, by + (f.y / mag) * len, REPULSION_COLOR);
      }
    }

    if (attSources.length > 0) {
      const f = computeMagneticForce({ x: bx, y: by }, bc, attSources);
      const mag = Math.hypot(f.x, f.y);
      if (mag >= 2) {
        const len = Math.min(60, 12 + mag * 0.2);
        this.drawArrow(g, bx, by, bx + (f.x / mag) * len, by + (f.y / mag) * len, ATTRACTION_COLOR);
      }
    }
  }

  private drawArrow(
    g: Phaser.GameObjects.Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
  ): void {
    g.lineStyle(2, color, 0.95);
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.strokePath();
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const HEAD = 9;
    const WING = 5;
    const px = -sin;
    const py = cos;
    g.fillStyle(color, 0.95);
    g.fillTriangle(
      x2,
      y2,
      x2 - cos * HEAD + px * WING,
      y2 - sin * HEAD + py * WING,
      x2 - cos * HEAD - px * WING,
      y2 - sin * HEAD - py * WING,
    );
  }

  private drawTrail(): void {
    this.trailGraphics.clear();
    if (this.trail.length < 2) return;
    const g = this.trailGraphics;
    g.lineStyle(2, 0xffff00, 0.65);
    g.beginPath();
    g.moveTo(this.trail[0].x, this.trail[0].y);
    for (let i = 1; i < this.trail.length; i++) {
      g.lineTo(this.trail[i].x, this.trail[i].y);
    }
    g.strokePath();
  }

  private drawPrediction(startBall: BallState): void {
    const g = this.predictionGraphics;
    g.clear();

    const baseMagnets = this.magnets.map((m) => m.getState());
    const nearRadSq = HOLE_ATTRACT_NEAR_RADIUS * HOLE_ATTRACT_NEAR_RADIUS;
    const STEPS = 120; // 1 second × 120fps
    const SAMPLE = 5; // sample every 5 steps

    const pts: { x: number; y: number }[] = [];
    let ball = { ...startBall };

    for (let i = 0; i < STEPS; i++) {
      const magnets = [...baseMagnets];
      const { x: bx, y: by, charge: bc } = ball;
      for (const h of this.stage.holes) {
        const dx = bx - h.x;
        const dy = by - h.y;
        if (dx * dx + dy * dy < nearRadSq) {
          magnets.push({ x: h.x, y: h.y, charge: -bc * HOLE_ATTRACT_NEAR_CHARGE });
        }
      }

      ball = stepOnce(ball, magnets);

      if (isOutOfBounds(ball, this.stageWidth, this.stageHeight, OUT_OF_BOUNDS_MARGIN)) break;
      if (this.stage.holes.some((h) => isBallInHole(ball, h))) break;
      if (isBallInGoal(ball, this.stage.goal)) break;

      if (i % SAMPLE === 0) {
        pts.push({ x: ball.x, y: ball.y });
      }
    }

    if (pts.length < 2) return;

    g.lineStyle(2, 0xffff00, 0.55);
    for (let i = 0; i + 1 < pts.length; i += 2) {
      g.beginPath();
      g.moveTo(pts[i].x, pts[i].y);
      g.lineTo(pts[i + 1].x, pts[i + 1].y);
      g.strokePath();
    }
  }

  private createGoalArrow(): void {
    if (this.stage.size === "S") return;
    this.goalArrow = this.add.graphics().setScrollFactor(0).setDepth(25);
  }

  private updateGoalArrow(): void {
    if (!this.goalArrow) return;
    const cam = this.cameras.main;
    const gx = this.stage.goal.x;
    const gy = this.stage.goal.y;
    const goalScrX = gx - cam.scrollX;
    const goalScrY = gy - cam.scrollY;
    const pad = 28;

    const onScreen =
      goalScrX > pad && goalScrX < SCREEN_W - pad && goalScrY > pad && goalScrY < SCREEN_H - pad;

    this.goalArrow.clear();
    if (onScreen) return;

    const cx = SCREEN_W / 2;
    const cy = SCREEN_H / 2;
    const dx = goalScrX - cx;
    const dy = goalScrY - cy;
    const angle = Math.atan2(dy, dx);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const absCos = Math.abs(cos);
    const absSin = Math.abs(sin);
    const halfW = cx - pad;
    const halfH = cy - pad;

    let ax: number;
    let ay: number;
    if (halfW * absSin <= halfH * absCos) {
      ax = cx + Math.sign(cos) * halfW;
      ay = cy + (absCos > 1e-4 ? Math.sign(cos) * halfW * (sin / cos) : 0);
    } else {
      ax = cx + (absSin > 1e-4 ? Math.sign(sin) * halfH * (cos / sin) : 0);
      ay = cy + Math.sign(sin) * halfH;
    }
    ax = Math.max(pad, Math.min(SCREEN_W - pad, ax));
    ay = Math.max(pad, Math.min(SCREEN_H - pad, ay));

    const HEAD = 13;
    const WING = 7;
    const px = -sin;
    const py = cos;

    this.goalArrow.fillStyle(0x00ff88, 0.9);
    this.goalArrow.fillTriangle(
      ax + cos * HEAD,
      ay + sin * HEAD,
      ax - cos * HEAD + px * WING,
      ay - sin * HEAD + py * WING,
      ax - cos * HEAD - px * WING,
      ay - sin * HEAD - py * WING,
    );
    this.goalArrow.lineStyle(1, 0x00ff88, 0.5);
    this.goalArrow.strokeCircle(ax, ay, HEAD + 2);
  }

  private showRestartDialog(): void {
    this.dialogOpen = true;
    const i18n = t();

    const overlay = this.add.graphics().setScrollFactor(0).setDepth(99);
    overlay.fillStyle(0x000000, 0.7);
    overlay.fillRect(0, 0, SCREEN_W, SCREEN_H);

    const panel = this.add.graphics().setScrollFactor(0).setDepth(100);
    panel.fillStyle(0x1a1a2e, 1);
    panel.lineStyle(2, 0x4466aa, 1);
    panel.fillRoundedRect(SCREEN_W / 2 - 160, SCREEN_H / 2 - 60, 320, 120, 12);
    panel.strokeRoundedRect(SCREEN_W / 2 - 160, SCREEN_H / 2 - 60, 320, 120, 12);

    const msgText = this.add
      .text(SCREEN_W / 2, SCREEN_H / 2 - 18, i18n.restartConfirm, {
        fontSize: "16px",
        color: "#ffffff",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(101);

    const yesBtn = this.add
      .text(SCREEN_W / 2 - 60, SCREEN_H / 2 + 28, i18n.yes, {
        fontSize: "16px",
        color: "#00ff88",
        backgroundColor: "#003322",
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(101)
      .setInteractive({ useHandCursor: true });

    const noBtn = this.add
      .text(SCREEN_W / 2 + 60, SCREEN_H / 2 + 28, i18n.no, {
        fontSize: "16px",
        color: "#ff6666",
        backgroundColor: "#330000",
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(101)
      .setInteractive({ useHandCursor: true });

    const closeDialog = () => {
      overlay.destroy();
      panel.destroy();
      msgText.destroy();
      yesBtn.destroy();
      noBtn.destroy();
      this.dialogOpen = false;
    };

    yesBtn.on("pointerup", () => {
      this.scene.start(TitleScene.KEY);
    });

    noBtn.on("pointerup", closeDialog);
  }

  private doRetry(): void {
    const flightElapsed = this.inFlight ? Date.now() - this.flightStartTime : 0;
    this.scene.restart({
      stageId: this.stage.id,
      runRecord: this.runRecord,
      retries: this.retries + 1,
      accumulatedElapsedMs: this.stageBaseMs + flightElapsed,
    } satisfies GameSceneInitData);
  }

  private doStageClear(): void {
    this.inFlight = false;
    this.stageElapsedMs = this.stageBaseMs + (Date.now() - this.flightStartTime);

    let prevBestMs: number | undefined;
    if (!this.stage.isTutorial) {
      prevBestMs = this.recordStore.updateBestStageTime(this.stage.id, this.stageElapsedMs);
    }

    const stageRecord: StageRecord = {
      stageId: this.stage.id,
      elapsedMs: this.stageElapsedMs,
      retries: this.retries,
      isTutorial: this.stage.isTutorial,
      prevBestMs,
    };

    const addedMs = this.stage.isTutorial ? 0 : this.stageElapsedMs;
    const updatedRun: Partial<RunRecord> = {
      ...this.runRecord,
      totalElapsedMs: (this.runRecord.totalElapsedMs ?? 0) + addedMs,
      stages: [...(this.runRecord.stages ?? []), stageRecord],
    };

    const totalStages = getTotalStages();
    const nextId = this.stage.id + 1;

    this.showClearMessage(() => {
      if (nextId <= totalStages) {
        this.scene.restart({ stageId: nextId, runRecord: updatedRun } as GameSceneInitData);
      } else {
        // Total time = sum of personal bests across all normal stages.
        const bests = this.recordStore.getBestStageTimes();
        const normalStages = (updatedRun.stages ?? []).filter((s) => !s.isTutorial);
        const totalBestMs = normalStages.reduce(
          (sum, s) => sum + (bests[s.stageId] ?? s.elapsedMs),
          0,
        );

        const finalRun: RunRecord = {
          date: new Date().toISOString(),
          totalElapsedMs: totalBestMs,
          stages: updatedRun.stages ?? [],
        };
        this.recordStore.saveRun(finalRun);
        this.scene.start("ResultScene", { runRecord: finalRun });
      }
    });
  }

  private showClearMessage(onDone: () => void): void {
    const overlay = this.add
      .text(SCREEN_W / 2, SCREEN_H / 2, t().clearMsg, {
        fontSize: "48px",
        color: "#00ff88",
        fontStyle: "bold",
        backgroundColor: "#00000099",
        padding: { x: 20, y: 12 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(50);

    this.time.delayedCall(1200, () => {
      overlay.destroy();
      onDone();
    });
  }
}
