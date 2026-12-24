import { Link } from "react-router-dom";
import { BrandMark } from "./BrandMark.jsx";

export function Footer({ apiHealth }) {
  return (
    <footer className="border-t border-line bg-surface text-white pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="space-y-2">
            <BrandMark />
            <p className="text-sm text-ink-muted max-w-sm">
              Real-time cricket match centre powered by native WebSockets,
              over predictions, fan chat, and grounded match insights.
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-5 text-sm text-ink-secondary">
            <Link to="/" className="hover:text-lime transition-colors">
              Home
            </Link>
            <Link to="/matches/demo" className="hover:text-lime transition-colors">
              Live Scores
            </Link>
            <Link to="/#matches" className="hover:text-lime transition-colors">
              Schedule
            </Link>
            <Link to="/#news" className="hover:text-lime transition-colors">
              News
            </Link>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
              <span
                className={`h-2 w-2 rounded-full ${
                  apiHealth.status === "ok"
                    ? "bg-lime"
                    : apiHealth.status === "checking"
                      ? "bg-amber"
                      : "bg-coral"
                }`}
              />
              {apiHealth.label}
            </span>
          </nav>
        </div>

        <div className="pt-5 border-t border-line flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 text-xs text-ink-muted">
          <p>
            © {new Date().getFullYear()} Krikbuzz Live · Demo simulator feed (not
            real-world official match data)
          </p>
          <p>
            Photos via Wikimedia Commons (CC0 / CC BY-SA 4.0 / Attribution):
            Panthus, Shryta234, Manas46951, DXR, Matthew Bowden.
          </p>
        </div>
      </div>
    </footer>
  );
}
