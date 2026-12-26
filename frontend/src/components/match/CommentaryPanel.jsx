import { useState } from "react";
import { useLanguage } from "../../context/LanguageContext.jsx";
import { EmptyView } from "../StateViews.jsx";

function formatBadge(ball) {
  if (ball.wicket) return "W";
  if (ball.extras?.type === "wide") return "Wd";
  if (ball.extras?.type === "noball") return "Nb";
  if (ball.extras?.type === "bye") return `B${ball.extras.runs}`;
  if (ball.extras?.type === "legbye") return `Lb${ball.extras.runs}`;
  return String(ball.runs ?? 0);
}

function getBadgeStyle(ball) {
  if (ball.wicket) {
    return "bg-[#FF713D] text-white font-extrabold shadow-[0_0_14px_rgba(255,113,61,0.45)]";
  }
  if (ball.runs === 6) {
    return "bg-[#B7F34A] text-[#101B35] font-extrabold shadow-[0_0_14px_rgba(183,243,74,0.45)]";
  }
  if (ball.runs === 4) {
    return "bg-[#35D5E8] text-[#101B35] font-extrabold shadow-[0_0_14px_rgba(53,213,232,0.4)]";
  }
  if (ball.extras?.type) {
    return "bg-[#F2B544] text-[#101B35] font-extrabold";
  }
  return "bg-[#203B68] text-[#C3CEE0] font-bold border border-white/15";
}

function getEventPill(ball) {
  if (ball.wicket) return { text: "WICKET", cls: "bg-[#FF713D]/20 text-[#FF713D] border-[#FF713D]/45" };
  if (ball.runs === 6) return { text: "SIX", cls: "bg-[#B7F34A]/20 text-[#B7F34A] border-[#B7F34A]/45" };
  if (ball.runs === 4) return { text: "FOUR", cls: "bg-[#35D5E8]/20 text-[#35D5E8] border-[#35D5E8]/45" };
  if (ball.extras?.type) return { text: "EXTRA", cls: "bg-[#F2B544]/20 text-[#F2B544] border-[#F2B544]/45" };
  if ((ball.runs ?? 0) === 0) return { text: "DOT BALL", cls: "bg-white/10 text-[#C3CEE0] border-white/15" };
  return null;
}

function getCardAccent(ball, isLatest) {
  if (isLatest) {
    return "border-[#B7F34A]/65 bg-gradient-to-r from-[#1c3358] via-[#1b2c52] to-[#172747] shadow-[0_8px_26px_rgba(16,27,53,0.45)] animate-fade-in";
  }
  if (ball.wicket) return "border-[#FF713D]/45 bg-[#2a1d32]/85";
  if (ball.runs === 6) return "border-[#B7F34A]/35 bg-[#1b2f42]/90";
  if (ball.runs === 4) return "border-[#35D5E8]/35 bg-[#152d4e]/90";
  if (ball.extras?.type) return "border-[#F2B544]/30 bg-[#242840]/90";
  return "border-white/10 bg-[#172747]/85";
}

function formatHeadline(ball) {
  if (ball.wicket) {
    return `${ball.bowler} to ${ball.batter} — OUT (${ball.wicket.kind}, ${ball.wicket.playerOut})`;
  }
  if (ball.extras?.type) {
    const extraLabel =
      ball.extras.type === "noball" ? "no-ball" : ball.extras.type;
    return `${ball.bowler} to ${ball.batter} — ${extraLabel}${
      ball.runs ? ` + ${ball.runs} off bat` : ""
    }`;
  }
  if (ball.runs === 6) return `${ball.bowler} to ${ball.batter} — SIX`;
  if (ball.runs === 4) return `${ball.bowler} to ${ball.batter} — FOUR`;
  if (ball.runs === 0) return `${ball.bowler} to ${ball.batter} — dot ball`;
  return `${ball.bowler} to ${ball.batter} — ${ball.runs} run${
    ball.runs === 1 ? "" : "s"
  }`;
}

export function CommentaryPanel({ balls = [] }) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState("all");

  const filters = [
    { key: "all", label: t("commentary.all") },
    { key: "boundaries", label: t("commentary.boundaries") },
    { key: "wickets", label: t("commentary.wickets") },
  ];

  const ordered = [...balls].reverse();
  const items = ordered.filter((ball) => {
    if (filter === "boundaries") return ball.runs === 4 || ball.runs === 6;
    if (filter === "wickets") return Boolean(ball.wicket);
    return true;
  });

  const activeFilterLabel =
    filters.find((f) => f.key === filter)?.label.toLowerCase() || filter;

  return (
    <div className="rounded-2xl bg-[#172747] border border-white/12 p-4 sm:p-5 space-y-4 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/12">
        <div>
          <h2 className="text-lg font-bold text-white">
            {t("commentary.title")}
          </h2>
          <p className="text-xs text-[#C3CEE0]">
            Readable ball-by-ball timeline with instant delivery highlights
          </p>
        </div>

        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label={t("commentary.filterAria")}
        >
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                filter === f.key
                  ? "bg-[#B7F34A] text-[#101B35]"
                  : "bg-[#101B35]/60 border border-white/12 text-[#C3CEE0] hover:text-white hover:border-[#35D5E8]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {balls.length === 0 ? (
        <EmptyView
          title={t("commentary.waitingTitle")}
          message={t("commentary.waitingMessage")}
        />
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#C3CEE0]">
          {t("commentary.noneFilter", { filter: activeFilterLabel })}
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((ball, idx) => {
            const isLatest = idx === 0 && filter === "all";
            const eventPill = getEventPill(ball);
            return (
              <li
                key={ball.seq}
                className={`flex gap-4 rounded-2xl border p-4 sm:p-4.5 transition-all ${getCardAccent(
                  ball,
                  isLatest
                )}`}
              >
                <div className="flex flex-col items-center gap-2 w-12 shrink-0">
                  <span className="font-mono text-xs sm:text-sm font-bold text-[#C3CEE0] tabular-nums">
                    {ball.display}
                  </span>
                  <span
                    className={`inline-flex h-10 min-w-10 px-1.5 items-center justify-center rounded-xl font-mono text-sm ${getBadgeStyle(
                      ball
                    )}`}
                  >
                    {formatBadge(ball)}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isLatest && (
                      <span className="rounded-full bg-[#B7F34A] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35] uppercase">
                        Latest
                      </span>
                    )}
                    {eventPill && (
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${eventPill.cls}`}
                      >
                        {eventPill.text}
                      </span>
                    )}
                    <p className="text-sm sm:text-base font-bold text-white leading-snug">
                      {formatHeadline(ball)}
                    </p>
                  </div>

                  {ball.commentary ? (
                    <p className="text-sm sm:text-[15px] text-[#DCE6F5] leading-relaxed">
                      {ball.commentary}
                    </p>
                  ) : (
                    <p className="text-xs italic text-[#C3CEE0]/75">
                      {t("commentary.generating")}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
