import { buildFactSheet } from "../domain/factSheet.js";
import { isGrounded } from "../domain/grounding.js";
import { buildDeterministicHighlights } from "../domain/inningsSummary.js";

const SYSTEM_PROMPT = [
  "Write EXACTLY 3 short factual highlights summarizing a completed cricket innings.",
  "Use ONLY the numbers, teams, and player names in the supplied Fact Sheet JSON.",
  "Do not invent any events, stats, or numbers.",
  'Reply ONLY with JSON: {"highlights":["...","...","..."]}.',
].join(" ");

function parseHighlightsJson(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.highlights) || parsed.highlights.length !== 3) {
      return null;
    }
    const clean = parsed.highlights.map((h) => String(h || "").trim());
    if (clean.some((h) => h.length === 0 || h.length > 220)) return null;
    return clean;
  } catch {
    return null;
  }
}

export function createSummaryService({
  repos,
  llm = null,
  bus = null,
  aiEnabled = false,
  timeoutMs = 5000,
}) {
  const inFlightKeys = new Set();

  async function generateForInnings({ matchId, cycle, innings }) {
    const key = `${matchId}:${cycle}:${innings}`;
    if (inFlightKeys.has(key)) return null;
    inFlightKeys.add(key);

    try {
      const existing = await repos.summaries?.findByInnings?.(matchId, cycle, innings);
      if (existing) return existing;

      const match = await repos.matches.findById(matchId);
      if (!match) return null;

      const cycleDeliveries = await repos.deliveries.listByCycle(matchId, cycle);
      const upToInnings = cycleDeliveries.filter((d) => (d.innings ?? 1) <= innings);
      if (upToInnings.length === 0) return null;

      const matchForCycle = { ...match, cycle };
      const deterministic = buildDeterministicHighlights(matchForCycle, upToInnings, innings);
      const factSheet = buildFactSheet(matchForCycle, upToInnings);

      let highlights = deterministic;
      let source = "template";

      if (aiEnabled && llm && llm.name !== "none" && typeof llm.complete === "function") {
        try {
          const res = await llm.complete({
            system: SYSTEM_PROMPT,
            user: `Innings ${innings} Fact Sheet:\n${JSON.stringify(factSheet)}`,
            json: true,
            timeoutMs,
          });
          const candidate = parseHighlightsJson(res?.text);
          if (candidate && candidate.every((line) => isGrounded(line, factSheet))) {
            highlights = candidate;
            source = "llm";
          }
        } catch {
          // Fall back cleanly to grounded deterministic highlights
        }
      }

      const saved = await repos.summaries.create({
        matchId,
        cycle,
        innings,
        highlights,
        source,
      });

      if (bus && typeof bus.publish === "function") {
        bus.publish(matchId, {
          type: "innings_summary",
          matchId,
          cycle,
          innings,
          highlights: saved.highlights,
          source: saved.source,
          createdAt:
            saved.createdAt instanceof Date
              ? saved.createdAt.toISOString()
              : saved.createdAt,
        });
      }

      return saved;
    } catch (err) {
      if (err?.code !== "UNIQUE_VIOLATION") {
        console.error(`[summary:${key}] failed:`, err?.message || err);
      }
      return null;
    } finally {
      inFlightKeys.delete(key);
    }
  }

  async function listByMatch(matchId) {
    if (!repos?.summaries?.listByMatch) return [];
    return repos.summaries.listByMatch(matchId);
  }

  function attachToBus() {
    if (!bus || typeof bus.subscribe !== "function") return () => {};
    return bus.subscribe((matchId, event) => {
      if (event?.type === "innings_end") {
        // Non-blocking async trigger — never delays simulator or ball broadcasts
        void generateForInnings({
          matchId,
          cycle: event.cycle,
          innings: event.innings,
        });
      }
    });
  }

  return {
    generateForInnings,
    listByMatch,
    attachToBus,
  };
}
