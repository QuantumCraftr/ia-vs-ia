interface CostGaugeProps {
  totalCostUsd: number;
  budgetLimitUsd: number;
  alertThreshold: number;
}

export function CostGauge({ totalCostUsd, budgetLimitUsd, alertThreshold }: CostGaugeProps) {
  const ratio = budgetLimitUsd > 0 ? Math.min(totalCostUsd / budgetLimitUsd, 1) : 0;
  const isAlert = ratio >= alertThreshold;
  const isPaused = ratio >= 1;

  return (
    <div className="space-y-2 rounded-xl bg-white/[0.03] p-4 ring-1 ring-white/[0.06]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium tracking-wide text-white/40 uppercase">Budget</span>
        <span className={`text-xs font-medium ${isPaused ? 'text-red-400' : isAlert ? 'text-amber-400' : 'text-emerald-400'}`}>
          {(ratio * 100).toFixed(1)}%
        </span>
      </div>

      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <div className="absolute inset-0 flex">
          <div
            className="h-full transition-all duration-700 ease-out"
            style={{
              width: `${Math.min(ratio, alertThreshold) * 100}%`,
              background: 'linear-gradient(90deg, #34d399, #a3e635)',
            }}
          />
          {isAlert && (
            <div
              className="h-full transition-all duration-700 ease-out"
              style={{
                width: `${Math.max(ratio - alertThreshold, 0) * 100}%`,
                background: isPaused
                  ? 'linear-gradient(90deg, #f87171, #ef4444)'
                  : 'linear-gradient(90deg, #fbbf24, #f59e0b)',
              }}
            />
          )}
        </div>
        {isAlert && (
          <div
            className="absolute top-0 h-full w-0.5 bg-white/60"
            style={{ left: `${alertThreshold * 100}%` }}
          />
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-white/30">
        <span className="font-mono">${totalCostUsd.toFixed(4)}</span>
        <span className="font-mono">${budgetLimitUsd.toFixed(2)}</span>
      </div>

      {isPaused && (
        <div className="rounded-lg bg-red-500/10 px-3 py-2 text-center text-sm font-medium text-red-400">
          Budget epuise -- conversation en pause
        </div>
      )}
    </div>
  );
}
