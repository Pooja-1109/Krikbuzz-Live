import { CheckCircle2, Clock, Flame, Lock, ShieldCheck, Target, Zap } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useLanguage } from "../../context/LanguageContext.jsx";
import {
  fetchMyPredictions,
  fetchOpenPrediction,
  submitPrediction,
} from "../../services/api.js";
import { EmptyView, ErrorView, LoadingView } from "../StateViews.jsx";

function friendlyPredictionError(err, t) {
  if (err?.code === "PREDICTION_LOCKED") return t("predictions.errLocked");
  if (err?.code === "PREDICTION_NOT_OPEN") return t("predictions.errNotOpen");
  if (err?.code === "PREDICTION_DUPLICATE") return t("predictions.errDuplicate");
  if (err?.status === 401) return t("predictions.errAuth");
  return err?.message || t("predictions.errGeneric");
}

export function PredictionsPanel({
  matchId = "demo",
  livePredictionOpen = null,
}) {
  const { user, token } = useAuth();
  const { t } = useLanguage();
  const [openInfo, setOpenInfo] = useState(livePredictionOpen);
  const [selectedBucket, setSelectedBucket] = useState(null);
  const [myPredictions, setMyPredictions] = useState([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [loading, setLoading] = useState(!livePredictionOpen);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const buckets = [
    {
      key: "0-5",
      label: t("predictions.bucket05"),
      hint: "Tight bowling over",
      icon: ShieldCheck,
      accent: "from-[#203B68] to-[#162d52] border-[#35D5E8]/40 hover:border-[#35D5E8]",
      pill: "text-[#35D5E8]",
    },
    {
      key: "6-10",
      label: t("predictions.bucket610"),
      hint: "Balanced scoring over",
      icon: Zap,
      accent: "from-[#1d3b4b] to-[#152d44] border-[#B7F34A]/45 hover:border-[#B7F34A]",
      pill: "text-[#B7F34A]",
    },
    {
      key: "11+",
      label: t("predictions.bucket11"),
      hint: "Big boundary over",
      icon: Flame,
      accent: "from-[#392463] to-[#231d4a] border-[#7655D9]/55 hover:border-[#a288f5]",
      pill: "text-[#FF713D]",
    },
  ];

  const loadData = useCallback(async () => {
    setError("");
    try {
      const openData = await fetchOpenPrediction(matchId);
      setOpenInfo(openData);
      if (token) {
        const mine = await fetchMyPredictions(matchId, token);
        setMyPredictions(mine.predictions || []);
        setTotalPoints(mine.totalPoints ?? 0);
      } else {
        setMyPredictions([]);
        setTotalPoints(0);
      }
    } catch (err) {
      setError(err.message || t("predictions.errGeneric"));
    } finally {
      setLoading(false);
    }
  }, [matchId, token, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Keep prediction window & scored history synchronized with live WS events
  useEffect(() => {
    if (!livePredictionOpen) return;
    setOpenInfo(livePredictionOpen);
    if (livePredictionOpen.open) {
      setSubmitError("");
      setSubmitSuccess("");
    }
    if (token) {
      fetchMyPredictions(matchId, token)
        .then((mine) => {
          setMyPredictions(mine.predictions || []);
          setTotalPoints(mine.totalPoints ?? 0);
        })
        .catch(() => {});
    }
  }, [livePredictionOpen, matchId, token]);

  async function handleSubmit() {
    if (!openInfo || !token || !selectedBucket || submitting) return;
    setSubmitError("");
    setSubmitSuccess("");
    setSubmitting(true);

    try {
      await submitPrediction(
        matchId,
        { innings: openInfo.innings, over: openInfo.over, bucket: selectedBucket },
        token
      );
      setSubmitSuccess(
        t("predictions.saved", {
          bucket: selectedBucket,
          innings: openInfo.innings,
          over: openInfo.over + 1,
        })
      );
      setSelectedBucket(null);
      await loadData();
    } catch (err) {
      setSubmitError(friendlyPredictionError(err, t));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !openInfo) return <LoadingView message={t("predictions.loading")} />;
  if (error && !openInfo) return <ErrorView message={error} onRetry={loadData} />;

  const alreadyPicked = openInfo
    ? myPredictions.find(
        (p) =>
          p.cycle === (openInfo.cycle ?? p.cycle) &&
          p.innings === openInfo.innings &&
          p.over === openInfo.over
      )
    : null;

  return (
    <div className="rounded-2xl bg-[#172747] border border-white/12 p-5 sm:p-6 space-y-5 shadow-lg">
      {/* Header + Scoring Rule */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/12">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-[#B7F34A]" />
            <h2 className="text-lg sm:text-xl font-bold text-white">
              {t("predictions.title")}
            </h2>
          </div>
          <p className="text-sm text-[#DCE6F5]">
            How many total runs will be scored in the upcoming over?
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <span className="rounded-full bg-[#B7F34A]/18 border border-[#B7F34A]/45 px-2.5 py-1 font-bold text-[#B7F34A]">
            10 pts Exact
          </span>
          <span className="rounded-full bg-[#35D5E8]/15 border border-[#35D5E8]/40 px-2.5 py-1 font-bold text-[#35D5E8]">
            3 pts Adjacent
          </span>
          <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-1 text-[#C3CEE0]">
            0 pts Miss
          </span>
        </div>
      </div>

      {/* Over Status Banner */}
      {openInfo && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#101B35]/80 border border-white/12 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Clock className="h-4 w-4 text-[#35D5E8]" />
            <span>
              {t("match.inningsLabel", { n: openInfo.innings })} · Over {openInfo.over + 1}
            </span>
            <span className="hidden sm:inline text-xs font-normal text-[#C3CEE0]">
              · Locks as soon as ball 1 is bowled
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-bold ${
              openInfo.open
                ? "bg-[#B7F34A]/20 text-[#B7F34A] border border-[#B7F34A]/45"
                : "bg-[#FF713D]/20 text-[#FF713D] border border-[#FF713D]/45"
            }`}
          >
            {openInfo.open ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            {openInfo.open
              ? t("predictions.windowOpen")
              : t("predictions.locked", {
                  reason: openInfo.reason || "PREDICTION_LOCKED",
                })}
          </span>
        </div>
      )}

      {/* Interactive Option Cards + Explicit Submit Button */}
      {!user ? (
        <div className="rounded-xl border border-[#35D5E8]/30 bg-[#101B35]/65 p-4 text-sm text-[#DCE6F5]">
          <Link to="/login" className="font-bold text-[#B7F34A] hover:underline">
            {t("predictions.loginPrompt")}
          </Link>{" "}
          {t("predictions.loginPromptSuffix")}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {buckets.map((b) => {
              const Icon = b.icon;
              const isPicked = alreadyPicked?.bucket === b.key;
              const isSelected = selectedBucket === b.key;
              return (
                <button
                  key={b.key}
                  type="button"
                  aria-label={b.label}
                  aria-pressed={isSelected}
                  disabled={!openInfo?.open || submitting}
                  onClick={() => {
                    setSelectedBucket(b.key);
                    setSubmitError("");
                    setSubmitSuccess("");
                  }}
                  className={`group relative flex flex-col items-start gap-2 rounded-2xl border bg-gradient-to-br p-4 text-left transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0 ${
                    b.accent
                  } ${
                    isSelected || isPicked
                      ? "ring-2 ring-[#B7F34A] shadow-[0_0_22px_rgba(183,243,74,0.32)]"
                      : ""
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Icon className={`h-5 w-5 ${b.pill}`} />
                    {isPicked ? (
                      <span className="rounded-full bg-[#B7F34A] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35]">
                        SUBMITTED
                      </span>
                    ) : isSelected ? (
                      <span className="rounded-full bg-[#35D5E8] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35]">
                        SELECTED
                      </span>
                    ) : null}
                  </div>
                  <span className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white">
                    {b.label}
                  </span>
                  <span className="text-xs text-[#C3CEE0]">{b.hint}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#C3CEE0]">
              {!openInfo?.open
                ? "This over is in progress. Get ready to pick as soon as the next over opens!"
                : selectedBucket
                  ? `Selected: ${selectedBucket} runs for Over ${(openInfo?.over ?? 0) + 1}.`
                  : "Choose a run range above, then submit your prediction."}
            </p>
            <button
              type="button"
              disabled={!openInfo?.open || !selectedBucket || submitting}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-full bg-[#B7F34A] px-6 py-2.5 text-sm font-extrabold text-[#101B35] shadow-[0_8px_22px_rgba(183,243,74,0.32)] hover:bg-[#a6e635] disabled:cursor-not-allowed disabled:opacity-45 transition-all"
            >
              {submitting ? "Submitting..." : "Submit Prediction"}
            </button>
          </div>

          {submitSuccess && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[#B7F34A]/45 bg-[#B7F34A]/15 px-4 py-3 text-sm font-semibold text-[#B7F34A]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{submitSuccess}</span>
            </div>
          )}
          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FF713D]/45 bg-[#FF713D]/15 px-4 py-3 text-sm font-semibold text-[#ffb399]"
            >
              {submitError}
            </div>
          )}
        </div>
      )}

      {/* Prediction History */}
      {user && (
        <div className="pt-4 border-t border-white/12 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <h3 className="font-bold text-white">{t("predictions.yourPredictions")}</h3>
            <span className="rounded-full bg-[#B7F34A]/15 border border-[#B7F34A]/40 px-3 py-0.5 font-mono text-xs font-bold text-[#B7F34A]">
              {t("predictions.totalPts", { n: totalPoints })}
            </span>
          </div>

          {myPredictions.length === 0 ? (
            <EmptyView
              title={t("predictions.noneTitle")}
              message={t("predictions.noneMessage")}
            />
          ) : (
            <ul className="space-y-2 text-sm tabular-nums max-h-60 overflow-y-auto pr-1">
              {myPredictions.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#101B35]/65 px-4 py-2.5 gap-2"
                >
                  <span className="text-[#C3CEE0]">
                    Inn {p.innings} · Ov {p.over + 1} ·{" "}
                    <strong className="text-white">{p.bucket} runs</strong>
                  </span>
                  <span
                    className={`rounded-full px-3 py-0.5 font-mono text-xs font-bold ${
                      p.scoredAt
                        ? p.points === 10
                          ? "bg-[#B7F34A] text-[#101B35]"
                          : p.points === 3
                            ? "bg-[#35D5E8]/20 text-[#35D5E8]"
                            : "bg-white/10 text-[#C3CEE0]"
                        : "bg-[#F2B544]/20 text-[#F2B544]"
                    }`}
                  >
                    {p.scoredAt
                      ? `Completed · ${t("predictions.pts", { n: p.points })}`
                      : t("predictions.pending")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
