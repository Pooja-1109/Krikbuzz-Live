import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../../context/AuthContext.jsx";
import { MatchCentrePage } from "../../pages/MatchCentrePage.jsx";
import { EmptyView, ErrorView, LoadingView } from "../StateViews.jsx";
import { AskMatchPanel } from "./AskMatchPanel.jsx";
import { FanChatPanel } from "./FanChatPanel.jsx";
import { PredictionsPanel } from "./PredictionsPanel.jsx";

const apiMocks = vi.hoisted(() => ({
  fetchMatches: vi.fn(),
  fetchMatchSummaries: vi.fn(),
  fetchMatchDetail: vi.fn(),
  fetchMatchBalls: vi.fn(),
  fetchChatHistory: vi.fn(),
  postChatMessage: vi.fn(),
  fetchLeaderboard: vi.fn(),
  fetchOpenPrediction: vi.fn(),
  fetchMyPredictions: vi.fn(),
  submitPrediction: vi.fn(),
  askMatchQuestion: vi.fn(),
}));

const socketState = vi.hoisted(() => ({
  onEvent: null,
  onStatusChange: null,
}));

vi.mock("../../services/api.js", () => ({
  fetchMatches: apiMocks.fetchMatches,
  fetchMatchSummaries: apiMocks.fetchMatchSummaries,
  fetchMatchDetail: apiMocks.fetchMatchDetail,
  fetchMatchBalls: apiMocks.fetchMatchBalls,
  fetchChatHistory: apiMocks.fetchChatHistory,
  postChatMessage: apiMocks.postChatMessage,
  fetchLeaderboard: apiMocks.fetchLeaderboard,
  fetchOpenPrediction: apiMocks.fetchOpenPrediction,
  fetchMyPredictions: apiMocks.fetchMyPredictions,
  submitPrediction: apiMocks.submitPrediction,
  askMatchQuestion: apiMocks.askMatchQuestion,
}));

vi.mock("../../services/liveSocket.js", () => ({
  createLiveSocket: ({ onEvent, onStatusChange }) => {
    socketState.onEvent = onEvent;
    socketState.onStatusChange = onStatusChange;
    return {
      connect: () => {
        onStatusChange?.("connected");
      },
      close: vi.fn(),
      getStatus: () => "connected",
    };
  },
}));

const DEMO_SCOREBOARD = {
  matchId: "demo",
  teamA: "India",
  teamB: "Australia",
  cycle: 1,
  innings: 1,
  battingTeam: "India",
  bowlingTeam: "Australia",
  runs: 12,
  wickets: 0,
  legalBalls: 6,
  overs: "1.0",
  runRate: "12.00",
  target: null,
  runsRequired: null,
  ballsRemaining: 114,
  requiredRunRate: null,
  partnership: { runs: 12, balls: 6 },
  currentOverDeliveries: 0,
  lastSixBalls: ["1", "4", "0", "1", "6", "0"],
  extras: { total: 0, wide: 0, noball: 0, bye: 0, legbye: 0 },
  batters: {
    "R. Sharma": { name: "R. Sharma", runs: 10, balls: 4, fours: 1, sixes: 1, out: false },
    "V. Kohli": { name: "V. Kohli", runs: 2, balls: 2, fours: 0, sixes: 0, out: false },
  },
  bowlers: {
    "M. Starc": { name: "M. Starc", legalBalls: 6, overs: "1.0", runsConceded: 12, wickets: 0, economy: "12.00" },
  },
  striker: "R. Sharma",
  nonStriker: "V. Kohli",
  currentBowler: "M. Starc",
  status: "live",
  inningsComplete: false,
  winner: null,
  result: null,
  lastSeq: 6,
};

const AUTHED_VALUE = {
  user: { id: "u1", name: "Aarav", email: "aarav@example.com", role: "fan" },
  token: "test-jwt-token",
  loading: false,
  login: vi.fn(),
  signup: vi.fn(),
  logout: vi.fn(),
};

