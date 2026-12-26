import * as webpush from "web-push";

const MAX_SENT_KEYS = 500;
const EXPIRED_STATUS_CODES = new Set([404, 410]);

export function formatDismissalText(kind) {
  if (!kind) return "out";
  return String(kind).replace(/_/g, " ").trim().toLowerCase();
}

export function buildBallWicketPayload(matchId, event) {
  if (!event || event.type !== "ball" || !event.wicket) return null;

  const sb = event.scoreboard || null;
  const matchName =
    sb?.teamA && sb?.teamB
      ? `${sb.teamA} vs ${sb.teamB}`
      : matchId === "demo"
        ? "India vs Australia (Demo)"
        : String(matchId);
  const battingTeam = sb?.battingTeam || null;
  const playerOut = event.wicket.playerOut || event.batter || null;
  const dismissal = formatDismissalText(event.wicket.kind);
  const scoreText =
    sb && Number.isFinite(sb.runs) && Number.isFinite(sb.wickets)
      ? `${sb.runs}/${sb.wickets}${sb.overs ? ` (${sb.overs} ov)` : ""}`
      : null;

  const title = battingTeam
    ? `WICKET! ${battingTeam} — ${matchName}`
    : `WICKET! ${matchName}`;

  const parts = [];
  if (playerOut) parts.push(`${playerOut} (${dismissal})`);
  else parts.push(`Wicket fell (${dismissal})`);
  if (event.bowler) parts.push(`b ${event.bowler}`);
  if (scoreText) parts.push(`Score: ${scoreText}`);
  const body = parts.join(" · ");

  const cycle = event.cycle ?? sb?.cycle ?? 1;
  const seq = event.seq ?? sb?.lastSeq ?? 0;
  const dedupeKey = `ball:${matchId}:${cycle}:${seq}`;
  const targetUrl =
    matchId === "demo"
      ? "/demo"
      : `/matches/${encodeURIComponent(matchId)}`;

  return {
    dedupeKey,
    matchId: String(matchId),
    notification: {
      title,
      body,
      tag: `wicket-${matchId}-${cycle}-${seq}`,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      renotify: false,
      data: {
        url: targetUrl,
        matchId: String(matchId),
        matchName,
        battingTeam,
        playerOut,
        score: scoreText,
        seq,
        cycle,
      },
    },
  };
}

function extractBattingTeamFromInning(inningLabel = "") {
  return String(inningLabel || "")
    .replace(/\s+inning\s*\d*$/i, "")
    .trim();
}

