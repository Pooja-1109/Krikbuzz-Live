import { Clock, Newspaper, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { NewsCard } from "../components/NewsCard.jsx";
import { EmptyView, ErrorView, LoadingView } from "../components/StateViews.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { fetchCricketNews } from "../services/api.js";

export function NewsPage() {
  const { t, locale } = useLanguage();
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
              {t("news.eyebrow")}
            </div>
            <h1 className="font-broadcast text-3xl sm:text-4xl font-extrabold text-white uppercase leading-tight">
              {t("news.title")}
            </h1>
            <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <Clock className="h-3.5 w-3.5 text-amber shrink-0" />
              {t("news.delayNotice")}
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-ink-muted">
            {state.lastUpdated && (
              <span>
                {t("home.updated")}{" "}
                {new Date(state.lastUpdated).toLocaleTimeString(locale, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {state.stale ? ` ${t("home.cached")}` : ""}
              </span>
            )}
            <button
              type="button"
              onClick={() => loadNews()}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 font-semibold text-ink-secondary hover:border-lime hover:text-white transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t("home.refresh")}
            </button>
          </div>
        </header>

        {state.error && state.articles.length > 0 && (
          <p
            role="alert"
            className="rounded-lg border border-amber/30 bg-surface-elevated px-4 py-2.5 text-xs text-amber"
          >
            {t("news.cachedWarning", { msg: state.error.message })}
          </p>
        )}

        {state.loading ? (
          <LoadingView message={t("news.loading")} />
        ) : !state.configured ? (
          <EmptyView
            title={t("news.emptyTitle")}
            message={t("news.emptyNotConfigured")}
          />
        ) : state.error && state.articles.length === 0 ? (
          <ErrorView
            message={state.error.message || t("news.loadError")}
            onRetry={() => loadNews()}
          />
        ) : state.articles.length === 0 ? (
          <EmptyView
            title={t("news.emptyTitle")}
            message={t("news.emptyCheckLater")}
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
