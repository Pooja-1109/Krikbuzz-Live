import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext.jsx";
import {
  fetchRealCricketAnalysis,
  fetchRealCricketPrediction,
  fetchRealCricketSquad,
} from "../services/api.js";
import { SafeImage } from "./SafeImage.jsx";
import {
  findVerifiedTeamLogo,
  formatLocalStart,
  parseTournament,
  pickStadiumBackdrop,
  teamShortCode,
} from "./UpcomingMatchCard.jsx";

function ModalTeam({ name, teamInfo, highlighted, accent = "lime" }) {
  const logo = findVerifiedTeamLogo(name, teamInfo);
  const code = teamShortCode(name, teamInfo);
  const ring =
    accent === "lime"
      ? "ring-lime/65 shadow-[0_0_24px_rgba(182,240,66,0.22)]"
      : "ring-cyan/65 shadow-[0_0_24px_rgba(56,189,248,0.22)]";

  return (
    <div
      className={`flex flex-col items-center gap-2.5 rounded-2xl border p-3.5 transition-colors ${
        highlighted
          ? "border-lime bg-lime/10"
          : "border-white/12 bg-[#071121]/65"
      }`}
    >
      {logo ? (
        <span className={`h-20 w-20 inline-flex items-center justify-center rounded-2xl bg-white ring-2 ${ring} p-2`}>
          <SafeImage
            src={logo}
            alt={`${name} logo`}
            className="h-full w-full object-contain"
          />
        </span>
      ) : (
        <span
          className={`h-20 w-20 inline-flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#163052] to-[#0d1c30] ring-2 ${ring} font-broadcast text-2xl font-extrabold text-white`}
        >
          {code}
        </span>
      )}
      <span className="text-sm font-extrabold text-white text-center leading-snug">
        {name}
      </span>
    </div>
  );
}

