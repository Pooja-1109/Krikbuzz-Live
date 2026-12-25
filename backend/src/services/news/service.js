export const DEFAULT_CRICKET_QUERY =
  '(cricket OR "international cricket" OR "India cricket" OR ICC OR IPL OR "Test cricket" OR "T20 cricket" OR "women\'s cricket")';

export const DEFAULT_NEWS_CACHE_TTL_MS = 1_800_000; // 30 minutes
export const GNEWS_FREE_DAILY_LIMIT = 100;
export const GNEWS_MAX_ARTICLES = 10;

function sanitize(message, apiKey) {
  let text = String(message || "News API request failed");
  if (apiKey && typeof apiKey === "string") {
    text = text.split(apiKey).join("[REDACTED]");
  }
  return text
    .replace(/apikey=[^&\s]+/gi, "apikey=[REDACTED]")
    .replace(/x-api-key[:=]\s*[^\s,;]+/gi, "x-api-key=[REDACTED]");
}

function normalizeArticle(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const url =
    typeof raw.url === "string" && /^https?:\/\//i.test(raw.url)
      ? raw.url.trim()
      : "";
  if (!title || !url) return null;

  const description =
    typeof raw.description === "string" ? raw.description.trim() : "";
  const content =
    typeof raw.content === "string" ? raw.content.trim() : "";
  const image =
    typeof raw.image === "string" && /^https?:\/\//i.test(raw.image)
      ? raw.image.trim()
      : null;
  const sourceName = raw.source?.name
    ? String(raw.source.name).trim()
    : "Unknown source";
  const sourceUrl =
    typeof raw.source?.url === "string" && /^https?:\/\//i.test(raw.source.url)
      ? raw.source.url.trim()
      : null;
  const publishedAt =
    typeof raw.publishedAt === "string" && raw.publishedAt.trim()
      ? raw.publishedAt.trim()
      : null;

  return {
    id: url,
    title,
    description,
    content,
    url,
    image,
    publishedAt,
    source: {
      name: sourceName,
      url: sourceUrl,
    },
  };
}

const CRICKET_TERM_RE =
  /\b(cricket|cricketer|cricketers|ipl|wpl|icc|bcci|ecb|pcb|t20i?|odi|odis|psl|bbl|cpl|sa20|wicket|wickets|innings|batter|batters|batsman|batsmen|bowler|bowlers|bowling|batting|scorecard|ranji|vijay hazare|ashes|champions trophy|test match|test series|test bowling|test cricket|test ranking|test captain|match fee|code of conduct|umpire|lbw|stumped|hat-trick|powerplay|crease|super over|all-rounder|run rate|world test championship|women's cricket|india vs|australia vs|england vs|pakistan vs|south africa vs|new zealand vs|sri lanka vs|west indies vs|bangladesh vs)\b/i;

const NON_CRICKET_URL_RE =
  /\/(movie|movies|movie-review|critic-review|box-office|cinema|film|bollywood|hollywood|entertainment|lifestyle|celebrity|music|recipes?|astrology|horoscope)\b/i;

const NON_CRICKET_TEXT_RE =
  /\b(movie review|film review|critic review|critics rating|relationship drama|box office|star cast|directed by|director:|ott release|trailer|song launch|web series|tv show|bollywood hungama)\b/i;

export function isCricketRelevant(article) {
  if (!article || typeof article !== "object") return false;
  const title = String(article.title || "").trim();
  const description = String(article.description || "").trim();
  const url = String(article.url || "").trim();
  const sourceName = String(article.source?.name || "").trim();
  if (!title || !url) return false;

  const titleHasCricket = CRICKET_TERM_RE.test(title);
  const bodyHasCricket = CRICKET_TERM_RE.test(description);
  const urlHasCricket = /\/(cricket|ipl|wpl|icc)\b/i.test(url);

  // Exclude movie/entertainment reviews unless the headline itself is clearly about cricket
  if (
    !titleHasCricket &&
    (NON_CRICKET_URL_RE.test(url) ||
      NON_CRICKET_TEXT_RE.test(`${title} ${description} ${sourceName}`))
  ) {
    return false;
  }

  // Require at least one genuine cricket signal in title, description, or URL path
  return titleHasCricket || bodyHasCricket || urlHasCricket;
}

function dedupeAndSort(articles) {
  const seenUrls = new Set();
  const seenTitles = new Set();
  const out = [];

  for (const a of articles) {
    if (!a) continue;
    const normTitle = a.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (seenUrls.has(a.url) || (normTitle && seenTitles.has(normTitle))) {
      continue;
    }
    seenUrls.add(a.url);
    if (normTitle) seenTitles.add(normTitle);
    out.push(a);
  }

  out.sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    const safeA = Number.isNaN(ta) ? 0 : ta;
    const safeB = Number.isNaN(tb) ? 0 : tb;
    return safeB - safeA;
  });

  return out;
}

