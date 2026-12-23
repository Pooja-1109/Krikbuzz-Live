import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  fetchMyPredictions,
  fetchOpenPrediction,
  submitPrediction,
} from "../../services/api.js";
import { EmptyView, ErrorView, LoadingView } from "../StateViews.jsx";

const BUCKETS = [
  { key: "0-5", label: "0–5 runs" },
  { key: "6-10", label: "6–10 runs" },
  { key: "11+", label: "11+ runs" },
];

function friendlyPredictionError(err) {
  if (err?.code === "PREDICTION_LOCKED") {
    return "This over is already locked because the first ball has been bowled.";
  }
  if (err?.code === "PREDICTION_NOT_OPEN") {
    return "This over is not open for predictions yet.";
  }
  if (err?.code === "PREDICTION_DUPLICATE") {
    return "You already submitted a prediction for this over.";
  }
  if (err?.status === 401) {
    return "Please log in to submit a prediction.";
  }
  return err?.message || "Could not submit prediction.";
}

export function PredictionsPanel({
  matchId = "demo",
  livePredictionOpen = null,
}) {
  const { user, token } = useAuth();
  const [openInfo, setOpenInfo] = useState(livePredictionOpen);
  const [myPredictions, setMyPredictions] = useState([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [loading, setLoading] = useState(!livePredictionOpen);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
      setError(err.message || "Could not load predictions.");
    } finally {
      setLoading(false);
    }
  }, [matchId, token]);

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
        `Saved "${bucket}" for Innings ${openInfo.innings}, Over ${openInfo.over + 1}.`
      );
      await loadData();
    } catch (err) {
      setSubmitError(friendlyPredictionError(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !openInfo) return <LoadingView message="Loading predictions..." />;
  if (error && !openInfo) return <ErrorView message={error} onRetry={loadData} />;

  return (
    <div className="rounded-xl bg-white border border-rule p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-rule">
        <h2 className="text-base font-bold text-green-deep">Over Predictions</h2>
        <span className="font-mono text-[11px] text-ink-muted">
          10 pts exact · 3 pts adjacent
        </span>
      </div>

      {openInfo && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-cream px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-ink">
            Innings {openInfo.innings} · Over {openInfo.over + 1}
          </span>
          <span
            className={`font-mono font-semibold ${
              openInfo.open ? "text-green" : "text-coral"
            }`}
          >
            {openInfo.open
              ? "Window open"
              : `Locked (${openInfo.reason || "PREDICTION_LOCKED"})`}
          </span>
        </div>
      )}

      {!user ? (
        <p className="text-sm text-ink-secondary">
          <Link to="/login" className="font-semibold text-green hover:underline">
            Log in
          </Link>{" "}
          to predict runs for the next over and compete on the leaderboard.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {BUCKETS.map((b) => (
              <button
                key={b.key}
                type="button"
                disabled={!openInfo?.open || submitting}
                onClick={() => handlePredict(b.key)}
                className="rounded-md border border-rule bg-cream/60 px-3 py-3 text-sm font-bold text-green-deep transition-colors hover:border-green hover:bg-green hover:text-lime disabled:cursor-not-allowed disabled:opacity-50"
              >
                {b.label}
              </button>
            ))}
          </div>

          {openInfo && !openInfo.open && (
            <p className="text-xs text-ink-muted">
              Predictions are locked for Innings {openInfo.innings}, Over{" "}
              {openInfo.over + 1}. The next window opens when this over finishes.
            </p>
          )}

          {submitSuccess && (
            <p className="text-xs font-medium text-green" role="status">
              {submitSuccess}
            </p>
          )}
          {submitError && (
            <p className="text-xs font-medium text-[#b83f12]" role="alert">
              {submitError}
            </p>
          )}
        </div>
      )}

      {user && (
        <div className="pt-4 border-t border-rule space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <h3 className="font-bold text-ink">Your predictions</h3>
            <span className="font-mono font-bold text-green">
              Total: {totalPoints} pts
            </span>
          </div>

          {myPredictions.length === 0 ? (
            <EmptyView
              title="No predictions yet"
              message="Pick a run bucket before the next over begins."
            />
          ) : (
            <ul className="divide-y divide-rule text-xs tabular-nums">
              {myPredictions.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between py-2 gap-2"
                >
                  <span className="text-ink-secondary">
                    Inn {p.innings} · Ov {p.over + 1} ·{" "}
                    <strong className="text-ink">{p.bucket}</strong>
                  </span>
                  <span className="font-mono font-semibold text-green">
                    {p.scoredAt ? `${p.points} pts` : "Pending"}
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
