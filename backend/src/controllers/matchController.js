import { z } from "zod";
import { foldDeliveries, toScoreboardSnapshot } from "../domain/scoring.js";
import { AppError } from "../utils/appError.js";
import { serializeBall } from "../utils/serializeBall.js";

const simulateActionSchema = z.object({
  action: z.enum(["start", "pause", "step", "reset"]).default("step"),
});

async function loadMatchAndScoreboard(req, matchId) {
  const { repos, simulator } = req.app.locals;
  if (!repos?.matches || !repos?.deliveries) {
    throw new AppError(500, "INTERNAL_ERROR", "Repositories are not configured");
  }

  const match = await repos.matches.findById(matchId);
  if (!match) {
    throw new AppError(404, "MATCH_NOT_FOUND", `Match '${matchId}' was not found`);
  }

  // Prefer the simulator snapshot only when it is strictly up-to-date with the database.
  // If another instance or committed recovery advanced the DB, fold persisted deliveries.
  let scoreboard = null;
  if (simulator && simulator.matchId === matchId) {
    const simSnap = simulator.getSnapshot();
    const dbLastSeq = match.lastSeq ?? 0;
    const dbCycle = match.cycle ?? 1;
    if (simSnap && simSnap.cycle === dbCycle && simSnap.lastSeq >= dbLastSeq) {
      scoreboard = simSnap;
    }
  }

  if (!scoreboard) {
    const cycleDeliveries = await repos.deliveries.listByCycle(matchId, match.cycle);
    const state = foldDeliveries(
      {
        id: match.id,
        teamA: match.teamA,
        teamB: match.teamB,
        oversLimit: match.oversLimit,
        cycle: match.cycle,
      },
      cycleDeliveries
    );
    state.status = match.status;
    state.lastSeq = Math.max(match.lastSeq ?? 0, state.lastSeq ?? 0);
    scoreboard = toScoreboardSnapshot(state);
  }

  return { match, scoreboard, lastSeq: scoreboard.lastSeq };
}

export async function listMatches(req, res, next) {
  try {
    const { repos } = req.app.locals;
    if (!repos?.matches) {
      throw new AppError(500, "INTERNAL_ERROR", "Match repository is not configured");
    }

    const records = await repos.matches.list();
    const matches = await Promise.all(
      records.map(async (record) => {
        const { scoreboard, lastSeq } = await loadMatchAndScoreboard(req, record.id);
        return {
          id: record.id,
          teamA: record.teamA,
          teamB: record.teamB,
          oversLimit: record.oversLimit,
          cycle: record.cycle,
          status: scoreboard.status,
          lastSeq,
          score: {
            innings: scoreboard.innings,
            battingTeam: scoreboard.battingTeam,
            runs: scoreboard.runs,
            wickets: scoreboard.wickets,
            overs: scoreboard.overs,
            runRate: scoreboard.runRate,
          },
        };
      })
    );

    res.status(200).json({ matches });
  } catch (err) {
    next(err);
  }
}

export async function getMatch(req, res, next) {
  try {
    const { match, scoreboard, lastSeq } = await loadMatchAndScoreboard(
      req,
      req.params.id
    );
    res.status(200).json({ match, scoreboard, lastSeq });
  } catch (err) {
    next(err);
  }
}

export async function getMatchBalls(req, res, next) {
  try {
    const { repos } = req.app.locals;
    const match = await repos.matches.findById(req.params.id);
    if (!match) {
      throw new AppError(
        404,
        "MATCH_NOT_FOUND",
        `Match '${req.params.id}' was not found`
      );
    }

    const rawSince = req.query.since;
    let since = 0;
    if (rawSince !== undefined) {
      if (typeof rawSince !== "string" || !/^\d+$/.test(rawSince.trim())) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Query parameter 'since' must be a non-negative integer"
        );
      }
      since = Number.parseInt(rawSince.trim(), 10);
    }

    const deliveries = await repos.deliveries.listSince(match.id, since);
    res.status(200).json({
      balls: deliveries.map((d) => serializeBall(d)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchSummaries(req, res, next) {
  try {
    const { repos, summaryService } = req.app.locals;
    const match = await repos.matches.findById(req.params.id);
    if (!match) {
      throw new AppError(
        404,
        "MATCH_NOT_FOUND",
        `Match '${req.params.id}' was not found`
      );
    }

    const summaries = summaryService
      ? await summaryService.listByMatch(match.id)
      : repos.summaries
        ? await repos.summaries.listByMatch(match.id)
        : [];
    res.status(200).json({ summaries });
  } catch (err) {
    next(err);
  }
}

export async function simulateMatch(req, res, next) {
  try {
    const { repos, simulator } = req.app.locals;
    const match = await repos.matches.findById(req.params.id);
    if (!match) {
      throw new AppError(
        404,
        "MATCH_NOT_FOUND",
        `Match '${req.params.id}' was not found`
      );
    }

    if (!simulator || simulator.matchId !== match.id) {
      throw new AppError(
        400,
        "SIMULATOR_UNAVAILABLE",
        `No simulator is attached for match '${match.id}'`
      );
    }

    const parsed = simulateActionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid field 'action': must be start, pause, step, or reset"
      );
    }

    const { action } = parsed.data;
    if (action === "start") {
      res.status(200).json({ simulator: await simulator.start() });
      return;
    }
    if (action === "pause") {
      res.status(200).json({ simulator: await simulator.pause() });
      return;
    }
    if (action === "reset") {
      res.status(200).json({ simulator: await simulator.reset() });
      return;
    }

    const stepResult = await simulator.step();
    res.status(200).json({
      simulator: stepResult.simulator,
      ...(stepResult.ball ? { ball: stepResult.ball } : {}),
    });
  } catch (err) {
    next(err);
  }
}
