import { type StageData, validateStageData } from "./schema";

const stageModules = import.meta.glob<{ default: unknown }>("./data/*.json", { eager: true });

let cachedStages: StageData[] | null = null;

export function getAllStages(): StageData[] {
  if (cachedStages) return cachedStages;

  const stages: StageData[] = [];
  for (const path of Object.keys(stageModules).sort()) {
    try {
      const raw = stageModules[path].default;
      stages.push(validateStageData(raw));
    } catch (e) {
      throw new Error(`Failed to load stage from ${path}: ${String(e)}`);
    }
  }

  stages.sort((a, b) => a.id - b.id);
  cachedStages = stages;
  return stages;
}

export function getStage(id: number): StageData {
  const stages = getAllStages();
  const stage = stages.find((s) => s.id === id);
  if (!stage) throw new Error(`Stage ${id} not found`);
  return stage;
}

export function getTotalStages(): number {
  return getAllStages().length;
}
