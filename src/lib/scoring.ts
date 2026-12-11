export interface EvaluationInputs {
  departmental: number;
  collaboration: number;
  integrated: number;
  presentation: number;
}

export function computeWeightedBase(inputs: EvaluationInputs): number {
  const raw =
    inputs.departmental * 0.35 +
    inputs.collaboration * 0.2 +
    inputs.integrated * 0.25 +
    inputs.presentation * 0.1;
  return Math.round(raw * 100) / 100;
}

export function calculateCompanyScore(params: {
  evaluations: EvaluationInputs[];
  sideQuestRawPoints: number;
  penaltyPoints?: number;
  sideQuestCap?: number;
}) {
  const {
    evaluations,
    sideQuestRawPoints,
    penaltyPoints = 0,
    sideQuestCap = 10,
  } = params;

  const baseScore =
    evaluations.length === 0
      ? 0
      : Math.round(
          (evaluations.reduce((sum, e) => sum + computeWeightedBase(e), 0) /
            evaluations.length) *
            100
        ) / 100;

  const sideQuestBonus = Math.min(sideQuestCap, Math.max(0, sideQuestRawPoints));
  const rawFinal = baseScore + sideQuestBonus - Math.max(0, penaltyPoints);
  const finalScore = Math.max(0, Math.min(100, Math.round(rawFinal * 100) / 100));

  return {
    baseScore,
    sideQuestBonus,
    penaltyPoints,
    finalScore,
  };
}