export function MatchPreviewModal({ match, focusTeam = null, onClose }) {
  const { t, lang, locale } = useLanguage();
  const [squad, setSquad] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [squadLoading, setSquadLoading] = useState(true);
  const [predLoading, setPredLoading] = useState(true);
  const [analysisLoading, setAnalysisLoading] = useState(true);

  useEffect(() => {
    if (!match) return;
    function onKey(e) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [match, onClose]);

  useEffect(() => {
    if (!match?.id) return;
    const controller = new AbortController();
    setSquad(null);
    setSquadLoading(true);
    fetchRealCricketSquad(match.id, controller.signal)
      .then((res) => { if (!controller.signal.aborted) setSquad(res); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setSquadLoading(false); });
    return () => controller.abort();
  }, [match?.id]);

  // Refetch Gemini preview & prediction text immediately when language changes
  useEffect(() => {
    if (!match?.id) return;
    const controller = new AbortController();
    setPrediction(null);
    setAnalysis(null);
    setPredLoading(true);
    setAnalysisLoading(true);

    fetchRealCricketPrediction(match.id, controller.signal, lang)
      .then((res) => { if (!controller.signal.aborted) setPrediction(res); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setPredLoading(false); });

    fetchRealCricketAnalysis(match.id, controller.signal, lang)
      .then((res) => { if (!controller.signal.aborted) setAnalysis(res); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setAnalysisLoading(false); });

    return () => controller.abort();
  }, [match?.id, lang]);

  if (!match) return null;

  const backdrop = pickStadiumBackdrop(match.id);
  const teams = match.teams?.length >= 2 ? match.teams : [match.teams?.[0] || "", ""];
  const tournament = parseTournament(match.name);
  const localTime = formatLocalStart(
    match.dateTimeGMT,
    match.date,
    locale,
    t("upcoming.scheduleTbc")
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-preview-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative overflow-hidden border-b border-line p-5 sm:p-6">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <SafeImage src={backdrop.src} alt="" className="h-full w-full opacity-35" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#071225]/75 via-[#09182d]/85 to-surface" />
          </div>

          <div className="relative space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                  <span className="rounded-sm bg-lime px-2 py-0.5 font-bold text-canvas uppercase">
                    {match.matchType?.toUpperCase() || "MATCH"}
                  </span>
                  <span className="rounded-sm bg-cyan-soft border border-cyan/30 px-2 py-0.5 font-semibold text-cyan uppercase">
                    {t(`status.${match.classification}`)}
                  </span>
                </div>
                <h2
                  id="match-preview-title"
                  className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase leading-tight"
                >
                  {tournament || match.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t("upcoming.closeModalAria")}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-canvas/70 text-ink-secondary hover:border-lime hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <ModalTeam
                name={teams[0]}
                teamInfo={match.teamInfo}
                highlighted={focusTeam === teams[0]}
                accent="lime"
              />
              <span className="inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#0b192e]/95 to-[#152d4f]/95 border border-white/20 px-3 py-1.5 shadow-lg">
                <span className="font-broadcast text-3xl sm:text-4xl font-extrabold italic bg-gradient-to-br from-lime via-white to-cyan bg-clip-text text-transparent leading-none pr-0.5">
                  VS
                </span>
              </span>
              <ModalTeam
                name={teams[1]}
                teamInfo={match.teamInfo}
                highlighted={focusTeam === teams[1]}
                accent="cyan"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <CalendarDays className="h-3.5 w-3.5 text-cyan" />
                {localTime} {t("upcoming.localSuffix")}
              </span>
              {match.venue && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-amber" />
                  {match.venue}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="rounded-xl border border-line bg-canvas/60 p-4 space-y-1.5">
            <p className="font-mono text-[10px] uppercase text-cyan font-semibold">
              {t("upcoming.statisticalPrediction")}
            </p>
            {predLoading && !prediction ? (
              <p className="text-xs text-ink-muted">{t("upcoming.checkingHistory")}</p>
            ) : (
              <p className="text-xs sm:text-sm text-ink-secondary">
                {prediction?.message || t("upcoming.predictionUnavailable")}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-line bg-canvas/60 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase text-lime font-semibold">
                {t("upcoming.matchPreview")}
              </p>
              {analysis && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase font-bold ${
                    analysis.aiSource === "gemini"
                      ? "bg-lime text-canvas"
                      : "bg-surface-elevated text-ink-muted"
                  }`}
                >
                  {analysis.aiSource === "gemini" && <Sparkles className="h-3 w-3" />}
                  {analysis.aiSource === "gemini"
                    ? t("upcoming.geminiPreview")
                    : t("upcoming.factualSummary")}
                </span>
              )}
            </div>
            {analysisLoading && !analysis ? (
              <p className="text-xs text-ink-muted">{t("upcoming.loadingPreview")}</p>
            ) : (
              <p className="text-xs sm:text-sm text-white leading-relaxed">
                {analysis?.analysis?.summary ||
                  `${match.name}. ${match.venue || ""}`}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-line bg-canvas/60 p-4 space-y-3">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase text-amber font-semibold">
              <Users className="h-3.5 w-3.5" />
              {t("upcoming.confirmedSquad")}
            </div>
            {squadLoading && !squad ? (
              <p className="text-xs text-ink-muted">{t("upcoming.checkingSquad")}</p>
            ) : squad?.announced && squad.squads?.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {squad.squads.map((sq) => (
                  <div key={sq.teamName} className="space-y-2">
                    <p className="text-xs font-bold text-white">{sq.teamName}</p>
                    <ul className="space-y-1 text-xs text-ink-secondary">
                      {sq.players.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-center gap-2 rounded-md bg-surface px-2.5 py-1.5"
                        >
                          {p.img && (
                            <SafeImage
                              src={p.img}
                              alt={p.name}
                              className="h-7 w-7 rounded-full object-cover shrink-0"
                            />
                          )}
                          <span className="truncate">{p.name}</span>
                          {p.role && (
                            <span className="ml-auto text-[10px] font-mono text-ink-muted shrink-0">
                              {p.role}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                {t("upcoming.squadNotAnnounced")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-line bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink-secondary hover:text-white transition-colors"
            >
              {t("upcoming.closeModal")}
            </button>
            <Link
              to={`/live/${encodeURIComponent(match.id)}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-lime px-4 py-2 text-xs font-bold text-canvas hover:bg-lime-dim transition-colors"
            >
              {t("upcoming.openMatchCentre")}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
