import { Bell, BellOff, BellRing, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { useWicketAlerts } from "../hooks/useWicketAlerts.js";

function StatusBadge({ status }) {
  if (status === "enabled") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/18 border border-lime/50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-lime uppercase">
        <CheckCircle2 className="h-3 w-3" />
        Enabled
      </span>
    );
  }
  if (status === "denied") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-coral/18 border border-coral/50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-coral uppercase">
        <ShieldAlert className="h-3 w-3" />
        Blocked
      </span>
    );
  }
  if (status === "unsupported") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted uppercase">
        Unsupported
      </span>
    );
  }
  if (status === "not-configured") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber/15 border border-amber/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber uppercase">
        Not Configured
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/8 border border-white/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary uppercase">
      {status === "checking" ? "Checking..." : "Disabled"}
    </span>
  );
}

export function WicketAlertsPanel({ matchId = "all", matchLabel = "live matches" }) {
  const { status, busy, error, enable, disable } = useWicketAlerts({ matchId });

  return (
    <section
      aria-label="Wicket Push Alerts"
      className="relative overflow-hidden rounded-2xl border border-coral/30 bg-gradient-to-br from-[#1b223d] via-[#15203b] to-[#101B35] p-4 sm:p-5 space-y-4 shadow-[0_12px_32px_rgba(3,9,20,0.45)]"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-coral via-amber to-lime"
        aria-hidden="true"
      />

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-3 min-w-0">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              status === "enabled"
                ? "bg-lime/15 border-lime/40 text-lime"
                : "bg-coral/15 border-coral/35 text-coral"
            }`}
          >
            {status === "enabled" ? (
              <BellRing className="h-5 w-5" />
            ) : status === "denied" || status === "unsupported" ? (
              <BellOff className="h-5 w-5" />
            ) : (
              <Bell className="h-5 w-5" />
            )}
          </span>
          <div className="min-w-0">
            <h3 className="font-broadcast text-xl font-extrabold uppercase text-white leading-none">
              Wicket Alerts
            </h3>
            <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
              Get real-time browser push alerts only when a wicket falls — never for ordinary balls.
            </p>
          </div>
        </div>
        <StatusBadge status={status} />
      </div>

      {/* Why permission is needed */}
      <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#0c162c]/70 px-3 py-2.5 text-[11px] leading-relaxed text-ink-secondary">
        <Info className="h-3.5 w-3.5 shrink-0 text-cyan mt-0.5" />
        <span>
          Notification permission lets Krikbuzz Live alert you about wickets in{" "}
          <strong className="text-white">{matchLabel}</strong> even when this tab is in the background. Clicking an alert opens the match centre directly.
        </span>
      </div>

      {/* Small honest format preview */}
      <div className="space-y-1.5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          Alert Preview (example format)
        </p>
        <div className="flex items-start gap-3 rounded-xl border border-white/12 bg-[#0a1326]/90 p-3 shadow-inner">
          <img
            src="/icons/icon-192.png"
            alt=""
            aria-hidden="true"
            className="h-9 w-9 shrink-0 rounded-lg border border-white/10"
          />
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold text-white truncate">
              WICKET! Batting Team — Match Name
            </p>
            <p className="text-[11px] text-ink-secondary leading-snug">
              Batter Name (caught) · b Bowler · Score: Runs/Wickets (Overs ov)
            </p>
          </div>
        </div>
      </div>

      {/* Error / Status Guidance */}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-coral/40 bg-coral/12 px-3 py-2 text-xs text-[#ffb097]"
        >
          {error}
        </p>
      )}

      {status === "denied" && (
        <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] text-[#f4d89e] leading-relaxed">
          Notifications are blocked in your browser. Click the site settings icon in the address bar and set <strong>Notifications</strong> to <strong>Allow</strong>, then refresh.
        </p>
      )}

      {status === "unsupported" && (
        <p className="rounded-lg border border-white/12 bg-white/5 px-3 py-2 text-[11px] text-ink-muted leading-relaxed">
          Your current browser does not support Web Push notifications. Try Chrome, Edge, or Android Chrome (or Add to Home Screen on iOS 16.4+).
        </p>
      )}

      {status === "not-configured" && (
        <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] text-[#f4d89e] leading-relaxed">
          Push delivery requires VAPID keys (<code className="font-mono">VAPID_PUBLIC_KEY</code> &amp; <code className="font-mono">VAPID_PRIVATE_KEY</code>) configured on the backend server.
        </p>
      )}

      {/* Action Controls */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {status === "enabled" ? (
          <button
            type="button"
            disabled={busy}
            onClick={disable}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-coral/50 bg-coral/15 px-4 py-2 text-xs font-bold text-[#ffb097] hover:bg-coral hover:text-white disabled:opacity-60 transition-colors"
          >
            <BellOff className="h-3.5 w-3.5" />
            {busy ? "Turning off..." : "Turn Off Wicket Alerts"}
          </button>
        ) : status === "disabled" || status === "checking" ? (
          <button
            type="button"
            disabled={busy || status === "checking"}
            onClick={enable}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-lime px-5 py-2 text-xs font-extrabold text-canvas shadow-[0_6px_18px_rgba(183,243,74,0.28)] hover:bg-lime-dim disabled:opacity-60 transition-colors"
          >
            <BellRing className="h-3.5 w-3.5" />
            {busy ? "Enabling..." : "Enable Wicket Alerts"}
          </button>
        ) : null}
      </div>
    </section>
  );
}
