const STORAGE_KEY = "magnetica_runs";
const BEST_TIMES_KEY = "magnetica_best_stage_times";
const HAS_PLAYED_KEY = "magnetica_has_played";
const MAX_RUNS = 10;

export interface StageRecord {
  stageId: number;
  elapsedMs: number;
  retries: number;
  isTutorial: boolean;
  /** Best time for this stage before this run. undefined = first clear ever. */
  prevBestMs?: number;
}

export interface RunRecord {
  date: string;
  totalElapsedMs: number;
  stages: StageRecord[];
}

export class RecordStore {
  private storage: Storage;

  constructor(storage: Storage = localStorage) {
    this.storage = storage;
  }

  getRuns(): RunRecord[] {
    const raw = this.storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw) as RunRecord[];
    } catch {
      return [];
    }
  }

  saveRun(run: RunRecord): void {
    const runs = this.getRuns();
    runs.push(run);
    runs.sort((a, b) => a.totalElapsedMs - b.totalElapsedMs);
    const trimmed = runs.slice(0, MAX_RUNS);
    this.storage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  }

  clearAll(): void {
    this.storage.removeItem(STORAGE_KEY);
    this.storage.removeItem(BEST_TIMES_KEY);
    this.storage.removeItem(HAS_PLAYED_KEY);
  }

  getBestStageTimes(): Record<number, number> {
    const raw = this.storage.getItem(BEST_TIMES_KEY);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<number, number>;
    } catch {
      return {};
    }
  }

  getBestStageTime(stageId: number): number | undefined {
    return this.getBestStageTimes()[stageId];
  }

  /**
   * Saves ms as best if it beats the current best.
   * Returns the previous best (undefined if this is the first clear).
   */
  updateBestStageTime(stageId: number, ms: number): number | undefined {
    const bests = this.getBestStageTimes();
    const prev = bests[stageId];
    if (prev === undefined || ms < prev) {
      bests[stageId] = ms;
      this.storage.setItem(BEST_TIMES_KEY, JSON.stringify(bests));
    }
    return prev;
  }

  hasPlayed(): boolean {
    return this.storage.getItem(HAS_PLAYED_KEY) === "1";
  }

  markPlayed(): void {
    this.storage.setItem(HAS_PLAYED_KEY, "1");
  }
}

export function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  const centis = Math.floor((ms % 1000) / 10);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(centis).padStart(2, "0")}`;
}
