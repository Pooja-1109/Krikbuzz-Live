import { Bell, BellOff, BellRing, CheckCircle2, Info, ShieldAlert, Smartphone } from "lucide-react";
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
  if (status === "ios-install-required") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-cyan/15 border border-cyan/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan uppercase">
        <Smartphone className="h-3 w-3" />
        Add to Home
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
        Unavailable
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/8 border border-white/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary uppercase">
      {status === "checking" ? "Checking..." : "Disabled"}
    </span>
  );
}

export function WicketAlertsPanel({
  matchId = "all",
  matchLabel = "live matches",
  variant = "card",
}) {
  const { status, busy, error, notice, enable, disable } = useWicketAlerts({ matchId });

  if (variant === "scoreboard") {
    const label =
      status === "enabled"
        ? "Alerts Enabled"
        : status === "denied"
          ? "Permission Denied"
          : status === "ios-install-required"
            ? "Add to Home"
            : status === "unsupported"
              ? "Unsupported"
              : status === "not-configured"
                ? "Unavailable"
                : busy
                  ? "Enabling..."
                  : status === "checking"
                    ? "Checking..."
                    : "Enable Alerts";

    const pillCls =
      status === "enabled"
        ? "border-[#B7F34A]/60 bg-[#B7F34A]/18 text-[#B7F34A] hover:bg-[#B7F34A]/28"
        : status === "denied"
          ? "border-coral/50 bg-coral/15 text-[#ffb097]"
          : status === "ios-install-required"
            ? "border-cyan/45 bg-cyan/12 text-cyan"
            : status === "unsupported" || status === "not-configured"
              ? "border-white/15 bg-white/8 text-[#C3CEE0]"
              : "border-[#35D5E8]/50 bg-[#101B35]/80 text-white hover:border-[#B7F34A] hover:text-[#B7F34A]";

    const canToggle = status === "enabled" || status === "disabled";

    return (
      <div
        id="wicket-alerts"
        className="flex flex-col items-start sm:items-end gap-1 max-w-full"
        aria-label="Wicket Push Alerts"
      >
        {canToggle ? (
          <button
            type="button"
            disabled={busy}
            onClick={status === "enabled" ? disable : enable}
            aria-label={status === "enabled" ? "Turn off wicket alerts" : "Enable wicket alerts"}
            aria-pressed={status === "enabled"}
            title={
              status === "enabled"
                ? "Click to turn off wicket alerts"
                : "Get notified when a wicket falls"
            }
            className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 font-mono text-[11px] font-bold transition-all disabled:opacity-60 ${pillCls}`}
          >
            {status === "enabled" ? (
              <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{label}</span>
          </button>
        ) : (
          <span
            role="status"
            title={
              status === "denied"
                ? "Allow notifications in your browser site settings, then refresh."
                : status === "ios-install-required"
                  ? "Add Krikbuzz Live to your Home Screen first to enable wicket notifications."
                  : status === "unsupported"
                    ? "This browser does not support Web Push notifications."
                    : "Wicket push alerts are temporarily unavailable."
            }
            className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${pillCls}`}
          >
            {status === "denied" || status === "unsupported" ? (
              <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : status === "ios-install-required" ? (
              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{label}</span>
          </span>
        )}

        {(error || notice || status === "ios-install-required") && (
          <p
            role={error ? "alert" : "status"}
            className={`max-w-[260px] text-[10px] leading-snug sm:text-right ${
              error
                ? "text-[#ffb097]"
                : status === "ios-install-required"
                  ? "text-[#cfeef5]"
                  : "text-[#dcf99d]"
            }`}
          >
            {error ||
              notice ||
              "Add Krikbuzz Live to your Home Screen first to enable wicket notifications."}
          </p>
        )}
      </div>
    );
  }

  return (
    <section
      id="wicket-alerts"
      aria-label="Wicket Push Alerts"
      className="relative scroll-mt-24 overflow-hidden rounded-2xl border border-coral/30 bg-gradient-to-br from-[#1b223d] via-[#15203b] to-[#101B35] p-4 sm:p-5 space-y-4 shadow-[0_12px_32px_rgba(3,9,20,0.45)]"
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
              Get browser push alerts only when an actual wicket falls — never for ordinary balls.
            </p>
          </div>
        </div>
        <StatusBadge status={status} />
      </div>

      {/* Why permission is needed */}
      <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#0c162c]/70 px-3 py-2.5 text-[11px] leading-relaxed text-ink-secondary">
        <Info className="h-3.5 w-3.5 shrink-0 text-cyan mt-0.5" />
        <span>
          Allow notifications to receive wicket updates for{" "}
          <strong className="text-white">{matchLabel}</strong> even when this tab is in the background. Clicking an alert opens the match centre directly.
        </span>
      </div>

      {/* Format preview */}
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

      {/* Success notice */}
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-lime/35 bg-lime/12 px-3 py-2 text-xs text-[#dcf99d]"
        >
          {notice}
        </p>
      )}

      {/* Error notice */}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-coral/40 bg-coral/12 px-3 py-2 text-xs text-[#ffb097]"
        >
          {error}
        </p>
      )}

      {status === "ios-install-required" && (
        <p className="rounded-lg border border-cyan/35 bg-cyan/10 px-3 py-2 text-xs text-[#cfeef5] leading-relaxed">
          Add Krikbuzz Live to your Home Screen first to enable wicket notifications. Open in <strong>Safari</strong>, tap <strong>Share → Add to Home Screen → Add</strong>, then launch the installed app (iOS 16.4+).
        </p>
      )}

      {status === "denied" && (
        <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] text-[#f4d89e] leading-relaxed">
          Notifications are blocked in your browser. Click the site settings icon in the address bar, set <strong>Notifications</strong> to <strong>Allow</strong>, then refresh this page.
        </p>
      )}

      {status === "unsupported" && (
        <p className="rounded-lg border border-white/12 bg-white/5 px-3 py-2 text-[11px] text-ink-muted leading-relaxed">
          This browser does not support Web Push notifications. Use Chrome or Edge on desktop/Android, or Safari on iOS 16.4+ after adding the app to your Home Screen. Live scores and other features continue to work normally.
        </p>
      )}

      {status === "not-configured" && (
        <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] text-[#f4d89e] leading-relaxed">
          Wicket push alerts are temporarily unavailable on this server. Live scores, commentary, predictions, and chat continue to work normally.
        </p>
      )}

      {/* Action Controls */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {status === "enabled" ? (
          <button
            type="button"
            disabled={busy}
            onClick={disable}
            className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-coral/50 bg-coral/15 px-5 py-2.5 text-xs font-bold text-[#ffb097] hover:bg-coral hover:text-white disabled:opacity-60 transition-colors"
          >
            <BellOff className="h-3.5 w-3.5" />
            {busy ? "Turning off..." : "Turn Off Wicket Alerts"}
          </button>
        ) : status === "disabled" || status === "checking" ? (
          <button
            type="button"
            disabled={busy || status === "checking"}
            onClick={enable}
            className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-lime px-5 py-2.5 text-xs font-extrabold text-canvas shadow-[0_6px_18px_rgba(183,243,74,0.28)] hover:bg-lime-dim disabled:opacity-60 transition-colors"
          >
            <BellRing className="h-3.5 w-3.5" />
            {busy ? "Enabling..." : "Enable Wicket Alerts"}
          </button>
        ) : null}
      </div>
    </section>
  );
}
