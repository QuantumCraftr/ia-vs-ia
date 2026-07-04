export type BudgetStatus = 'ok' | 'alert' | 'budget_paused';

export function evaluateBudget(
  totalCostUsd: number,
  budgetLimitUsd: number,
  alertThreshold: number
): { status: BudgetStatus; ratio: number } {
  const ratio = budgetLimitUsd > 0 ? totalCostUsd / budgetLimitUsd : 0;
  if (totalCostUsd >= budgetLimitUsd) return { status: 'budget_paused', ratio };
  if (totalCostUsd >= budgetLimitUsd * alertThreshold) return { status: 'alert', ratio };
  return { status: 'ok', ratio };
}
