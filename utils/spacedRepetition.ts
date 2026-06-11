// 艾宾浩斯遗忘曲线复习阶段（以天为单位）
export const REVIEW_STAGES = [
  { stage: 0, label: '待首次复习', interval: 0 },
  { stage: 1, label: '1天后', interval: 1 * 24 * 60 * 60 * 1000 },
  { stage: 2, label: '2天后', interval: 2 * 24 * 60 * 60 * 1000 },
  { stage: 3, label: '4天后', interval: 4 * 24 * 60 * 60 * 1000 },
  { stage: 4, label: '7天后', interval: 7 * 24 * 60 * 60 * 1000 },
  { stage: 5, label: '15天后', interval: 15 * 24 * 60 * 60 * 1000 },
  { stage: 6, label: '30天后', interval: 30 * 24 * 60 * 60 * 1000 },
  { stage: 7, label: '长期记忆', interval: Infinity },
];

export function getNextReviewTime(reviewStage: number): number {
  if (reviewStage >= 7) return Infinity;
  const interval = REVIEW_STAGES[Math.min(reviewStage, 6)]?.interval ?? REVIEW_STAGES[1].interval;
  return Date.now() + interval;
}

export function getStageLabel(stage: number): string {
  return REVIEW_STAGES[Math.min(stage, 7)]?.label ?? '未知';
}

export function isInLongTermMemory(stage: number): boolean {
  return stage >= 7;
}
