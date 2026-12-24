export function LoadingView({ message = "Loading..." }) {
  return (
    <div
      role="status"
      className="rounded-xl bg-surface border border-line px-5 py-8 text-center space-y-3"
    >
      <div className="mx-auto flex max-w-xs flex-col gap-2" aria-hidden="true">
        <div className="h-3 w-3/4 mx-auto rounded-full bg-surface-elevated animate-pulse" />
        <div className="h-3 w-1/2 mx-auto rounded-full bg-surface-elevated animate-pulse" />
      </div>
      <p className="text-sm text-ink-muted">{message}</p>
    </div>
  );
}

export function EmptyView({ title = "Nothing here yet", message }) {
  return (
    <div className="rounded-xl bg-surface border border-line px-5 py-8 text-center space-y-1.5">
      <p className="text-sm font-semibold text-white">{title}</p>
      {message && <p className="text-xs text-ink-muted">{message}</p>}
    </div>
  );
}

export function ErrorView({ message = "Something went wrong.", onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-xl bg-coral-soft border border-coral/35 px-5 py-6 text-center space-y-3"
    >
      <p className="text-sm font-medium text-[#ff9f87]">{message}</p>
      {typeof onRetry === "function" && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md bg-surface-elevated border border-line px-4 py-1.5 text-xs font-semibold text-lime hover:border-lime transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  );
}
