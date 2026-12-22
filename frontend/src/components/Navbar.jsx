import { Menu, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { FEATURED_MATCH_ID } from "../services/previewMatches.js";
import { BrandMark } from "./BrandMark.jsx";

export function Navbar({ apiHealth }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="Krikbuzz Live home"
          onClick={() => setMenuOpen(false)}
          className="shrink-0"
        >
          <BrandMark />
        </Link>

        {/* Clean minimal navigation */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `text-sm font-semibold transition-colors ${
                isActive ? "text-green" : "text-ink-secondary hover:text-green"
              }`
            }
          >
            Home
          </NavLink>
          <NavLink
            to={`/matches/${FEATURED_MATCH_ID}`}
            className={({ isActive }) =>
              `text-sm font-semibold transition-colors ${
                isActive ? "text-green" : "text-ink-secondary hover:text-green"
              }`
            }
          >
            Match Centre
          </NavLink>
          <Link
            to="/#matches"
            className="text-sm font-semibold text-ink-secondary transition-colors hover:text-green"
          >
            Matches
          </Link>
        </nav>

        <span
          className="hidden md:inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-muted"
          title="Live status from GET /api/health"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              apiHealth.status === "ok"
                ? "bg-green"
                : apiHealth.status === "checking"
                  ? "bg-amber"
                  : "bg-coral"
            }`}
            aria-hidden="true"
          />
          {apiHealth.label}
        </span>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-green-deep hover:bg-cream md:hidden"
          aria-expanded={menuOpen}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <nav
          className="border-t border-rule bg-white px-4 py-3 flex flex-col gap-1 md:hidden"
          aria-label="Mobile navigation"
        >
          <NavLink
            to="/"
            end
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              `rounded-md px-3 py-2.5 text-sm font-semibold ${
                isActive ? "bg-green-soft text-green" : "text-ink-secondary"
              }`
            }
          >
            Home
          </NavLink>
          <NavLink
            to={`/matches/${FEATURED_MATCH_ID}`}
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              `rounded-md px-3 py-2.5 text-sm font-semibold ${
                isActive ? "bg-green-soft text-green" : "text-ink-secondary"
              }`
            }
          >
            Match Centre
          </NavLink>
          <Link
            to="/#matches"
            onClick={() => setMenuOpen(false)}
            className="rounded-md px-3 py-2.5 text-sm font-semibold text-ink-secondary"
          >
            Upcoming &amp; Recent
          </Link>
        </nav>
      )}
    </header>
  );
}