function renderWithAuth(ui, authValue = AUTHED_VALUE) {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={["/matches/demo"]}>
        <Routes>
          <Route path="/matches/:matchId" element={ui} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  socketState.onEvent = null;
  socketState.onStatusChange = null;

  apiMocks.fetchMatches.mockResolvedValue({
    matches: [{ id: "demo", teamA: "India", teamB: "Australia" }],
  });
  apiMocks.fetchMatchSummaries.mockResolvedValue({ summaries: [] });
  apiMocks.fetchMatchDetail.mockResolvedValue({
    match: { id: "demo", teamA: "India", teamB: "Australia" },
    scoreboard: DEMO_SCOREBOARD,
    lastSeq: 6,
  });
  apiMocks.fetchMatchBalls.mockResolvedValue({
    balls: [
      {
        type: "ball",
        seq: 6,
        display: "1.0",
        batter: "R. Sharma",
        bowler: "M. Starc",
        runs: 0,
        extras: { type: null, runs: 0 },
        wicket: null,
        commentary: "Good length dot ball to end the over.",
      },
    ],
  });
  apiMocks.fetchChatHistory.mockResolvedValue({ messages: [] });
  apiMocks.fetchLeaderboard.mockResolvedValue({ leaderboard: [] });
  apiMocks.fetchOpenPrediction.mockResolvedValue({
    cycle: 1,
    innings: 1,
    over: 1,
    open: true,
    reason: "OPEN",
  });
  apiMocks.fetchMyPredictions.mockResolvedValue({
    predictions: [],
    totalPoints: 0,
  });
});

afterEach(() => {
  cleanup();
});

