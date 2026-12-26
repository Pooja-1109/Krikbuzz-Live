import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useLanguage } from "../../context/LanguageContext.jsx";
import { postChatMessage } from "../../services/api.js";
import { EmptyView } from "../StateViews.jsx";

const MAX_CHAT_LENGTH = 280;

function avatarInitials(name = "Fan") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "F";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function avatarColor(name = "") {
  const colors = [
    "from-[#35D5E8] to-[#203B68]",
    "from-[#7655D9] to-[#3b82f6]",
    "from-[#B7F34A] to-[#15803d]",
    "from-[#FF713D] to-[#9a3412]",
    "from-[#F2B544] to-[#b45309]",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return colors[hash % colors.length];
}

export function FanChatPanel({
  matchId = "demo",
  messages = [],
  onMessageSent = null,
}) {
  const { user, token } = useAuth();
  const { t, locale } = useLanguage();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!token || sending) return;
    const trimmed = text.trim();
    if (!trimmed) {
      setError(t("chat.emptyError"));
      return;
    }

    setError("");
    setSending(true);
    try {
      const res = await postChatMessage(matchId, { text: trimmed }, token);
      setText("");
      if (typeof onMessageSent === "function" && res?.message) {
        onMessageSent(res.message);
      }
    } catch (err) {
      if (err.status === 422 || err.code === "MESSAGE_BLOCKED") {
        setError(err.message || t("chat.blockedError"));
      } else if (err.status === 429 || err.code === "RATE_LIMITED") {
        setError(err.message || t("chat.rateError"));
      } else if (err.status === 401) {
        setError(t("chat.authError"));
      } else {
        setError(err.message || t("chat.genericError"));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-2xl bg-[#172747] border border-white/12 overflow-hidden shadow-lg">
      <div className="flex items-baseline justify-between gap-2 px-5 py-4 border-b border-white/12 bg-[#203B68]/45">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">{t("chat.title")}</h2>
          <p className="text-xs text-[#C3CEE0]">
            Real-time moderated chat · 5 messages per 10 seconds
          </p>
        </div>
        <span className="font-mono text-xs text-[#35D5E8]">
          {messages.length === 1
            ? t("chat.msgSingular", { n: messages.length })
            : t("chat.msgPlural", { n: messages.length })}
        </span>
      </div>

      {messages.length === 0 ? (
        <div className="p-5">
          <EmptyView
            title={t("chat.emptyTitle")}
            message={t("chat.emptyMessage")}
          />
        </div>
      ) : (
        <ul
          ref={listRef}
          className="divide-y divide-white/10 px-5 max-h-96 overflow-y-auto"
        >
          {messages.map((msg) => {
            const name = msg.userName || "Fan";
            return (
              <li key={msg.id} className="flex items-start gap-3 py-3.5 animate-fade-in">
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${avatarColor(
                    name
                  )} font-mono text-xs font-extrabold text-white shadow`}
                  aria-hidden="true"
                >
                  {avatarInitials(name)}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#35D5E8] truncate">
                      {name}
                    </span>
                    {msg.createdAt && (
                      <span className="font-mono text-[11px] text-[#C3CEE0]/75 tabular-nums shrink-0">
                        {new Date(msg.createdAt).toLocaleTimeString(locale || undefined, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                  <p className="text-sm sm:text-[15px] text-white break-words leading-relaxed">
                    {msg.text}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="border-t border-white/12 bg-[#101B35]/75 px-4 py-3.5 space-y-2">
        {!user ? (
          <p className="text-xs sm:text-sm text-[#C3CEE0]">
            <Link to="/login" className="font-bold text-[#B7F34A] hover:underline">
              {t("chat.loginLink")}
            </Link>{" "}
            {t("chat.loginSuffix")}
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2">
            <label htmlFor="chat-message-input" className="sr-only">
              {t("chat.inputLabel")}
            </label>
            <div className="flex gap-2">
              <input
                id="chat-message-input"
                type="text"
                maxLength={MAX_CHAT_LENGTH}
                value={text}
                disabled={sending}
                onChange={(e) => setText(e.target.value)}
                placeholder={t("chat.placeholder")}
                className="flex-1 rounded-xl border border-white/15 bg-[#172747] px-3.5 py-2.5 text-sm text-white placeholder:text-[#C3CEE0]/60 focus:border-[#B7F34A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending}
                className="rounded-xl bg-[#B7F34A] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-[#101B35] hover:bg-[#a6e635] disabled:opacity-60 transition-colors"
              >
                {sending ? t("chat.sending") : t("chat.send")}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span
                className="text-[#ffb399] font-medium"
                role={error ? "alert" : undefined}
              >
                {error}
              </span>
              <span className="font-mono text-[#C3CEE0]/75 tabular-nums">
                {text.length}/{MAX_CHAT_LENGTH}
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
