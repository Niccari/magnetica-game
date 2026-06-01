import { describe, it, expect, beforeEach, vi } from "vitest";

// localStorage is not available in Node, so use a mock.
const store: Record<string, string> = {};
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, val: string) => {
    store[key] = val;
  },
  clear: () => {
    for (const k of Object.keys(store)) delete store[k];
  },
});

const { setLang, t } = await import("./index");

describe("i18n tutorialText", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("EN: stageId 1–4 all return non-null strings", () => {
    setLang("en");
    const i18n = t();
    for (const id of [1, 2, 3, 4]) {
      const text = i18n.tutorialText(id);
      expect(text, `stageId ${id}`).not.toBeNull();
      expect(typeof text).toBe("string");
    }
  });

  it("JA: stageId 1–4 all return non-null strings", () => {
    setLang("ja");
    const i18n = t();
    for (const id of [1, 2, 3, 4]) {
      const text = i18n.tutorialText(id);
      expect(text, `stageId ${id}`).not.toBeNull();
      expect(typeof text).toBe("string");
    }
  });

  it("normal stage (stageId 5) returns null", () => {
    setLang("en");
    expect(t().tutorialText(5)).toBeNull();
    setLang("ja");
    expect(t().tutorialText(5)).toBeNull();
  });

  it("EN and JA return different text for the same stageId", () => {
    setLang("en");
    const enText = t().tutorialText(1);
    setLang("ja");
    const jaText = t().tutorialText(1);
    expect(enText).not.toBe(jaText);
  });

  it("JA tutorial 1 text contains Japanese", () => {
    setLang("ja");
    expect(t().tutorialText(1)).toMatch(/異なる極/);
  });

  it("JA tutorial 3 text mentions holes", () => {
    setLang("ja");
    expect(t().tutorialText(3)).toMatch(/黒い穴/);
  });
});
