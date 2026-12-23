import { LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { FEATURED_MATCH_ID } from "../services/previewMatches.js";
import { BrandMark } from "./BrandMark.jsx";

export function Navbar({ apiHealth }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();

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

        <div className="hidden md:flex items-center gap-4">
          <span
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-muted"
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

          {user ? (
            <div className="flex items-center gap-2.5 pl-3 border-l border-rule">
              <span className="text-xs font-semibold text-green-deep max-w-[120px] truncate">
                {user.name}
              </span>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 rounded-md border border-rule px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:border-green hover:text-green"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-3 border-l border-rule">
              <Link
                to="/login"
                className="px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:text-green"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-md bg-green px-3 py-1.5 text-xs font-bold text-lime hover:bg-green-deep transition-colors"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>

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

          <div className="mt-2 pt-2 border-t border-rule flex items-center justify-between gap-2 px-3 py-1">
            {user ? (
              <>
                <span className="text-xs font-semibold text-green-deep truncate">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                  }}
                  className="text-xs font-semibold text-coral"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="text-xs font-semibold text-ink-secondary"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-md bg-green px-3 py-1.5 text-xs font-bold text-lime"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
