import { describe, it, expect, beforeEach } from "vitest";
import { RecordStore, type RunRecord } from "./RecordStore";

function makeStorage(): Storage {
  const store: Record<string, string> = {};
  return {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      for (const k in store) delete store[k];
    },
    key: () => null,
    length: 0,
  };
}

function makeRun(totalMs: number): RunRecord {
  return {
    date: new Date().toISOString(),
    totalElapsedMs: totalMs,
    stages: [],
  };
}

describe("RecordStore", () => {
  let store: RecordStore;

  beforeEach(() => {
    store = new RecordStore(makeStorage());
  });

  it("starts with an empty ranking", () => {
    expect(store.getRuns()).toHaveLength(0);
  });

  it("saves a run", () => {
    store.saveRun(makeRun(60000));
    expect(store.getRuns()).toHaveLength(1);
  });

  it("sorts records by fastest time", () => {
    store.saveRun(makeRun(90000));
    store.saveRun(makeRun(30000));
    store.saveRun(makeRun(60000));
    const runs = store.getRuns();
    expect(runs[0].totalElapsedMs).toBe(30000);
    expect(runs[1].totalElapsedMs).toBe(60000);
    expect(runs[2].totalElapsedMs).toBe(90000);
  });

  it("caps at 10 records", () => {
    for (let i = 0; i < 15; i++) {
      store.saveRun(makeRun(i * 1000));
    }
    expect(store.getRuns()).toHaveLength(10);
  });

  it("clearAll removes all records", () => {
    store.saveRun(makeRun(60000));
    store.clearAll();
    expect(store.getRuns()).toHaveLength(0);
  });
});

describe("RecordStore – per-stage personal bests", () => {
  let store: RecordStore;

  beforeEach(() => {
    store = new RecordStore(makeStorage());
  });

  it("starts with no best times", () => {
    expect(store.getBestStageTimes()).toEqual({});
    expect(store.getBestStageTime(5)).toBeUndefined();
  });

  it("returns undefined on first clear and saves the record", () => {
    const prev = store.updateBestStageTime(5, 12000);
    expect(prev).toBeUndefined();
    expect(store.getBestStageTime(5)).toBe(12000);
  });

  it("saves the new record when beaten by a faster time", () => {
    store.updateBestStageTime(5, 12000);
    const prev = store.updateBestStageTime(5, 9000);
    expect(prev).toBe(12000);
    expect(store.getBestStageTime(5)).toBe(9000);
  });

  it("does not update the record with a slower time", () => {
    store.updateBestStageTime(5, 9000);
    const prev = store.updateBestStageTime(5, 12000);
    expect(prev).toBe(9000);
    expect(store.getBestStageTime(5)).toBe(9000);
  });

  it("manages multiple stages independently", () => {
    store.updateBestStageTime(5, 10000);
    store.updateBestStageTime(6, 20000);
    expect(store.getBestStageTime(5)).toBe(10000);
    expect(store.getBestStageTime(6)).toBe(20000);
  });

  it("clearAll also removes best times", () => {
    store.updateBestStageTime(5, 9000);
    store.clearAll();
    expect(store.getBestStageTime(5)).toBeUndefined();
  });
});

describe("RecordStore – has-played flag", () => {
  let store: RecordStore;

  beforeEach(() => {
    store = new RecordStore(makeStorage());
  });

  it("starts as not played", () => {
    expect(store.hasPlayed()).toBe(false);
  });

  it("hasPlayed returns true after markPlayed", () => {
    store.markPlayed();
    expect(store.hasPlayed()).toBe(true);
  });

  it("clearAll also resets the flag", () => {
    store.markPlayed();
    store.clearAll();
    expect(store.hasPlayed()).toBe(false);
  });
});
