import type { RiskItem } from "@/modules/riskRegister/risk-item-schema";

export { deriveRiskFields, expectedCost, probabilityBand, riskScore };
export type { RiskDerivedFields };

// ─── Computed risk fields ───────────────────────────────────────────────────
// Pure derivations of the risk-item fields. These are not stored — they are
// computed from the inputs in risk-item-schema.ts.

// 0–100% probability → band 1–5. Clamped so 100% maps to 5 (not 6), keeping the
// severity × band risk score inside a 5×5 (max 25) matrix.
const probabilityBand = (probability?: number): number | undefined =>
  probability == null
    ? undefined
    : Math.min(Math.floor(probability / 20) + 1, 5);

// riskScore = severity × probabilityBand(probability)
const riskScore = (
  severity?: number,
  probability?: number,
): number | undefined => {
  const band = probabilityBand(probability);
  return severity == null || band == null ? undefined : severity * band;
};

// expectedCost = round(inherentCost × probability / 100).
// Used for both Predicted Cost (inherent probability) and Residual Cost
// (residual probability).
const expectedCost = (
  inherentCost?: number,
  probability?: number,
): number | undefined =>
  inherentCost == null || probability == null
    ? undefined
    : Math.round((inherentCost * probability) / 100);

type RiskDerivedFields = {
  inherentProbBand?: number;
  inherentRiskScore?: number;
  predictedCost?: number;
  residualProbBand?: number;
  residualRiskScore?: number;
  residualCost?: number;
};

// Single source of truth for every derived field, named to match the schema.
// Reused by the detail page and (eventually) the risk-register table.
const deriveRiskFields = (
  item: Pick<
    RiskItem,
    | "inherentCost"
    | "inherentProbability"
    | "inherentSeverity"
    | "residualProbability"
    | "residualSeverity"
  >,
): RiskDerivedFields => ({
  inherentProbBand: probabilityBand(item.inherentProbability),
  inherentRiskScore: riskScore(item.inherentSeverity, item.inherentProbability),
  predictedCost: expectedCost(item.inherentCost, item.inherentProbability),
  residualProbBand: probabilityBand(item.residualProbability),
  residualRiskScore: riskScore(item.residualSeverity, item.residualProbability),
  residualCost: expectedCost(item.inherentCost, item.residualProbability),
});
