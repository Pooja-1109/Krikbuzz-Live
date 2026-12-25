import { RefreshCw, Send, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext.jsx";
import { askMatchQuestion } from "../../services/api.js";

const MAX_QUESTION_LENGTH = 300;

function sourceBadge(source, aiStatus, t) {
  if (source === "gemini") {
    return {
      label: t("ask.sourceGemini"),
      cls: "bg-lime text-canvas",
      icon: true,
    };
  }
  if (source === "calculated") {
    return {
      label: t("ask.sourceCalculated"),
      cls: "bg-cyan/15 text-cyan border border-cyan/30",
      icon: false,
    };
  }
  if (source === "fallback") {
    return {
      label:
        aiStatus === "quota_exceeded"
          ? t("ask.sourceFallbackQuota")
          : t("ask.sourceFallback"),
      cls: "bg-amber/15 text-amber border border-amber/30",
      icon: false,
    };
  }
  return {
    label: t("ask.sourceUnavailable"),
    cls: "bg-surface-elevated text-ink-muted border border-line",
    icon: false,
  };
}

export function AskMatchPanel({
  matchId = "demo",
  askFn = askMatchQuestion,
  suggestions = null,
}) {
  const { t, lang } = useLanguage();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState("");
  const [lastFailedQuestion, setLastFailedQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const seqRef = useRef(1);

  const activeSuggestions = Array.isArray(suggestions)
    ? suggestions
    : t("ask.demoSuggestions");

  async function submitQuestion(rawQuestion) {
    if (loading) return;
    const trimmed = rawQuestion.trim();
    if (!trimmed) {
      setError(t("ask.emptyError"));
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
      const res = await askFn(matchId, trimmed, lang);
      const aiMsg = {
        id: `a-${seqRef.current++}`,
        role: "ai",
        text: res?.answer || t("ask.noAnswer"),
        source: res?.source || null,
        aiStatus: res?.aiStatus || null,
        model: res?.model || null,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setLastFailedQuestion(trimmed);
      if (err.status === 429 || err.code === "RATE_LIMITED") {
        setError(err.message || t("ask.rateLimitError"));
      } else if (err.status === 404) {
        setError(t("ask.notFoundError"));
      } else {
        setError(err.message || t("ask.genericError"));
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
    <div className="relative overflow-hidden rounded-3xl border border-indigo-400/35 bg-gradient-to-br from-[#1b1f4b] via-[#121e42] to-[#0b1831] shadow-[0_16px_44px_rgba(3,9,20,0.52)]">
      <div
        className="h-1 w-full bg-gradient-to-r from-[#8b5cf6] via-[#3b82f6] to-cyan"
        aria-hidden="true"
      />

      <div className="p-5 sm:p-7 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8b5cf6]/35 via-[#3b82f6]/30 to-cyan/25 border border-indigo-400/45 text-cyan shadow-[0_0_20px_rgba(139,92,246,0.22)]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-[#c4b5fd] to-cyan bg-clip-text text-transparent leading-tight">
                {t("ask.title")}
              </h2>
              <p className="text-xs text-ink-secondary">
                {t("ask.subtitle")}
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
              {t("ask.clearChat")}
            </button>
          )}
        </div>

        {/* Prompt Suggestions */}
        <div className="flex flex-wrap gap-2">
          {Array.isArray(activeSuggestions) &&
            activeSuggestions.map((prompt) => (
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
                ? sourceBadge(msg.source, msg.aiStatus, t)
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
                  <span>{t("ask.thinking")}</span>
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
                {t("home.retry")}
              </button>
            )}
          </div>
        )}

        {/* Composer */}
        <form onSubmit={handleSubmit} className="space-y-1.5">
          <label htmlFor="ask-match-input" className="sr-only">
            {t("ask.inputLabel")}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="ask-match-input"
              type="text"
              maxLength={MAX_QUESTION_LENGTH}
              value={question}
              disabled={loading}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t("ask.placeholder")}
              className="flex-1 rounded-xl bg-[#071121] border border-white/15 px-4 py-2.5 text-sm text-white placeholder:text-ink-muted focus:border-lime focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-lime px-5 py-2.5 text-xs font-bold text-canvas shadow-[0_4px_14px_rgba(182,240,66,0.25)] hover:bg-lime-dim disabled:opacity-60 transition-all"
            >
              <Send className="h-3.5 w-3.5" />
              {loading ? t("ask.asking") : t("ask.askBtn")}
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
