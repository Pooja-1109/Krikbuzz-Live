import { useState } from "react";
import { askMatchQuestion } from "../../services/api.js";

const SUGGESTIONS = [
  "Who is the top scorer?",
  "What is the current score?",
  "What is the run rate?",
  "Who is bowling?",
  "How many runs are required?",
];

const MAX_QUESTION_LENGTH = 300;

export function AskMatchPanel({ matchId = "demo" }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitQuestion(rawQuestion) {
    if (loading) return;
    const trimmed = rawQuestion.trim();
    if (!trimmed) {
      setError("Please enter a question about this match.");
      return;
    }

    setError("");
    setAnswer("");
    setLoading(true);
    try {
      const res = await askMatchQuestion(matchId, trimmed);
      setAnswer(res?.answer || "No answer returned.");
    } catch (err) {
      if (err.status === 429 || err.code === "RATE_LIMITED") {
        setError(err.message || "Too many questions. Please wait a minute.");
      } else if (err.status === 404) {
        setError("Match was not found on the server.");
      } else {
        setError(err.message || "Could not answer question right now.");
      }
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    submitQuestion(question);
  }

  return (
    <div className="rounded-xl bg-gradient-to-br from-[#0e2036] to-surface border border-cyan/30 p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-line">
        <h2 className="text-base font-bold text-white">Ask the Match</h2>
        <span className="font-mono text-[11px] text-cyan">
          Grounded in live match data
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => {
              setQuestion(prompt);
              submitQuestion(prompt);
            }}
            className="rounded-full bg-surface-elevated border border-line px-3 py-1.5 text-xs text-ink-secondary hover:border-cyan hover:text-white disabled:opacity-50 transition-colors"
          >
            {prompt}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <label htmlFor="ask-match-input" className="sr-only">
          Ask a question about this match
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="ask-match-input"
            type="text"
            maxLength={MAX_QUESTION_LENGTH}
            value={question}
            disabled={loading}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about score, batters, overs, extras..."
            className="flex-1 rounded-lg bg-canvas border border-line px-3.5 py-2.5 text-sm text-white placeholder:text-ink-muted focus:border-lime"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-lime px-5 py-2.5 text-xs font-bold text-canvas hover:bg-lime-dim disabled:opacity-60 transition-colors"
          >
            {loading ? "Asking..." : "Ask"}
          </button>
        </div>
        <div className="flex justify-end font-mono text-[11px] text-ink-muted tabular-nums">
          {question.length}/{MAX_QUESTION_LENGTH}
        </div>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-coral-soft border border-coral/35 px-3.5 py-2.5 text-xs text-[#ff9f87]"
        >
          {error}
        </p>
      )}

      {answer && (
        <div
          role="status"
          className="rounded-lg bg-canvas border border-cyan/35 px-4 py-3 text-sm text-white leading-relaxed animate-fade-in"
        >
          {answer}
        </div>
      )}
    </div>
  );
}
