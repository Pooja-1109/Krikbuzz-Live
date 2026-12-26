import { generateDelivery } from "../domain/deliveryGenerator.js";
import {
  applyDelivery,
  foldDeliveries,
  initialState,
  isLegalDelivery,
  startNextInnings,
  toScoreboardSnapshot,
} from "../domain/scoring.js";
import { serializeBall } from "../utils/serializeBall.js";

export function createSimulator({
  repos,
  bus = null,
  matchId = "demo",
  teamA = "India",
  teamB = "Australia",
  oversLimit = 5,
  intervalMs = 2500,
  autoRestart = true,
  rng = Math.random,
}) {
  let state = null;
  let lastSeq = 0;
  let running = false;
  let timer = null;
  let inFlight = null;

  function publish(event) {
    if (bus && typeof bus.publish === "function") {
      bus.publish(matchId, event);
    }
  }

  async function boot() {
    const match = await repos.matches.upsert({
      id: matchId,
      teamA,
      teamB,
      oversLimit,
      cycle: 1,
      status: "live",
      lastSeq: 0,
    });

    const effectiveOversLimit = oversLimit ?? match.oversLimit;
    if (match.oversLimit !== effectiveOversLimit) {
      await repos.matches.update(matchId, { oversLimit: effectiveOversLimit });
    }

    const maxSeq = await repos.deliveries.getMaxSeq(matchId);
    const cycleDeliveries = await repos.deliveries.listByCycle(matchId, match.cycle);

    const config = {
      id: match.id,
      teamA: match.teamA,
      teamB: match.teamB,
      oversLimit: effectiveOversLimit,
      cycle: match.cycle,
    };

    state =
      cycleDeliveries.length > 0
        ? foldDeliveries(config, cycleDeliveries)
        : initialState(config);
    lastSeq = Math.max(match.lastSeq ?? 0, maxSeq, state.lastSeq ?? 0);
    state.lastSeq = lastSeq;

    return getStatus();
  }

  async function ensureBooted() {
    if (!state) {
      await boot();
    }
  }

  async function beginNewCycle() {
    const nextCycle = (state?.cycle ?? 0) + 1;
    const config = {
      id: matchId,
      teamA: state?.teamA ?? teamA,
      teamB: state?.teamB ?? teamB,
      oversLimit: state?.oversLimit ?? oversLimit,
      cycle: nextCycle,
    };

    await repos.matches.update(matchId, {
      cycle: nextCycle,
      status: "live",
    });

    state = initialState(config);
    state.lastSeq = lastSeq;
    return state;
  }

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function scheduleNext() {
    clearTimer();
    if (!running) return;
    timer = setTimeout(async () => {
      timer = null;
      try {
        await tick();
      } catch (err) {
        console.error(`[simulator:${matchId}] tick failed:`, err.message);
      } finally {
        if (running) {
          scheduleNext();
        }
      }
    }, intervalMs);
    if (typeof timer.unref === "function") {
      timer.unref();
    }
  }

  async function runSingleTick() {
    await ensureBooted();

    if (state.inningsComplete && state.innings === 1) {
      state = startNextInnings(state);
    } else if (state.inningsComplete && state.innings === 2) {
      if (!autoRestart) {
        running = false;
        clearTimer();
        await repos.matches.update(matchId, { status: "completed" });
        state = { ...state, status: "completed" };
        return { skipped: true, reason: "MATCH_COMPLETED", simulator: getStatus() };
      }
      await beginNewCycle();
    }

    const nextSeq = lastSeq + 1;
    const generated = generateDelivery(state, rng);
    const deliveryInput = {
      ...generated,
      seq: nextSeq,
      cycle: state.cycle,
      innings: state.innings,
    };

    // Compute next scoreboard state before persisting so invalid deliveries never hit the store
    const nextState = applyDelivery(state, deliveryInput);
    let saved;
    try {
      saved = await repos.deliveries.create(deliveryInput);
    } catch (err) {
      // Auto-recover if DB already committed this sequence (e.g., timeout after commit
      // or a second simulator instance sharing the same database).
      if (err?.code === "UNIQUE_VIOLATION" || err?.status === 409) {
        console.warn(
          `[simulator:${matchId}] sequence conflict on seq ${nextSeq} — resyncing state from database.`
        );
        await boot();
        const synced = toScoreboardSnapshot(state);
        publish({
          type: "snapshot",
          matchId,
          lastSeq: synced.lastSeq,
          scoreboard: synced,
        });
        return { skipped: true, reason: "RESYNCED", scoreboard: synced, simulator: getStatus() };
      }
      throw err;
    }

    // Commit in-memory state only AFTER persistence succeeds
    state = nextState;
    lastSeq = nextSeq;
    state.lastSeq = lastSeq;

    const scoreboard = toScoreboardSnapshot(state);
    const ballMessage = serializeBall(saved, scoreboard);
    publish(ballMessage);

    const legal = isLegalDelivery(saved);
    const overEnded =
      (legal && state.legalBalls > 0 && state.legalBalls % 6 === 0) ||
      state.inningsComplete;

    if (overEnded) {
      publish({
        type: "over_end",
        matchId,
        cycle: state.cycle,
        innings: state.innings,
        over: saved.over,
        runs: state.overRuns[saved.over] ?? 0,
        inningsComplete: state.inningsComplete,
      });
    }

    if (state.inningsComplete) {
      publish({
        type: "innings_end",
        matchId,
        cycle: state.cycle,
        innings: state.innings,
        runs: state.runs,
        wickets: state.wickets,
        overs: state.overs,
      });
    }

    if (state.innings === 2 && state.inningsComplete) {
      await repos.matches.update(matchId, { status: "completed" });
      publish({
        type: "match_end",
        matchId,
        cycle: state.cycle,
        winner: state.winner,
        result: state.result,
      });
      if (!autoRestart) {
        running = false;
        clearTimer();
      }
    }

    return { ball: ballMessage, scoreboard, simulator: getStatus() };
  }

  function tick() {
    if (inFlight) return inFlight;
    inFlight = runSingleTick().finally(() => {
      inFlight = null;
    });
    return inFlight;
  }

  async function start() {
    await ensureBooted();
    if (running && timer) {
      return getStatus();
    }
    running = true;
    await repos.matches.update(matchId, { status: "live" });
    state = { ...state, status: "live" };
    scheduleNext();
    return getStatus();
  }

  async function pause() {
    running = false;
    clearTimer();
    await ensureBooted();
    if (state.status !== "completed") {
      await repos.matches.update(matchId, { status: "paused" });
      state = { ...state, status: "paused" };
    }
    return getStatus();
  }

  function stop() {
    running = false;
    clearTimer();
  }

  async function reset() {
    await ensureBooted();
    await beginNewCycle();
    if (running) {
      scheduleNext();
    }
    return getStatus();
  }

  function getStatus() {
    return {
      matchId,
      running,
      cycle: state?.cycle ?? 1,
      innings: state?.innings ?? 1,
      status: state?.status ?? "idle",
      oversLimit: state?.oversLimit ?? oversLimit,
      intervalMs,
      lastSeq,
      autoRestart,
    };
  }

  function getSnapshot() {
    return state ? toScoreboardSnapshot(state) : null;
  }

  return {
    matchId,
    boot,
    start,
    pause,
    step: tick,
    reset,
    stop,
    getStatus,
    getSnapshot,
  };
}
