import { useLanguage } from "../context/LanguageContext.jsx";

export function LoadingView({ message }) {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      className="rounded-xl bg-surface border border-line px-5 py-8 text-center space-y-3"
    >
      <div className="mx-auto flex max-w-xs flex-col gap-2" aria-hidden="true">
        <div className="h-3 w-3/4 mx-auto rounded-full bg-surface-elevated animate-pulse" />
        <div className="h-3 w-1/2 mx-auto rounded-full bg-surface-elevated animate-pulse" />
      </div>
      <p className="text-sm text-ink-muted">{message || t("states.loading")}</p>
    </div>
  );
}

export function EmptyView({ title, message, action = null }) {
  const { t } = useLanguage();
  return (
    <div className="rounded-xl bg-surface border border-line px-5 py-8 text-center space-y-2">
      <p className="text-sm font-semibold text-white">{title || t("states.empty")}</p>
      {message && <p className="text-xs text-ink-muted max-w-md mx-auto">{message}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function ErrorView({ message, onRetry }) {
  const { t } = useLanguage();
  return (
    <div
      role="alert"
      className="rounded-xl bg-coral-soft border border-coral/35 px-5 py-6 text-center space-y-3"
    >
      <p className="text-sm font-medium text-[#ff9f87]">{message || t("states.error")}</p>
      {typeof onRetry === "function" && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md bg-surface-elevated border border-line px-4 py-1.5 text-xs font-semibold text-lime hover:border-lime transition-colors"
        >
          {t("home.retry")}
        </button>
      )}
    </div>
  );
}
