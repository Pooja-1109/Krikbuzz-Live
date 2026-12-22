import { Link } from "react-router-dom";
import { FEATURED_MATCH_ID } from "../services/previewMatches.js";
import { BrandMark } from "./BrandMark.jsx";

export function Footer({ apiHealth }) {
  return (
    <footer className="bg-green-deep text-white pb-20 md:pb-0">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="space-y-2">
            <BrandMark tone="dark" />
            <p className="text-sm text-white/70 max-w-sm">
              Clean cricket scores and match coverage — Stage 1 UI preview.
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-6 text-sm text-white/80">
            <Link to="/" className="hover:text-lime transition-colors">
              Home
            </Link>
            <Link
              to={`/matches/${FEATURED_MATCH_ID}`}
              className="hover:text-lime transition-colors"
            >
              Match Centre
            </Link>
            <Link to="/#matches" className="hover:text-lime transition-colors">
              Matches
            </Link>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-white/70">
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

        <div className="pt-5 border-t border-white/15 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-white/55">
          <p>© {new Date().getFullYear()} Krikbuzz Live · Static Stage 1 preview</p>
          <p>
            Photos via Wikimedia Commons (CC BY-SA 4.0 / Attribution): Shryta234,
            Matthew Bowden, Manas46951, DXR.
          </p>
        </div>
      </div>
    </footer>
  );
}
