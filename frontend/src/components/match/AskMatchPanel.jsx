import { PREVIEW_AI_PROMPTS } from "../../services/previewMatches.js";

export function AskMatchPanel() {
  return (
    <div className="rounded-xl bg-navy text-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-white/15">
        <h2 className="text-base font-bold text-white">Ask the Match</h2>
        <span className="font-mono text-[11px] text-lime">
          Future stage (Gemini API)
        </span>
      </div>

      <p className="text-sm text-white/80 leading-relaxed">
        AI match Q&amp;A is not connected yet. Sample questions shown below:
      </p>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {PREVIEW_AI_PROMPTS.map((prompt) => (
          <div
            key={prompt}
            className="rounded-md bg-white/10 px-3 py-2.5 text-xs text-white/90"
          >
            “{prompt}”
          </div>
        ))}
      </div>

      <label htmlFor="ask-match-preview-input" className="sr-only">
        Ask the Match preview input
      </label>
      <input
        id="ask-match-preview-input"
        type="text"
        disabled
        placeholder="Ask the Match is disabled in Stage 1"
        className="w-full cursor-not-allowed rounded-md bg-white/10 border border-white/15 px-3.5 py-2.5 text-xs text-white/60 placeholder:text-white/45"
      />
    </div>
  );
}
