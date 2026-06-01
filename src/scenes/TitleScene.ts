import Phaser from "phaser";
import { RecordStore, formatTime } from "../records/RecordStore";
import { SCREEN_H, SCREEN_W } from "../config";
import { getAllStages, getTotalStages } from "../stages/loader";
import { t, getLang, setLang } from "../i18n";

export class TitleScene extends Phaser.Scene {
  static readonly KEY = "TitleScene";
  private recordStore = new RecordStore();

  constructor() {
    super({ key: TitleScene.KEY });
  }

  create(): void {
    const i18n = t();

    const bg = this.add.graphics();
    bg.fillStyle(0x1a1a2e);
    bg.fillRect(0, 0, SCREEN_W, SCREEN_H);

    this.add
      .text(SCREEN_W / 2, 100, "Magnetica", {
        fontSize: "48px",
        color: "#00aaff",
        fontStyle: "bold",
      })
      .setOrigin(0.5);

    this.add
      .text(SCREEN_W / 2, 160, i18n.subtitle, {
        fontSize: "16px",
        color: "#aaaaff",
      })
      .setOrigin(0.5);

    // Skip tutorial if the player has already played.
    const startStageId = this.recordStore.hasPlayed()
      ? (getAllStages().find((s) => !s.isTutorial)?.id ?? 5)
      : 1;

    this.add
      .text(SCREEN_W / 2, 250, i18n.gameStart, {
        fontSize: "24px",
        color: "#00ff88",
        backgroundColor: "#003322",
        padding: { x: 20, y: 10 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on("pointerup", () => this.scene.start("GameScene", { stageId: startStageId }));

    // Language toggle button (top-right).
    this.add
      .text(SCREEN_W - 8, 8, i18n.langToggle, {
        fontSize: "14px",
        color: "#aaccff",
        backgroundColor: "#223366",
        padding: { x: 8, y: 4 },
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerup", () => {
        setLang(getLang() === "en" ? "ja" : "en");
        this.scene.restart();
      });

    let rankingY = 340;
    if (import.meta.env.DEV) {
      this.drawDebugStageSelect();
      rankingY = 352;
    }

    this.drawRanking(rankingY, i18n);
  }

  private drawDebugStageSelect(): void {
    const total = getTotalStages();
    const i18n = t();
    this.add
      .text(SCREEN_W / 2, 290, i18n.debugLabel, {
        fontSize: "11px",
        color: "#ff88ff",
      })
      .setOrigin(0.5);

    const perRow = 10;
    const cell = 30;
    const startX = SCREEN_W / 2 - (perRow * cell) / 2 + cell / 2;
    const startY = 306;
    for (let id = 1; id <= total; id++) {
      const row = Math.floor((id - 1) / perRow);
      const col = (id - 1) % perRow;
      this.add
        .text(startX + col * cell, startY + row * 22, String(id), {
          fontSize: "12px",
          color: "#ffffff",
          backgroundColor: "#552266",
          padding: { x: 4, y: 2 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on("pointerup", () => this.scene.start("GameScene", { stageId: id, retries: 0 }));
    }
  }

  private drawRanking(startY: number, i18n: ReturnType<typeof t>): void {
    const runs = this.recordStore.getRuns();
    let y = startY;

    this.add
      .text(SCREEN_W / 2, y, i18n.ranking, {
        fontSize: "16px",
        color: "#ffdd88",
      })
      .setOrigin(0.5);
    y += 28;

    if (runs.length === 0) {
      this.add
        .text(SCREEN_W / 2, y, i18n.noRecords, { fontSize: "14px", color: "#888888" })
        .setOrigin(0.5);
      return;
    }

    for (let i = 0; i < runs.length; i++) {
      const r = runs[i];
      this.add
        .text(
          SCREEN_W / 2,
          y,
          i18n.rankEntry(i + 1, formatTime(r.totalElapsedMs), r.date.substring(0, 10)),
          {
            fontSize: "13px",
            color: "#cccccc",
          },
        )
        .setOrigin(0.5);
      y += 24;
    }
  }
}
