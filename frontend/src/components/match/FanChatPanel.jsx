import { PREVIEW_CHAT } from "../../services/previewMatches.js";

export function FanChatPanel() {
  return (
    <div className="rounded-xl bg-white border border-rule overflow-hidden">
      <div className="flex items-baseline justify-between gap-2 px-5 py-4 border-b border-rule">
        <h2 className="text-base font-bold text-green-deep">Fan Chat</h2>
        <span className="font-mono text-[11px] text-ink-muted">
          Offline preview
        </span>
      </div>

      <ul className="divide-y divide-rule px-5">
        {PREVIEW_CHAT.map((msg) => (
          <li key={msg.id} className="py-3.5 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-green">
                @{msg.user}
              </span>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                ov {msg.time}
              </span>
            </div>
            <p className="text-sm text-ink-secondary">{msg.text}</p>
          </li>
        ))}
      </ul>

      <div className="border-t border-rule bg-cream px-4 py-3">
        <label htmlFor="chat-preview-input" className="sr-only">
          Fan chat preview input
        </label>
        <input
          id="chat-preview-input"
          type="text"
          disabled
          placeholder="Realtime chat arrives in a later stage"
          className="w-full cursor-not-allowed rounded-md border border-rule bg-white px-3 py-2 text-xs text-ink-muted"
        />
      </div>
    </div>
  );
}
