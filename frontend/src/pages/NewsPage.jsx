import { Clock, Newspaper, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { NewsCard } from "../components/NewsCard.jsx";
import { EmptyView, ErrorView, LoadingView } from "../components/StateViews.jsx";
import { fetchCricketNews } from "../services/api.js";

export function NewsPage() {
  const [state, setState] = useState({
    configured: false,
    loading: true,
    articles: [],
    lastUpdated: null,
    stale: false,
    error: null,
  });

  const loadNews = useCallback(async (signal) => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await fetchCricketNews(signal);
      setState({
        configured: Boolean(data?.configured),
        loading: false,
        articles: Array.isArray(data?.articles) ? data.articles : [],
        lastUpdated: data?.lastUpdated || null,
        stale: Boolean(data?.stale),
        error: data?.error || null,
      });
    } catch (err) {
      if (err.name === "AbortError") return;
      setState({
        configured: err.code !== "NEWS_API_NOT_CONFIGURED",
        loading: false,
        articles: [],
        lastUpdated: null,
        stale: false,
        error: { code: err.code, message: err.message },
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadNews(controller.signal);
    return () => controller.abort();
  }, [loadNews]);

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-cyan uppercase">
              <Newspaper className="h-4 w-4" />
              Cricket News
            </div>
            <h1 className="font-broadcast text-3xl sm:text-4xl font-extrabold text-white uppercase leading-tight">
              Latest Publisher Headlines
            </h1>
            <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <Clock className="h-3.5 w-3.5 text-amber shrink-0" />
              Source: GNews free plan · Articles may be delayed up to 12 hours (not breaking news).
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-ink-muted">
            {state.lastUpdated && (
              <span>
                Updated{" "}
                {new Date(state.lastUpdated).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {state.stale ? " (cached)" : ""}
              </span>
            )}
            <button
              type="button"
              onClick={() => loadNews()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 font-semibold text-ink-secondary hover:border-lime hover:text-white transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </header>

        {state.error && state.articles.length > 0 && (
          <p
            role="alert"
            className="rounded-lg border border-amber/30 bg-surface-elevated px-4 py-2.5 text-xs text-amber"
          >
            Showing cached headlines — {state.error.message}
          </p>
        )}

        {state.loading ? (
          <LoadingView message="Loading cricket news..." />
        ) : !state.configured ? (
          <EmptyView
            title="No cricket news available right now."
            message="Real publisher headlines will appear here once a cricket news feed is connected."
          />
        ) : state.error && state.articles.length === 0 ? (
          <ErrorView
            message={state.error.message || "Unable to load cricket news right now."}
            onRetry={() => loadNews()}
          />
        ) : state.articles.length === 0 ? (
          <EmptyView
            title="No cricket news available right now."
            message="Check back later for newly published headlines from cricket sources."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {state.articles.map((article) => (
              <NewsCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
