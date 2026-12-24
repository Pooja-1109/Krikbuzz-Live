import { LogOut, Menu, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { PREVIEW_MATCHES } from "../services/previewMatches.js";
import { BrandMark } from "./BrandMark.jsx";

const SEARCH_ITEMS = [
  { id: "demo", title: "India vs Australia (Live Demo Simulator)", to: "/matches/demo", badge: "LIVE" },
  ...PREVIEW_MATCHES.map((m) => ({
    id: m.id,
    title: `${m.series} · ${m.title}`,
    to: `/#matches`,
    badge: m.scope.toUpperCase(),
  })),
];

export function Navbar({ apiHealth }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { user, logout } = useAuth();
  const searchInputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const filtered = query.trim()
    ? SEARCH_ITEMS.filter((item) =>
        item.title.toLowerCase().includes(query.trim().toLowerCase())
      )
    : SEARCH_ITEMS.slice(0, 4);

  function handleSearchSelect(to) {
    setSearchOpen(false);
    setQuery("");
    navigate(to);
  }

  const navLinkClass = ({ isActive }) =>
    `whitespace-nowrap text-sm font-medium transition-colors ${
      isActive ? "text-lime" : "text-ink-secondary hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="Krikbuzz Live home"
          onClick={() => setMenuOpen(false)}
          className="shrink-0"
        >
          <BrandMark />
        </Link>

        {/* Desktop & Tablet Primary Navigation */}
        <nav
          className="hidden md:flex items-center gap-4 lg:gap-6 shrink-0"
          aria-label="Primary"
        >
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/matches/demo" className={navLinkClass}>
            Live Scores
          </NavLink>
          <Link
            to="/#matches"
            className="whitespace-nowrap text-sm font-medium text-ink-secondary transition-colors hover:text-white"
          >
            Schedule
          </Link>
          <Link
            to="/#news"
            className="hidden lg:inline whitespace-nowrap text-sm font-medium text-ink-secondary transition-colors hover:text-white"
          >
            News
          </Link>
          <Link
            to="/matches/demo?tab=ask"
            className="hidden lg:inline whitespace-nowrap text-sm font-medium text-cyan transition-colors hover:text-white"
          >
            AI Match Centre
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Search matches"
            aria-expanded={searchOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-secondary transition-colors hover:border-cyan hover:text-white"
          >
            <Search className="h-4 w-4" />
          </button>

          <span
            className="hidden xl:inline-flex items-center gap-1.5 whitespace-nowrap font-mono text-[11px] text-ink-muted"
            title="Live status from GET /api/health"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiHealth.status === "ok"
                  ? "bg-lime"
                  : apiHealth.status === "checking"
                    ? "bg-amber"
                    : "bg-coral"
              }`}
              aria-hidden="true"
            />
            {apiHealth.label}
          </span>

          {user ? (
            <div className="flex items-center gap-2.5 pl-2.5 border-l border-line">
              <span className="text-xs font-semibold text-white max-w-[110px] truncate">
                {user.name}
              </span>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:border-coral hover:text-white transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-2.5 border-l border-line">
              <Link
                to="/login"
                className="whitespace-nowrap px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:text-white transition-colors"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="whitespace-nowrap rounded-lg bg-lime px-3.5 py-1.5 text-xs font-bold text-canvas hover:bg-lime-dim transition-colors"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Actions */}
        <div className="flex items-center gap-1.5 md:hidden">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              setMenuOpen(false);
            }}
            aria-label="Search matches"
            aria-expanded={searchOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-secondary hover:bg-surface hover:text-white"
          >
            <Search className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setSearchOpen(false);
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-white hover:bg-surface"
            aria-expanded={menuOpen}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Inline Search Dropdown */}
      {searchOpen && (
        <div className="border-t border-line bg-surface animate-fade-in">
          <div className="mx-auto max-w-2xl px-4 py-3 space-y-2">
            <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2">
              <Search className="h-4 w-4 text-ink-muted shrink-0" />
              <label htmlFor="nav-match-search" className="sr-only">
                Search matches or tournaments
              </label>
              <input
                id="nav-match-search"
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search teams, series, or live match..."
                className="flex-1 bg-transparent text-sm text-white placeholder:text-ink-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="text-ink-muted hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="divide-y divide-line rounded-lg border border-line bg-canvas overflow-hidden">
              {filtered.length === 0 ? (
                <li className="px-3.5 py-3 text-xs text-ink-muted">
                  No matches found for “{query}”.
                </li>
              ) : (
                filtered.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSearchSelect(item.to)}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs text-ink-secondary hover:bg-surface-elevated hover:text-white transition-colors"
                    >
                      <span className="truncate">{item.title}</span>
                      <span
                        className={`shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          item.badge === "LIVE"
                            ? "bg-lime text-canvas"
                            : "bg-surface-elevated text-cyan"
                        }`}
                      >
                        {item.badge}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}

      {/* Mobile Drawer */}
      {menuOpen && (
        <nav
          className="border-t border-line bg-surface px-4 py-3 flex flex-col gap-1 md:hidden animate-fade-in"
          aria-label="Mobile navigation"
        >
          <NavLink
            to="/"
            end
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              `rounded-lg px-3 py-2.5 text-sm font-medium ${
                isActive ? "bg-surface-elevated text-lime" : "text-ink-secondary"
              }`
            }
          >
            Home
          </NavLink>
          <NavLink
            to="/matches/demo"
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              `rounded-lg px-3 py-2.5 text-sm font-medium ${
                isActive ? "bg-surface-elevated text-lime" : "text-ink-secondary"
              }`
            }
          >
            Live Scores
          </NavLink>
          <Link
            to="/#matches"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink-secondary"
          >
            Schedule
          </Link>
          <Link
            to="/#news"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink-secondary"
          >
            News &amp; Editorial
          </Link>
          <Link
            to="/matches/demo?tab=ask"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg px-3 py-2.5 text-sm font-medium text-cyan"
          >
            AI Match Centre
          </Link>

          <div className="mt-2 pt-2.5 border-t border-line flex items-center justify-between gap-2 px-3 py-1">
            {user ? (
              <>
                <span className="text-xs font-semibold text-white truncate">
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
                  className="rounded-lg bg-lime px-3.5 py-1.5 text-xs font-bold text-canvas"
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
