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
    <div className="rounded-xl bg-navy text-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-white/15">
        <h2 className="text-base font-bold text-white">Ask the Match</h2>
        <span className="font-mono text-[11px] text-lime">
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
            className="rounded-md bg-white/10 px-3 py-1.5 text-xs text-white/90 hover:bg-white/20 disabled:opacity-50"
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
            className="flex-1 rounded-md bg-white/10 border border-white/20 px-3.5 py-2.5 text-sm text-white placeholder:text-white/50 focus:border-lime"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-lime px-4 py-2.5 text-xs font-bold text-green-deep hover:bg-lime-dim disabled:opacity-60"
          >
            {loading ? "Asking..." : "Ask"}
          </button>
        </div>
        <div className="flex justify-end font-mono text-[11px] text-white/55 tabular-nums">
          {question.length}/{MAX_QUESTION_LENGTH}
        </div>
      </form>

      {error && (
        <p role="alert" className="rounded-md bg-coral/20 px-3.5 py-2.5 text-xs text-white">
          {error}
        </p>
      )}

      {answer && (
        <div
          role="status"
          className="rounded-md bg-white/10 border border-white/15 px-4 py-3 text-sm text-white leading-relaxed"
        >
          {answer}
        </div>
      )}
    </div>
  );
}
