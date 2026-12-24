import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { postChatMessage } from "../../services/api.js";
import { EmptyView } from "../StateViews.jsx";

const MAX_CHAT_LENGTH = 280;

export function FanChatPanel({
  matchId = "demo",
  messages = [],
  onMessageSent = null,
}) {
  const { user, token } = useAuth();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!token || sending) return;
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Please enter a message.");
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
        setError(err.message || "Message blocked by moderation.");
      } else if (err.status === 429 || err.code === "RATE_LIMITED") {
        setError(err.message || "Too many messages. Please wait a moment.");
      } else if (err.status === 401) {
        setError("Please log in to send chat messages.");
      } else {
        setError(err.message || "Could not send message.");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-xl bg-surface border border-line overflow-hidden">
      <div className="flex items-baseline justify-between gap-2 px-5 py-4 border-b border-line">
        <h2 className="text-base font-bold text-white">Fan Chat</h2>
        <span className="font-mono text-[11px] text-ink-muted">
          {messages.length} message{messages.length === 1 ? "" : "s"}
        </span>
      </div>

      {messages.length === 0 ? (
        <div className="p-4">
          <EmptyView
            title="No messages yet"
            message="Start the conversation about the match."
          />
        </div>
      ) : (
        <ul className="divide-y divide-line px-5 max-h-96 overflow-y-auto">
          {messages.map((msg) => (
            <li key={msg.id} className="py-3.5 space-y-1 animate-fade-in">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-semibold text-cyan">
                  {msg.userName || "Fan"}
                </span>
                {msg.createdAt && (
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </div>
              <p className="text-sm text-ink-secondary break-words">
                {msg.text}
              </p>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-line bg-canvas/60 px-4 py-3.5 space-y-2">
        {!user ? (
          <p className="text-xs text-ink-secondary">
            <Link to="/login" className="font-semibold text-lime hover:underline">
              Log in
            </Link>{" "}
            to join the live fan chat.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2">
            <label htmlFor="chat-message-input" className="sr-only">
              Chat message
            </label>
            <div className="flex gap-2">
              <input
                id="chat-message-input"
                type="text"
                maxLength={MAX_CHAT_LENGTH}
                value={text}
                disabled={sending}
                onChange={(e) => setText(e.target.value)}
                placeholder="Share your thoughts on the over..."
                className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-white placeholder:text-ink-muted focus:border-lime"
              />
              <button
                type="submit"
                disabled={sending}
                className="rounded-lg bg-lime px-4 py-2 text-xs font-bold text-canvas hover:bg-lime-dim disabled:opacity-60 transition-colors"
              >
                {sending ? "Sending..." : "Send"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span
                className="text-[#ff9f87] font-medium"
                role={error ? "alert" : undefined}
              >
                {error}
              </span>
              <span className="font-mono text-ink-muted tabular-nums">
                {text.length}/{MAX_CHAT_LENGTH}
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