describe("Task 12.9 — Frontend component tests", () => {
  it("1. renders LoadingView status message", () => {
    render(<LoadingView message="Loading live match data..." />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading live match data..."
    );
  });

  it("2. renders EmptyView title and helper message", () => {
    render(
      <EmptyView
        title="No predictions yet"
        message="Pick a run bucket before the next over begins."
      />
    );
    expect(screen.getByText("No predictions yet")).toBeInTheDocument();
    expect(
      screen.getByText("Pick a run bucket before the next over begins.")
    ).toBeInTheDocument();
  });

  it("3. renders ErrorView and invokes retry handler when clicked", () => {
    const onRetry = vi.fn();
    render(<ErrorView message="Network unavailable" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Network unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("4. disables prediction buttons and shows locked reason when window is closed", async () => {
    apiMocks.fetchOpenPrediction.mockResolvedValue({
      cycle: 1,
      innings: 1,
      over: 1,
      open: false,
      reason: "PREDICTION_LOCKED",
    });

    renderWithAuth(<PredictionsPanel matchId="demo" />);

    expect(
      await screen.findByText(/Locked \(PREDICTION_LOCKED\)/i)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "0–5 runs" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "6–10 runs" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "11+ runs" })).toBeDisabled();
  });

  it("5. shows inline message when prediction submission returns 409 PREDICTION_DUPLICATE", async () => {
    const err = new Error("Duplicate");
    err.status = 409;
    err.code = "PREDICTION_DUPLICATE";
    apiMocks.submitPrediction.mockRejectedValue(err);

    renderWithAuth(<PredictionsPanel matchId="demo" />);

    const bucketBtn = await screen.findByRole("button", { name: "6–10 runs" });
    fireEvent.click(bucketBtn);
    const submitBtn = screen.getByRole("button", { name: "Submit Prediction" });
    fireEvent.click(submitBtn);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You already submitted a prediction for this over."
    );
  });

  it("6. shows inline message when fan chat returns 422 MESSAGE_BLOCKED", async () => {
    const err = new Error("Message blocked by moderation (abuse)");
    err.status = 422;
    err.code = "MESSAGE_BLOCKED";
    apiMocks.postChatMessage.mockRejectedValue(err);

    renderWithAuth(<FanChatPanel matchId="demo" messages={[]} />);

    fireEvent.change(screen.getByLabelText("Chat message"), {
      target: { value: "bad message" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Message blocked by moderation (abuse)"
    );
  });

  it("7. shows inline message with retry timing when fan chat returns 429 RATE_LIMITED", async () => {
    const err = new Error("Rate limit exceeded. Try again in 7s.");
    err.status = 429;
    err.code = "RATE_LIMITED";
    apiMocks.postChatMessage.mockRejectedValue(err);

    renderWithAuth(<FanChatPanel matchId="demo" messages={[]} />);

    fireEvent.change(screen.getByLabelText("Chat message"), {
      target: { value: "Go India!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Rate limit exceeded. Try again in 7s."
    );
  });

  it("8. shows inline message when Ask the Match returns 429 RATE_LIMITED", async () => {
    const err = new Error("Too many questions. Try again in 42s.");
    err.status = 429;
    err.code = "RATE_LIMITED";
    apiMocks.askMatchQuestion.mockRejectedValue(err);

    renderWithAuth(<AskMatchPanel matchId="demo" />);

    fireEvent.change(screen.getByLabelText("Ask a question about this match"), {
      target: { value: "What is the current score?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many questions. Try again in 42s."
    );
  });

  it("9 & 10. announces each new ball once in aria-live polite region and ignores duplicates", async () => {
    renderWithAuth(<MatchCentrePage />);

    await screen.findByText("12/0");
    await waitFor(() => {
      expect(typeof socketState.onEvent).toBe("function");
    });

    const ball7 = {
      type: "ball",
      seq: 7,
      display: "1.1",
      batter: "R. Sharma",
      bowler: "J. Hazlewood",
      runs: 4,
      extras: { type: null, runs: 0 },
      wicket: null,
      scoreboard: {
        ...DEMO_SCOREBOARD,
        runs: 16,
        legalBalls: 7,
        overs: "1.1",
        lastSeq: 7,
      },
    };

    act(() => {
      socketState.onEvent(ball7);
    });

    const region = screen.getByTestId("ball-live-region");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveTextContent("Four! R. Sharma. India 16 for 0 after 1.1 overs.");
    expect(screen.getAllByText(/Hazlewood to R. Sharma — FOUR/)).toHaveLength(1);

    // Duplicate delivery should NOT create a second rendered item or alter announcement
    act(() => {
      socketState.onEvent(ball7);
    });

    expect(screen.getAllByText(/Hazlewood to R. Sharma — FOUR/)).toHaveLength(1);
    expect(region).toHaveTextContent("Four! R. Sharma. India 16 for 0 after 1.1 overs.");
  });

  it("11. supports arrow-key navigation across Match Centre tabs", async () => {
    renderWithAuth(<MatchCentrePage />);

    await screen.findByText("12/0");

    const commentaryTab = screen.getByRole("tab", { name: "Commentary" });
    const predictionsTab = screen.getByRole("tab", { name: "Predictions" });
    const askTab = screen.getByRole("tab", { name: "Ask the Match" });

    commentaryTab.focus();
    expect(commentaryTab).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(commentaryTab, { key: "ArrowRight" });
    expect(predictionsTab).toHaveAttribute("aria-selected", "true");
    expect(predictionsTab).toHaveFocus();

    fireEvent.keyDown(predictionsTab, { key: "ArrowLeft" });
    expect(commentaryTab).toHaveAttribute("aria-selected", "true");

    // Wrap around from first tab to last tab on ArrowLeft
    fireEvent.keyDown(commentaryTab, { key: "ArrowLeft" });
    expect(askTab).toHaveAttribute("aria-selected", "true");
  });

  it("12. renders HTML payloads inside fan chat strictly as plain text", () => {
    const payload = '<script>window.__xss = 1</script><b>Hello</b>';
    const { container } = renderWithAuth(
      <FanChatPanel
        matchId="demo"
        messages={[
          {
            id: "m1",
            userName: "Fan",
            text: payload,
            createdAt: "2026-01-01T12:00:00.000Z",
          },
        ]}
      />
    );

    expect(screen.getByText(payload)).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
  });

  it("13. places a single Wicket Alerts control inside the Live Demo scoreboard and omits the removed demo explanation", async () => {
    const { container } = renderWithAuth(<MatchCentrePage />);
    await screen.findByText("12/0");

    const scoreboardEl = container.querySelector("#demo-scoreboard");
    expect(scoreboardEl).not.toBeNull();
    expect(scoreboardEl.querySelector("#wicket-alerts")).not.toBeNull();
    expect(container.querySelectorAll("#wicket-alerts")).toHaveLength(1);
    expect(screen.queryByText(/Alert Preview/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Match deliveries are generated by the built-in demo simulator/i)
    ).not.toBeInTheDocument();
  });
});
