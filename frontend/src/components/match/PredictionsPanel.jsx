import { PREVIEW_PREDICTIONS } from "../../services/previewMatches.js";

export function PredictionsPanel() {
  return (
    <div className="rounded-xl bg-white border border-rule p-5 sm:p-6 space-y-5">
      <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-rule">
        <h2 className="text-base font-bold text-green-deep">Predictions</h2>
        <span className="font-mono text-[11px] text-ink-muted">
          Preview only
        </span>
      </div>

      <div className="space-y-5">
        {PREVIEW_PREDICTIONS.map((item) => (
          <div key={item.id} className="space-y-2.5">
            <p className="text-sm font-semibold text-ink">{item.question}</p>
            <div className="space-y-2">
              {item.options.map((opt) => (
                <div key={opt.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-secondary">{opt.label}</span>
                    <span className="font-mono font-semibold text-green tabular-nums">
                      {opt.percent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-cream overflow-hidden">
                    <div
                      className="h-full rounded-full bg-green"
                      style={{ width: `${opt.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-ink-muted pt-2 border-t border-rule">
        Static sample percentages. Voting is not connected yet.
      </p>
    </div>
  );
}
