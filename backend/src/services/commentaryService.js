import {
  buildCommentaryInput,
  templateLine,
  validateCommentary,
} from "../domain/commentary.js";

export const COMMENTARY_CONCURRENCY = 2;
export const MAX_PENDING_COMMENTARY_JOBS = 50;
export const COMMENTARY_TIMEOUT_MS = 4000;
const MAX_PROCESSED_KEYS = 2000;

const SYSTEM_PROMPT = [
  "Write one lively sentence of cricket commentary (maximum 160 characters).",
  "Use only the delivery and scoreboard facts provided in the JSON.",
  "Do not invent events, extra runs, or numbers not present in the input.",
  "Mention a wicket only if the wicket field is non-null.",
  "Mention FOUR, SIX, or boundary only when runs match 4 or 6.",
].join(" ");

function callWithTimeout(promise, timeoutMs) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Commentary LLM timed out after ${timeoutMs}ms`);
      err.code = "LLM_TIMEOUT";
      reject(err);
    }, timeoutMs);
    if (typeof timer.unref === "function") timer.unref();
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export function createCommentaryService({
  repos,
  llm = null,
  bus = null,
  aiEnabled = true,
  concurrency = COMMENTARY_CONCURRENCY,
  maxQueueSize = MAX_PENDING_COMMENTARY_JOBS,
  timeoutMs = COMMENTARY_TIMEOUT_MS,
}) {
  const queue = [];
  const processedKeys = new Set();
  let active = 0;
  let stopped = false;

  function markProcessed(key) {
    processedKeys.add(key);
    while (processedKeys.size > MAX_PROCESSED_KEYS) {
      const oldest = processedKeys.values().next().value;
      processedKeys.delete(oldest);
    }
  }

  async function persistAndPublish(matchId, ballEvent, text, source) {
    if (stopped) return;
    try {
      if (repos?.deliveries?.updateCommentary) {
        await repos.deliveries.updateCommentary(matchId, ballEvent.seq, text);
      }
    } catch (err) {
      console.error(
        `[commentary:${matchId}#${ballEvent.seq}] failed to store commentary:`,
        err.message
      );
    }

    if (stopped) return;
    if (bus && typeof bus.publish === "function") {
      bus.publish(matchId, {
        type: "commentary",
        matchId,
        seq: ballEvent.seq,
        text,
        source,
      });
    }
  }

  async function generateForBall(ballEvent) {
    if (aiEnabled && llm && typeof llm.complete === "function") {
      try {
        const input = buildCommentaryInput(ballEvent);
        const result = await callWithTimeout(
          llm.complete({
            system: SYSTEM_PROMPT,
            user: JSON.stringify(input),
            json: false,
            timeoutMs,
          }),
          timeoutMs
        );

        const candidate = typeof result?.text === "string" ? result.text.trim() : "";
        if (validateCommentary(candidate, ballEvent)) {
          return { text: candidate, source: "llm" };
        }
      } catch {
        // Any timeout, network failure, disabled provider, or bad response falls back cleanly
      }
    }

    return { text: templateLine(ballEvent), source: "template" };
  }

  function drain() {
    while (!stopped && active < concurrency && queue.length > 0) {
      const job = queue.shift();
      active += 1;

      generateForBall(job.ballEvent)
        .then(({ text, source }) =>
          persistAndPublish(job.matchId, job.ballEvent, text, source)
        )
        .catch((err) => {
          console.error(
            `[commentary:${job.matchId}#${job.ballEvent.seq}] unexpected error:`,
            err.message
          );
        })
        .finally(() => {
          active -= 1;
          drain();
        });
    }
  }

  function enqueue(matchId, ballEvent) {
    if (stopped || !ballEvent || !Number.isInteger(ballEvent.seq)) return false;

    const key = `${matchId}:${ballEvent.seq}`;
    if (processedKeys.has(key)) return false;
    markProcessed(key);

    // Bounded queue: drop oldest pending LLM job and emit template instead
    if (queue.length >= maxQueueSize) {
      const dropped = queue.shift();
      void persistAndPublish(
        dropped.matchId,
        dropped.ballEvent,
        templateLine(dropped.ballEvent),
        "template"
      );
    }

    queue.push({ matchId, ballEvent });
    drain();
    return true;
  }

  let unsubscribe = null;

  function attachToBus() {
    if (unsubscribe || !bus || typeof bus.subscribe !== "function") {
      return () => {};
    }

    stopped = false;
    unsubscribe = bus.subscribe((matchId, event) => {
      if (event?.type === "ball") {
        // Fire-and-forget enqueue: never delays simulator or ball broadcast
        enqueue(matchId, event);
      }
    });

    return () => {
      stop();
    };
  }

  function stop() {
    stopped = true;
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
    queue.length = 0;
  }

  function getStats() {
    return {
      active,
      pending: queue.length,
      processed: processedKeys.size,
      concurrency,
      maxQueueSize,
    };
  }

  return {
    enqueue,
    attachToBus,
    stop,
    getStats,
  };
}
