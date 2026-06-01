export type Lang = "en" | "ja";

const LANG_KEY = "magnetica_lang";

export function getLang(): Lang {
  const v = localStorage.getItem(LANG_KEY);
  return v === "ja" ? "ja" : "en";
}

export function setLang(lang: Lang): void {
  localStorage.setItem(LANG_KEY, lang);
}

interface Strings {
  subtitle: string;
  gameStart: string;
  noRecords: string;
  ranking: string;
  rankEntry(rank: number, time: string, date: string): string;
  stageHUD(id: number, total: number, retries: number, sec?: string): string;
  retryButton: string;
  polarityButton: string;
  skipTutorial: string;
  clearMsg: string;
  restartConfirm: string;
  yes: string;
  no: string;
  allClear: string;
  totalTime(t: string): string;
  stageTimes: string;
  scrollHint: string;
  toTitle: string;
  bestTag: string;
  stageEntry(id: number, time: string, retries: number): string;
  diffLabel(ms: number): string;
  debugLabel: string;
  langToggle: string;
  tutorialText(stageId: number): string | null;
}

const en: Strings = {
  subtitle: "Guide the ball to the goal using magnetic fields",
  gameStart: "▶ Start Game",
  noRecords: "No records",
  ranking: "Ranking (Top 10)",
  rankEntry: (rank, time, date) => `#${rank}  ${time}  ${date}`,
  stageHUD: (id, total, retries, sec) =>
    `Stage ${id}/${total}  Retries: ${retries}${sec !== undefined ? `  ${sec}s` : ""}`,
  retryButton: "Retry",
  polarityButton: "Switch\nPolarity",
  skipTutorial: "Skip Tutorial ▶",
  clearMsg: "CLEAR!",
  restartConfirm: "Return to the title screen?",
  yes: "Yes",
  no: "No",
  allClear: "ALL CLEAR!",
  totalTime: (t) => `Total Time: ${t}`,
  stageTimes: "Stage Times (Personal Best)",
  scrollHint: "▲▼ Scroll",
  toTitle: "Title",
  bestTag: "BEST",
  stageEntry: (id, time, retries) => `S${id}  ${time}  Retries:${retries}`,
  diffLabel: (ms) => {
    const sign = ms <= 0 ? "" : "+";
    return `${sign}${(ms / 1000).toFixed(2)}s`;
  },
  debugLabel: "[DEBUG] Jump to stage",
  langToggle: "JA",
  tutorialText: (stageId) => {
    switch (stageId) {
      case 1:
        return "Opposite poles attract.\nDrag the ball and release to launch.\nRide the magnet toward the goal!";
      case 2:
        return "Same poles repel!\nUse SPACE (or the button) to switch polarity\nand use repulsion to reach the goal.";
      case 3:
        return "Falling into a black hole resets the stage!\nAvoid the holes and reach the goal.";
      case 4:
        return "No guide this time.\nMaster attraction and repulsion to reach the goal!";
      default:
        return null;
    }
  },
};

const ja: Strings = {
  subtitle: "磁場でボールをゴールへ導け",
  gameStart: "▶ ゲームスタート",
  noRecords: "記録なし",
  ranking: "ランキング (上位10件)",
  rankEntry: (rank, time, date) => `${rank}位  ${time}  ${date}`,
  stageHUD: (id, total, retries, sec) =>
    `ステージ ${id}/${total}  リトライ: ${retries}${sec !== undefined ? `  ${sec}s` : ""}`,
  retryButton: "やり直す",
  polarityButton: "極性\n切替",
  skipTutorial: "チュートリアルをスキップ ▶",
  clearMsg: "CLEAR!",
  restartConfirm: "タイトルに戻りますか？",
  yes: "はい",
  no: "いいえ",
  allClear: "ALL CLEAR!",
  totalTime: (t) => `総合タイム: ${t}`,
  stageTimes: "ステージ別記録 (自己ベスト)",
  scrollHint: "▲▼ スクロール",
  toTitle: "タイトルへ",
  bestTag: "BEST",
  stageEntry: (id, time, retries) => `S${id}  ${time}  リトライ:${retries}`,
  diffLabel: (ms) => {
    const sign = ms <= 0 ? "" : "+";
    return `${sign}${(ms / 1000).toFixed(2)}s`;
  },
  debugLabel: "[DEBUG] ステージへ直接移動",
  langToggle: "EN",
  tutorialText: (stageId) => {
    switch (stageId) {
      case 1:
        return "異なる極は引きつけ合います。\nボールをドラッグして放すと発射できます。\n磁石に引き寄せられながらゴールへ！";
      case 2:
        return "同じ極は反発します！\nスペースキー（またはボタン）で極性を切り替えると\n反発力を利用してゴールに届けられます。";
      case 3:
        return "黒い穴に落ちると最初からやり直しです！\n穴を避けながらゴールを目指しましょう。";
      case 4:
        return "ガイドはありません。引力と斥力を使いこなしてゴールへ！";
      default:
        return null;
    }
  },
};

export function t(): Strings {
  return getLang() === "ja" ? ja : en;
}
