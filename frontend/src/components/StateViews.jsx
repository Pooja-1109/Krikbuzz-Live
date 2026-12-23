export function LoadingView({ message = "Loading..." }) {
  return (
    <div
      role="status"
      className="rounded-xl bg-white border border-rule px-5 py-8 text-center text-sm text-ink-muted"
    >
      {message}
    </div>
  );
}

export function EmptyView({ title = "Nothing here yet", message }) {
  return (
    <div className="rounded-xl bg-white border border-rule px-5 py-8 text-center space-y-1">
      <p className="text-sm font-semibold text-ink">{title}</p>
      {message && <p className="text-xs text-ink-muted">{message}</p>}
    </div>
  );
}

export function ErrorView({ message = "Something went wrong.", onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-xl bg-coral-soft/60 border border-coral/30 px-5 py-6 text-center space-y-3"
    >
      <p className="text-sm font-medium text-[#b83f12]">{message}</p>
      {typeof onRetry === "function" && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md bg-white border border-rule px-3.5 py-1.5 text-xs font-semibold text-green hover:border-green"
        >
          Retry
        </button>
      )}
    </div>
  );
}
