import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-24 text-center space-y-5">
      <p className="font-mono text-xs font-bold tracking-[0.14em] text-coral uppercase">
        404 · Route Not Found
      </p>
      <h1 className="font-broadcast text-5xl sm:text-6xl font-extrabold text-white uppercase">
        Off stump missed
      </h1>
      <p className="mx-auto max-w-md text-sm text-ink-secondary">
        The page you requested does not exist on Krikbuzz Live.
      </p>
      <div className="pt-2">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-lg bg-lime px-5 py-2.5 text-sm font-bold text-canvas uppercase hover:bg-lime-dim transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
      </div>
    </div>
  );
}
