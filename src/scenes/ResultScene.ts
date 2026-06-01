import Phaser from "phaser";
import type { RunRecord } from "../records/RecordStore";
import { RecordStore, formatTime } from "../records/RecordStore";
import { SCREEN_H, SCREEN_W } from "../config";
import { t } from "../i18n";

export class ResultScene extends Phaser.Scene {
  static readonly KEY = "ResultScene";

  constructor() {
    super({ key: ResultScene.KEY });
  }

  create(data: { runRecord: RunRecord }): void {
    const { runRecord } = data;
    const i18n = t();

    const bg = this.add.graphics();
    bg.fillStyle(0x1a1a2e);
    bg.fillRect(0, 0, SCREEN_W, SCREEN_H);

    this.add
      .text(SCREEN_W / 2, 50, i18n.allClear, {
        fontSize: "40px",
        color: "#00ff88",
        fontStyle: "bold",
      })
      .setOrigin(0.5);

    // Total time = sum of personal bests across all normal stages.
    const recordStore = new RecordStore();
    const bests = recordStore.getBestStageTimes();
    const normalStages = runRecord.stages.filter((s) => !s.isTutorial);
    const totalBestMs = normalStages.reduce((sum, s) => sum + (bests[s.stageId] ?? s.elapsedMs), 0);

    this.add
      .text(SCREEN_W / 2, 110, i18n.totalTime(formatTime(totalBestMs)), {
        fontSize: "22px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    this.add
      .text(SCREEN_W / 2, 150, i18n.stageTimes, {
        fontSize: "14px",
        color: "#aaaaff",
      })
      .setOrigin(0.5);

    this.buildStageList(runRecord, i18n);

    this.add
      .text(SCREEN_W / 2, SCREEN_H - 36, i18n.toTitle, {
        fontSize: "20px",
        color: "#ffff66",
        backgroundColor: "#333300",
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10)
      .setInteractive({ useHandCursor: true })
      .on("pointerup", () => this.scene.start("TitleScene"));
  }

  private buildStageList(runRecord: RunRecord, i18n: ReturnType<typeof t>): void {
    const top = 176;
    const bottom = SCREEN_H - 70;
    const viewH = bottom - top;
    const lineH = 22;

    const container = this.add.container(0, top);

    const sorted = [...runRecord.stages]
      .filter((s) => !s.isTutorial)
      .sort((a, b) => a.stageId - b.stageId);

    let yy = 0;
    for (const s of sorted) {
      const mainTxt = this.add
        .text(24, yy, i18n.stageEntry(s.stageId, formatTime(s.elapsedMs), s.retries), {
          fontSize: "13px",
          color: "#cccccc",
        })
        .setOrigin(0, 0);
      container.add(mainTxt);

      // Time diff: gold for new PB, green for improvement, red for slower.
      let diffStr: string;
      let diffColor: string;
      if (s.prevBestMs === undefined) {
        diffStr = i18n.bestTag;
        diffColor = "#ffdd44";
      } else {
        const diff = s.elapsedMs - s.prevBestMs;
        diffStr = i18n.diffLabel(diff);
        diffColor = diff <= 0 ? "#44ff88" : "#ff6644";
      }

      const diffTxt = this.add
        .text(SCREEN_W - 24, yy, diffStr, {
          fontSize: "13px",
          color: diffColor,
          fontStyle: "bold",
        })
        .setOrigin(1, 0);
      container.add(diffTxt);

      yy += lineH;
    }

    const contentH = yy;

    const maskG = this.make.graphics({});
    maskG.fillStyle(0xffffff);
    maskG.fillRect(0, top, SCREEN_W, viewH);
    container.setMask(maskG.createGeometryMask());

    const maxScroll = Math.max(0, contentH - viewH);
    if (maxScroll <= 0) return;

    let scroll = 0;
    const apply = () => {
      container.y = top - scroll;
    };

    this.input.on("wheel", (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      scroll = Phaser.Math.Clamp(scroll + dy * 0.5, 0, maxScroll);
      apply();
    });

    let dragging = false;
    let lastY = 0;
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (p.y >= top && p.y <= bottom) {
        dragging = true;
        lastY = p.y;
      }
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (!dragging) return;
      scroll = Phaser.Math.Clamp(scroll - (p.y - lastY), 0, maxScroll);
      lastY = p.y;
      apply();
    });
    this.input.on("pointerup", () => {
      dragging = false;
    });

    this.add
      .text(SCREEN_W / 2, bottom + 2, i18n.scrollHint, {
        fontSize: "11px",
        color: "#666688",
      })
      .setOrigin(0.5, 0);
  }
}
