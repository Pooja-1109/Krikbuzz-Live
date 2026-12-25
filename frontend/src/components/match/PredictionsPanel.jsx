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
  if (err?.code === "PREDICTION_LOCKED") {
    return t("predictions.errLocked");
  }
  if (err?.code === "PREDICTION_NOT_OPEN") {
    return t("predictions.errNotOpen");
  }
  if (err?.code === "PREDICTION_DUPLICATE") {
    return t("predictions.errDuplicate");
  }
  if (err?.status === 401) {
    return t("predictions.errAuth");
  }
  return err?.message || t("predictions.errGeneric");
}

export function PredictionsPanel({
  matchId = "demo",
  livePredictionOpen = null,
}) {
  const { user, token } = useAuth();
  const { t } = useLanguage();
  const [openInfo, setOpenInfo] = useState(livePredictionOpen);
  const [myPredictions, setMyPredictions] = useState([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [loading, setLoading] = useState(!livePredictionOpen);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const buckets = [
    { key: "0-5", label: t("predictions.bucket05") },
    { key: "6-10", label: t("predictions.bucket610") },
    { key: "11+", label: t("predictions.bucket11") },
  ];

  useEffect(() => {
    if (livePredictionOpen) {
      setOpenInfo(livePredictionOpen);
    }
  }, [livePredictionOpen]);

  const loadData = useCallback(async () => {
    setLoading(true);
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

  async function handlePredict(bucket) {
    if (!openInfo || !token || submitting) return;
    setSubmitError("");
    setSubmitSuccess("");
    setSubmitting(true);

    try {
      await submitPrediction(
        matchId,
        { innings: openInfo.innings, over: openInfo.over, bucket },
        token
      );
      setSubmitSuccess(
        t("predictions.saved", {
          bucket,
          innings: openInfo.innings,
          over: openInfo.over + 1,
        })
      );
      await loadData();
    } catch (err) {
      setSubmitError(friendlyPredictionError(err, t));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !openInfo) return <LoadingView message={t("predictions.loading")} />;
  if (error && !openInfo) return <ErrorView message={error} onRetry={loadData} />;

  return (
    <div className="rounded-xl bg-surface border border-line p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-line">
        <h2 className="text-base font-bold text-white">{t("predictions.title")}</h2>
        <span className="font-mono text-[11px] text-cyan">
          {t("predictions.scoringRule")}
        </span>
      </div>

      {openInfo && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas border border-line px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-white">
            {t("match.inningsLabel", { n: openInfo.innings })} · Over {openInfo.over + 1}
          </span>
          <span
            className={`font-mono font-semibold ${
              openInfo.open ? "text-lime" : "text-coral"
            }`}
          >
            {openInfo.open
              ? t("predictions.windowOpen")
              : t("predictions.locked", {
                  reason: openInfo.reason || "PREDICTION_LOCKED",
                })}
          </span>
        </div>
      )}

      {!user ? (
        <p className="text-sm text-ink-secondary">
          <Link to="/login" className="font-semibold text-lime hover:underline">
            {t("predictions.loginPrompt")}
          </Link>{" "}
          {t("predictions.loginPromptSuffix")}
        </p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {buckets.map((b) => (
              <button
                key={b.key}
                type="button"
                disabled={!openInfo?.open || submitting}
                onClick={() => handlePredict(b.key)}
                className="rounded-lg border border-line bg-surface-elevated px-3 py-3 text-sm font-bold text-white transition-colors hover:border-lime hover:bg-lime hover:text-canvas disabled:cursor-not-allowed disabled:opacity-45"
              >
                {b.label}
              </button>
            ))}
          </div>

          {openInfo && !openInfo.open && (
            <p className="text-xs text-ink-muted">
              {t("predictions.lockedHelp", {
                innings: openInfo.innings,
                over: openInfo.over + 1,
              })}
            </p>
          )}

          {submitSuccess && (
            <p className="text-xs font-medium text-lime" role="status">
              {submitSuccess}
            </p>
          )}
          {submitError && (
            <p className="text-xs font-medium text-[#ff9f87]" role="alert">
              {submitError}
            </p>
          )}
        </div>
      )}

      {user && (
        <div className="pt-4 border-t border-line space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <h3 className="font-bold text-white">{t("predictions.yourPredictions")}</h3>
            <span className="font-mono font-bold text-lime">
              {t("predictions.totalPts", { n: totalPoints })}
            </span>
          </div>

          {myPredictions.length === 0 ? (
            <EmptyView
              title={t("predictions.noneTitle")}
              message={t("predictions.noneMessage")}
            />
          ) : (
            <ul className="divide-y divide-line text-xs tabular-nums">
              {myPredictions.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between py-2.5 gap-2"
                >
                  <span className="text-ink-secondary">
                    Inn {p.innings} · Ov {p.over + 1} ·{" "}
                    <strong className="text-white">{p.bucket}</strong>
                  </span>
                  <span className="font-mono font-semibold text-lime">
                    {p.scoredAt ? t("predictions.pts", { n: p.points }) : t("predictions.pending")}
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
