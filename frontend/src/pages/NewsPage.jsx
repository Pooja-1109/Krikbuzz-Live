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

  const topStory = state.articles[0] || null;
  const gridStories = state.articles.slice(1);

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <header className="relative overflow-hidden rounded-3xl border border-cyan/25 bg-gradient-to-r from-[#0e2040] via-[#13264d] to-[#1a1844] p-6 sm:p-8 shadow-[0_16px_40px_rgba(3,9,20,0.48)]">
          <div className="pointer-events-none absolute -right-12 -bottom-12 h-44 w-44 rounded-full bg-cyan/20 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-cyan/15 border border-cyan/35 px-3 py-1 font-mono text-[11px] font-bold text-cyan uppercase">
                <Newspaper className="h-3.5 w-3.5" />
                {t("news.eyebrow")}
              </div>
              <h1 className="font-broadcast text-3xl sm:text-5xl font-extrabold text-white uppercase leading-none">
                {t("news.title")}
              </h1>
              <p className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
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
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-4 py-1.5 font-sans font-semibold text-white hover:border-cyan hover:text-cyan transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t("home.refresh")}
              </button>
            </div>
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
          <div className="space-y-6">
            {topStory && <NewsCard article={topStory} variant="dark" featured />}
            {gridStories.length > 0 && (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {gridStories.map((article) => (
                  <NewsCard key={article.id} article={article} variant="dark" />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