function utcDayKey(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function createNewsService({
  provider = "gnews",
  apiKey = undefined,
  baseUrl = "https://gnews.io/api/v4",
  query = DEFAULT_CRICKET_QUERY,
  lang = "en",
  country = "in",
  max = GNEWS_MAX_ARTICLES,
  cacheTtlMs = DEFAULT_NEWS_CACHE_TTL_MS,
  timeoutMs = 8000,
  fetchImpl = fetch,
  nowFn = () => Date.now(),
} = {}) {
  const cleanKey = typeof apiKey === "string" ? apiKey.trim() : "";
  const isConfigured =
    String(provider || "").trim().toLowerCase() === "gnews" && Boolean(cleanKey);
  const normalizedBase = String(baseUrl || "https://gnews.io/api/v4").replace(
    /\/+$/,
    ""
  );
  const safeMax = Math.max(1, Math.min(GNEWS_MAX_ARTICLES, Number(max) || 10));

  let cache = null;
  let inFlight = null;
  let requestDay = utcDayKey(nowFn());
  let requestsToday = 0;

  function recordProviderRequest() {
    const today = utcDayKey(nowFn());
    if (today !== requestDay) {
      requestDay = today;
      requestsToday = 0;
    }
    requestsToday += 1;
  }

  function currentQuota() {
    const today = utcDayKey(nowFn());
    if (today !== requestDay) {
      requestDay = today;
      requestsToday = 0;
    }
    return {
      requestsToday,
      dailyLimit: GNEWS_FREE_DAILY_LIMIT,
      cacheTtlMs,
      nextRefreshAt: cache ? new Date(cache.expiresAt).toISOString() : null,
    };
  }

  function buildResponse({ articles, lastUpdated, stale = false, error = null }) {
    return {
      provider: isConfigured ? "gnews" : "none",
      configured: isConfigured,
      note: "GNews free plan articles may be delayed up to 12 hours (non-commercial use, 100 requests/day).",
      lastUpdated,
      stale,
      error,
      quota: currentQuota(),
      articles,
    };
  }

  async function fetchFresh() {
    const params = new URLSearchParams({
      q: query,
      lang,
      in: "title,description",
      max: String(safeMax),
      sortby: "publishedAt",
    });
    if (country) {
      params.set("country", country);
    }

    const url = `${normalizedBase}/search?${params.toString()}`;
    recordProviderRequest();

    let res;
    let lastErr;
    for (let attempt = 0; attempt <= 1; attempt += 1) {
      try {
        res = await fetchImpl(url, {
          method: "GET",
          headers: {
            "X-Api-Key": cleanKey,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (res.status >= 500 && attempt === 0) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        break;
      } catch (err) {
        lastErr = err;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        throw lastErr;
      }
    }

    if (res.status === 429) {
      const err = new Error("News API daily request quota reached");
      err.code = "NEWS_API_QUOTA";
      throw err;
    }
    if (res.status === 401 || res.status === 403) {
      const err = new Error("News API key rejected");
      err.code = "NEWS_API_AUTH";
      throw err;
    }
    if (!res.ok) {
      const err = new Error(`News API returned HTTP ${res.status}`);
      err.code = "NEWS_API_ERROR";
      throw err;
    }

    const json = await res.json().catch(() => null);
    if (!json || !Array.isArray(json.articles)) {
      const err = new Error("News API returned an unexpected response");
      err.code = "NEWS_API_INVALID";
      throw err;
    }

    const articles = dedupeAndSort(
      json.articles.map(normalizeArticle).filter(isCricketRelevant)
    );
    const fetchedAt = new Date(nowFn()).toISOString();
    cache = {
      expiresAt: nowFn() + cacheTtlMs,
      payload: null,
    };
    const payload = buildResponse({ articles, lastUpdated: fetchedAt });
    cache.payload = payload;
    return payload;
  }

  async function getCricketNews({ forceRefresh = false } = {}) {
    if (!isConfigured) {
      return buildResponse({
        articles: [],
        lastUpdated: null,
        error: {
          code: "NEWS_API_NOT_CONFIGURED",
          message: "Cricket news provider is not configured.",
        },
      });
    }

    if (!forceRefresh && cache?.payload && nowFn() < cache.expiresAt) {
      return cache.payload;
    }

    if (inFlight) return inFlight;

    inFlight = fetchFresh()
      .catch((err) => {
        console.error("GNews fetch error:", err?.code || err?.name, sanitize(err?.message, cleanKey));
        const errorInfo = {
          code: typeof err?.code === "string" ? err.code : "NEWS_API_ERROR",
          message:
            err?.code === "NEWS_API_QUOTA"
              ? "Daily news request limit reached. Please check back later."
              : "Something went wrong loading cricket news. Please try again.",
        };
        if (cache?.payload) {
          return {
            ...cache.payload,
            stale: true,
            error: errorInfo,
            quota: currentQuota(),
          };
        }
        return buildResponse({
          articles: [],
          lastUpdated: null,
          stale: false,
          error: errorInfo,
        });
      })
      .finally(() => {
        inFlight = null;
      });

    return inFlight;
  }

  return {
    isConfigured,
    getCricketNews,
  };
}
