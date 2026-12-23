export const MAX_DISPLAY_BALLS = 120;

export function createInitialFeedState() {
  return {
    scoreboard: null,
    balls: [], // ascending seq, capped to last MAX_DISPLAY_BALLS
    commentaryBySeq: {},
    pendingBalls: [], // buffered out-of-order balls while gap replay is pending
    lastSeq: 0,
    gapNeededFrom: null, // non-null when client must call GET /balls?since=gapNeededFrom
    lastAnnouncement: "",
    announcedSeq: 0,
    chatMessages: [],
    leaderboard: [],
    predictionOpen: null,
    lastPredictionResult: null,
    connectionStatus: "connecting",
  };
}

function formatAnnouncement(ball) {
  const scoreboard = ball.scoreboard;
  const scorePart = scoreboard
    ? `${scoreboard.battingTeam} ${scoreboard.runs} for ${scoreboard.wickets} after ${scoreboard.overs} overs.`
    : "";

  if (ball.wicket) {
    return `Wicket! ${ball.wicket.playerOut} out ${ball.wicket.kind}. ${scorePart}`.trim();
  }
  if (ball.extras?.type) {
    return `${ball.extras.type}, ${ball.runs + (ball.extras.runs || 0)} run(s). ${scorePart}`.trim();
  }
  if (ball.runs === 6) {
    return `Six! ${ball.batter}. ${scorePart}`.trim();
  }
  if (ball.runs === 4) {
    return `Four! ${ball.batter}. ${scorePart}`.trim();
  }
  return `${ball.runs} run${ball.runs === 1 ? "" : "s"}. ${scorePart}`.trim();
}

function appendUniqueBall(state, ball) {
  const commentary = state.commentaryBySeq[ball.seq] ?? ball.commentary ?? null;
  const normalized = commentary ? { ...ball, commentary } : { ...ball };
  const nextBalls = [...state.balls, normalized].slice(-MAX_DISPLAY_BALLS);
  const shouldAnnounce = ball.seq > state.announcedSeq;

  return {
    ...state,
    balls: nextBalls,
    lastSeq: ball.seq,
    scoreboard: ball.scoreboard ? ball.scoreboard : state.scoreboard,
    lastAnnouncement: shouldAnnounce
      ? formatAnnouncement(normalized)
      : state.lastAnnouncement,
    announcedSeq: shouldAnnounce ? ball.seq : state.announcedSeq,
  };
}

function applySequentialBall(state, ball) {
  if (!ball || !Number.isInteger(ball.seq)) return state;

  // Ignore duplicate or older balls strictly
  if (ball.seq <= state.lastSeq) return state;

  if (ball.seq === state.lastSeq + 1) {
    let next = appendUniqueBall(state, ball);
    // Drain any buffered pending balls that now attach contiguously
    while (next.pendingBalls.length > 0) {
      const idx = next.pendingBalls.findIndex((b) => b.seq === next.lastSeq + 1);
      if (idx === -1) break;
      const ready = next.pendingBalls[idx];
      const remaining = [
        ...next.pendingBalls.slice(0, idx),
        ...next.pendingBalls.slice(idx + 1),
      ];
      next = { ...appendUniqueBall(next, ready), pendingBalls: remaining };
    }
    if (next.pendingBalls.length === 0) {
      next = { ...next, gapNeededFrom: null };
    } else {
      const nextMin = Math.min(...next.pendingBalls.map((b) => b.seq));
      next = {
        ...next,
        gapNeededFrom: nextMin > next.lastSeq + 1 ? next.lastSeq : null,
      };
    }
    return next;
  }

  // Gap detected (seq > lastSeq + 1): buffer ball and signal replay needed
  const alreadyPending = state.pendingBalls.some((b) => b.seq === ball.seq);
  const nextPending = alreadyPending
    ? state.pendingBalls
    : [...state.pendingBalls, ball].sort((a, b) => a.seq - b.seq);

  return {
    ...state,
    pendingBalls: nextPending,
    gapNeededFrom: state.lastSeq,
  };
}

function mergeChatMessage(existing, msg) {
  if (!msg || !msg.id) return existing;
  if (existing.some((m) => m.id === msg.id)) return existing;
  return [...existing, msg].slice(-100);
}