export function createPushService({
  repos = null,
  bus = null,
  vapidPublicKey = undefined,
  vapidPrivateKey = undefined,
  vapidSubject = "mailto:alerts@krikbuzz.live",
  webPushClient = webpush,
} = {}) {
  let configured = Boolean(vapidPublicKey && vapidPrivateKey);
  if (configured && typeof webPushClient.setVapidDetails === "function") {
    try {
      webPushClient.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    } catch (err) {
      configured = false;
      console.warn(
        "[push] Invalid VAPID configuration — push notifications disabled:",
        err?.message || "invalid key"
      );
    }
  }

  const sentKeys = new Set();
  const sentOrder = [];
  let hasInitialRealSnapshot = false;
  const previousRealWickets = new Map();

  function rememberKey(key) {
    if (sentKeys.has(key)) return false;
    sentKeys.add(key);
    sentOrder.push(key);
    while (sentOrder.length > MAX_SENT_KEYS) {
      const oldest = sentOrder.shift();
      sentKeys.delete(oldest);
    }
    return true;
  }

  function isConfigured() {
    return configured;
  }

  function getPublicKey() {
    return {
      configured,
      publicKey: configured ? vapidPublicKey : null,
    };
  }

  async function subscribe({ matchId = "all", endpoint, keys }) {
    if (!repos?.pushSubscriptions) {
      throw new Error("Push subscription repository is unavailable");
    }
    return repos.pushSubscriptions.upsert({ matchId, endpoint, keys });
  }

  async function unsubscribe(endpoint) {
    if (!repos?.pushSubscriptions) {
      throw new Error("Push subscription repository is unavailable");
    }
    return repos.pushSubscriptions.deleteByEndpoint(endpoint);
  }

  async function sendToSubscriptions(matchId, notificationPayload) {
    if (!configured || !repos?.pushSubscriptions) {
      return { sent: 0, failed: 0, removed: 0, skipped: true };
    }

    const subscriptions = await repos.pushSubscriptions.listForMatch(matchId);
    if (!subscriptions || subscriptions.length === 0) {
      return { sent: 0, failed: 0, removed: 0, skipped: false };
    }

    const body = JSON.stringify(notificationPayload);
    const results = await Promise.allSettled(
      subscriptions.map((sub) =>
        webPushClient
          .sendNotification(
            {
              endpoint: sub.endpoint,
              keys: sub.keys,
            },
            body,
            { TTL: 60 }
          )
          .then(() => ({ ok: true, endpoint: sub.endpoint }))
          .catch((err) => ({ ok: false, endpoint: sub.endpoint, err }))
      )
    );

    let sent = 0;
    let failed = 0;
    let removed = 0;

    for (const outcome of results) {
      if (outcome.status !== "fulfilled") {
        failed += 1;
        continue;
      }
      const res = outcome.value;
      if (res.ok) {
        sent += 1;
      } else {
        failed += 1;
        const code = res.err?.statusCode;
        if (EXPIRED_STATUS_CODES.has(code)) {
          await repos.pushSubscriptions
            .deleteByEndpoint(res.endpoint)
            .catch(() => {});
          removed += 1;
        }
      }
    }

    console.log(
      `[push] Wicket alert dispatched (match=${matchId}, sent=${sent}, failed=${failed}, removed=${removed})`
    );
    return { sent, failed, removed, skipped: false };
  }

  async function notifyWicket(matchId, event) {
    const built = buildBallWicketPayload(matchId, event);
    if (!built) return { ignored: true, reason: "not_wicket" };
    if (!rememberKey(built.dedupeKey)) {
      return { ignored: true, reason: "duplicate" };
    }
    const result = await sendToSubscriptions(built.matchId, built.notification);
    return { ignored: false, dedupeKey: built.dedupeKey, ...result };
  }

  async function handleRealMatchesUpdate(event) {
    if (!event || !Array.isArray(event.matches) || event.stale) return [];
    const results = [];

    // Record baseline on first snapshot so we never fire false wicket alerts on server boot
    if (!hasInitialRealSnapshot) {
      hasInitialRealSnapshot = true;
      for (const m of event.matches) {
        if (!m?.id || !Array.isArray(m.scores)) continue;
        for (const sc of m.scores) {
          if (sc?.inning && Number.isFinite(Number(sc.wickets))) {
            previousRealWickets.set(`${m.id}:${sc.inning}`, Number(sc.wickets));
          }
        }
      }
      return results;
    }

    for (const m of event.matches) {
      if (!m?.id || m.classification !== "LIVE" || !Array.isArray(m.scores)) {
        continue;
      }
      for (const sc of m.scores) {
        if (!sc?.inning || !Number.isFinite(Number(sc.wickets))) continue;
        const currentWickets = Number(sc.wickets);
        const stateKey = `${m.id}:${sc.inning}`;
        const prevWickets = previousRealWickets.get(stateKey);
        previousRealWickets.set(stateKey, currentWickets);

        if (prevWickets === undefined || currentWickets <= prevWickets) continue;

        const dedupeKey = `real:${m.id}:${sc.inning}:${currentWickets}`;
        if (!rememberKey(dedupeKey)) continue;

        const battingTeam = extractBattingTeamFromInning(sc.inning);
        const scoreText = Number.isFinite(Number(sc.runs))
          ? `${sc.runs}/${currentWickets}${sc.overs != null ? ` (${sc.overs} ov)` : ""}`
          : `${currentWickets} wicket(s)`;
        const matchName = m.name || m.teams?.join(" vs ") || "Live Cricket Match";

        const notification = {
          title: battingTeam
            ? `WICKET! ${battingTeam} — ${matchName}`
            : `WICKET! ${matchName}`,
          body: `Wicket fallen · Score: ${scoreText}`,
          tag: `wicket-${m.id}-${currentWickets}`,
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          renotify: false,
          data: {
            url: `/live/${encodeURIComponent(m.id)}`,
            matchId: String(m.id),
            matchName,
            battingTeam: battingTeam || null,
            playerOut: null,
            score: scoreText,
          },
        };

        const outcome = await sendToSubscriptions(m.id, notification);
        results.push({ matchId: m.id, dedupeKey, ...outcome });
      }
    }

    return results;
  }

  function attachToBus() {
    if (!bus || typeof bus.subscribe !== "function") return () => {};
    return bus.subscribe((matchId, event) => {
      if (event?.type === "ball" && event.wicket) {
        // Non-blocking fire-and-forget — never slows down live score delivery
        void notifyWicket(matchId, event).catch((err) => {
          console.warn("[push] wicket alert failed:", err?.message || err);
        });
      } else if (event?.type === "real_matches_update") {
        void handleRealMatchesUpdate(event).catch((err) => {
          console.warn("[push] real match wicket alert failed:", err?.message || err);
        });
      }
    });
  }

  return {
    isConfigured,
    getPublicKey,
    subscribe,
    unsubscribe,
    notifyWicket,
    handleRealMatchesUpdate,
    attachToBus,
  };
}
