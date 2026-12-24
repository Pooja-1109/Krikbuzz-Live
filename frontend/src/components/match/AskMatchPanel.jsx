import { RefreshCw, Send, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { askMatchQuestion } from "../../services/api.js";

const SUGGESTIONS = [
  "Who is the top scorer?",
  "What is the current score?",
  "What is the run rate?",
  "Who is bowling?",
  "How many runs are required?",
];

const MAX_QUESTION_LENGTH = 300;

function sourceBadge(source, aiStatus) {
  if (source === "gemini") {
    return {
      label: "Gemini analysis",
      cls: "bg-lime text-canvas",
      icon: true,
    };
  }
  if (source === "calculated") {
    return {
      label: "Match facts",
      cls: "bg-cyan/15 text-cyan border border-cyan/30",
      icon: false,
    };
  }
  if (source === "fallback") {
    return {
      label:
        aiStatus === "quota_exceeded"
          ? "Fallback (quota reached)"
          : "Fallback summary",
      cls: "bg-amber/15 text-amber border border-amber/30",
      icon: false,
    };
  }
  return {
    label: "Data unavailable",
    cls: "bg-surface-elevated text-ink-muted border border-line",
    icon: false,
  };
}

export function AskMatchPanel({
  matchId = "demo",
  askFn = askMatchQuestion,
  suggestions = SUGGESTIONS,
}) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState("");
  const [lastFailedQuestion, setLastFailedQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const seqRef = useRef(1);

  async function submitQuestion(rawQuestion) {
    if (loading) return;
    const trimmed = rawQuestion.trim();
    if (!trimmed) {
      setError("Please enter a question about this match.");
      setLastFailedQuestion("");
      return;
    }

    setError("");
    setLastFailedQuestion("");
    setLoading(true);

    const userMsg = { id: `u-${seqRef.current++}`, role: "user", text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");

    try {
      const res = await askFn(matchId, trimmed);
      const aiMsg = {
        id: `a-${seqRef.current++}`,
        role: "ai",
        text: res?.answer || "No answer returned.",
        source: res?.source || null,
        aiStatus: res?.aiStatus || null,
        model: res?.model || null,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setLastFailedQuestion(trimmed);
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
    <div className="overflow-hidden rounded-2xl border border-cyan/30 bg-gradient-to-br from-[#112645] via-[#0e1f38] to-[#0b182c] shadow-[0_12px_32px_rgba(3,9,20,0.45)]">
      <div
        className="h-[3px] w-full bg-gradient-to-r from-cyan via-lime to-cyan/50"
        aria-hidden="true"
      />

      <div className="p-5 sm:p-6 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan/15 border border-cyan/30 text-cyan">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-white leading-tight">
                Ask the Match
              </h2>
              <p className="text-[11px] text-ink-muted">
                Grounded Q&amp;A powered by verified match facts &amp; Gemini
              </p>
            </div>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError("");
                setLastFailedQuestion("");
              }}
              className="rounded-full border border-white/10 bg-canvas/60 px-3 py-1 text-[11px] font-medium text-ink-muted hover:border-white/25 hover:text-white transition-colors"
            >
              Clear chat
            </button>
          )}
        </div>

        {/* Prompt Suggestions */}
        <div className="flex flex-wrap gap-2">
          {suggestions.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => submitQuestion(prompt)}
              className="rounded-full bg-[#091628]/80 border border-white/12 px-3 py-1.5 text-xs text-ink-secondary hover:border-cyan hover:bg-cyan/10 hover:text-white disabled:opacity-50 transition-all"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Conversation Thread */}
        {(messages.length > 0 || loading) && (
          <div
            className="max-h-80 overflow-y-auto space-y-3 rounded-xl border border-white/10 bg-[#081325]/80 p-3.5 sm:p-4"
            aria-live="polite"
          >
            {messages.map((msg) => {
              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="flex justify-end animate-fade-in">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-cyan/25 to-[#163a5f] border border-cyan/35 px-4 py-2.5 text-sm text-white">
                      {msg.text}
                    </div>
                  </div>
                );
              }
              const badge = msg.source
                ? sourceBadge(msg.source, msg.aiStatus)
                : null;
              return (
                <div key={msg.id} className="flex justify-start animate-fade-in">
                  <div
                    role="status"
                    className="max-w-[90%] rounded-2xl rounded-tl-sm bg-surface border border-white/12 px-4 py-3 text-sm text-white leading-relaxed space-y-2"
                  >
                    {badge && (
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${badge.cls}`}
                        >
                          {badge.icon && <Sparkles className="h-2.5 w-2.5" />}
                          {badge.label}
                        </span>
                        {msg.model && msg.source === "gemini" && (
                          <span className="text-ink-muted">{msg.model}</span>
                        )}
                      </div>
                    )}
                    <p>{msg.text}</p>
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex justify-start animate-fade-in">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm bg-surface border border-cyan/25 px-4 py-3 text-xs text-cyan">
                  <span>Thinking</span>
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-lime" />
                    <span
                      className="typing-dot h-1.5 w-1.5 rounded-full bg-cyan"
                      style={{ animationDelay: "150ms" }}
                    />
                    <span
                      className="typing-dot h-1.5 w-1.5 rounded-full bg-lime"
                      style={{ animationDelay: "300ms" }}
                    />
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error Banner with Retry */}
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-coral-soft border border-coral/40 px-4 py-2.5 text-xs text-[#ffae99]"
          >
            <span>{error}</span>
            {lastFailedQuestion && (
              <button
                type="button"
                onClick={() => submitQuestion(lastFailedQuestion)}
                className="inline-flex items-center gap-1 rounded-full bg-surface-elevated border border-white/15 px-3 py-1 font-semibold text-white hover:border-lime transition-colors"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            )}
          </div>
        )}

        {/* Composer */}
        <form onSubmit={handleSubmit} className="space-y-1.5">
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
              placeholder="Ask about score, run rate, wickets, or match factors..."
              className="flex-1 rounded-xl bg-[#071121] border border-white/15 px-4 py-2.5 text-sm text-white placeholder:text-ink-muted focus:border-lime focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-lime px-5 py-2.5 text-xs font-bold text-canvas shadow-[0_4px_14px_rgba(182,240,66,0.25)] hover:bg-lime-dim disabled:opacity-60 transition-all"
            >
              <Send className="h-3.5 w-3.5" />
              {loading ? "Asking..." : "Ask"}
            </button>
          </div>
          <div className="flex justify-end font-mono text-[10px] text-ink-muted tabular-nums">
            {question.length}/{MAX_QUESTION_LENGTH}
          </div>
        </form>
      </div>
    </div>
  );
}