export function feedReducer(state, action) {
  if (!action || typeof action !== "object") return state;

  switch (action.type) {
    case "INIT": {
      const incomingBalls = Array.isArray(action.balls)
        ? [...action.balls].sort((a, b) => a.seq - b.seq)
        : [];
      const uniqueMap = new Map();
      for (const b of incomingBalls) {
        if (b && Number.isInteger(b.seq) && !uniqueMap.has(b.seq)) {
          uniqueMap.set(b.seq, b);
        }
      }
      const deduped = [...uniqueMap.values()].sort((a, b) => a.seq - b.seq);
      const latestBallSeq = deduped.length ? deduped[deduped.length - 1].seq : 0;
      const lastSeq = Math.max(action.lastSeq ?? 0, latestBallSeq);
      const commentaryBySeq = {};
      for (const b of deduped) {
        if (b.commentary) commentaryBySeq[b.seq] = b.commentary;
      }

      return {
        ...createInitialFeedState(),
        scoreboard: action.scoreboard ?? null,
        balls: deduped.slice(-MAX_DISPLAY_BALLS),
        commentaryBySeq,
        lastSeq,
        announcedSeq: lastSeq,
        chatMessages: Array.isArray(action.chatMessages) ? action.chatMessages : [],
        leaderboard: Array.isArray(action.leaderboard) ? action.leaderboard : [],
        predictionOpen: action.predictionOpen ?? null,
        connectionStatus: state.connectionStatus,
      };
    }

    case "REPLAY_LOADED": {
      const replayBalls = Array.isArray(action.balls) ? action.balls : [];
      const combined = [...replayBalls, ...state.pendingBalls]
        .filter((b) => b && Number.isInteger(b.seq) && b.seq > state.lastSeq)
        .sort((a, b) => a.seq - b.seq);

      const deduped = new Map();
      for (const b of combined) {
        if (!deduped.has(b.seq)) deduped.set(b.seq, b);
      }

      let next = { ...state, pendingBalls: [], gapNeededFrom: null };
      for (const b of deduped.values()) {
        next = applySequentialBall(next, b);
      }
      return next;
    }

    case "WS_EVENT": {
      const event = action.event;
      if (!event || typeof event !== "object") return state;

      if (event.type === "snapshot") {
        const snapSeq = Number.isInteger(event.lastSeq) ? event.lastSeq : state.lastSeq;
        return {
          ...state,
          scoreboard: event.scoreboard ?? state.scoreboard,
          lastSeq: Math.max(state.lastSeq, snapSeq),
          announcedSeq: Math.max(state.announcedSeq, snapSeq),
        };
      }

      if (event.type === "ball") {
        return applySequentialBall(state, event);
      }

      if (event.type === "commentary" && Number.isInteger(event.seq)) {
        const text = typeof event.text === "string" ? event.text : "";
        if (!text) return state;
        const commentaryBySeq = {
          ...state.commentaryBySeq,
          [event.seq]: text,
        };
        const balls = state.balls.map((b) =>
          b.seq === event.seq ? { ...b, commentary: text } : b
        );
        return { ...state, commentaryBySeq, balls };
      }

      if (event.type === "prediction_locked") {
        return {
          ...state,
          predictionOpen: {
            cycle: event.cycle,
            innings: event.innings,
            over: event.over,
            open: false,
            reason: "PREDICTION_LOCKED",
          },
        };
      }

      if (event.type === "prediction_open") {
        return {
          ...state,
          predictionOpen: {
            cycle: event.cycle,
            innings: event.innings,
            over: event.over,
            open: true,
            reason: "OPEN",
          },
        };
      }

      if (event.type === "prediction_result") {
        return { ...state, lastPredictionResult: event };
      }

      if (event.type === "leaderboard" && Array.isArray(event.top)) {
        return { ...state, leaderboard: event.top };
      }

      if (event.type === "chat") {
        return {
          ...state,
          chatMessages: mergeChatMessage(state.chatMessages, event),
        };
      }

      return state;
    }

    case "ADD_CHAT_MESSAGE":
      return {
        ...state,
        chatMessages: mergeChatMessage(state.chatMessages, action.message),
      };

    case "SET_CHAT_HISTORY":
      return {
        ...state,
        chatMessages: Array.isArray(action.messages) ? action.messages : [],
      };

    case "SET_LEADERBOARD":
      return {
        ...state,
        leaderboard: Array.isArray(action.leaderboard) ? action.leaderboard : [],
      };

    case "SET_PREDICTION_OPEN":
      return {
        ...state,
        predictionOpen: action.predictionOpen ?? null,
      };

    case "SET_CONNECTION":
      return {
        ...state,
        connectionStatus: action.status,
      };

    default:
      return state;
  }
}
