import {
  CalendarDays,
  Home,
  LogOut,
  Menu,
  Newspaper,
  Radio,
  Search,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchRealCricketMatches } from "../services/api.js";
import { BrandMark } from "./BrandMark.jsx";

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: Home, matchHash: "" },
  { to: "/#live", label: "Live", icon: Radio, matchHash: "#live" },
  { to: "/#upcoming", label: "Schedule", icon: CalendarDays, matchHash: "#upcoming" },
  { to: "/#results", label: "Results", icon: Trophy, matchHash: "#results", desktopOnly: true },
  { to: "/#insights", label: "Insights", icon: Sparkles, matchHash: "#insights", desktopOnly: true },
  { to: "/news", label: "News", icon: Newspaper, route: "/news" },
];

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchPool, setSearchPool] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const { user, logout } = useAuth();
  const searchInputRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
    if (searchPool.length > 0) return;

    const controller = new AbortController();
    setSearchLoading(true);
    fetchRealCricketMatches(controller.signal)
      .then((res) => {
        if (Array.isArray(res?.matches)) {
          setSearchPool(res.matches);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setSearchLoading(false);
      });
    return () => controller.abort();
  }, [searchOpen, searchPool.length]);

  const filtered = query.trim()
    ? searchPool.filter((m) =>
        `${m.name} ${m.venue || ""} ${(m.teams || []).join(" ")}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      )
    : searchPool.slice(0, 6);

  function handleSearchSelect(matchId) {
    setSearchOpen(false);
    setQuery("");
    navigate(`/live/${encodeURIComponent(matchId)}`);
  }

  function isItemActive(item) {
    if (item.route) return location.pathname === item.route;
    if (location.pathname !== "/") return false;
    return location.hash === item.matchHash;
  }

  const pillClass = (active) =>
    `items-center gap-1 lg:gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] lg:px-3 lg:text-xs font-semibold transition-all duration-200 ${
      active
        ? "bg-lime/15 text-lime border border-lime/35 shadow-[0_0_14px_rgba(182,240,66,0.12)]"
        : "border border-transparent text-ink-secondary hover:bg-white/5 hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-cyan/15 bg-gradient-to-r from-[#0b182c]/95 via-[#10233f]/95 to-[#0b182c]/95 backdrop-blur-md shadow-[0_6px_28px_rgba(3,10,22,0.5)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="Krikbuzz Live home"
          onClick={() => setMenuOpen(false)}
          className="shrink-0 transition-opacity hover:opacity-90"
        >
          <BrandMark />
        </Link>

        {/* Pill Navigation Group */}
        <nav
          className="hidden md:flex items-center gap-1 rounded-full border border-white/10 bg-[#081326]/65 p-1 shadow-inner"
          aria-label="Primary"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);
            const hideTablet = item.desktopOnly ? "hidden lg:inline-flex" : "inline-flex";
            return item.route ? (
              <NavLink
                key={item.label}
                to={item.to}
                className={`${hideTablet} ${pillClass(active)}`}
              >
                <Icon className="hidden lg:block h-3.5 w-3.5" />
                {item.label}
              </NavLink>
            ) : (
              <Link
                key={item.label}
                to={item.to}
                className={`${hideTablet} ${pillClass(active)}`}
              >
                <Icon className="hidden lg:block h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="hidden md:flex items-center gap-1.5 lg:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Search matches"
            aria-expanded={searchOpen}
            className={`inline-flex h-8 w-8 lg:h-9 lg:w-9 items-center justify-center rounded-full border transition-all ${
              searchOpen
                ? "border-cyan bg-cyan/15 text-cyan"
                : "border-white/12 bg-[#081326]/70 text-ink-secondary hover:border-cyan/60 hover:text-white"
            }`}
          >
            <Search className="h-4 w-4" />
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 lg:gap-2 pl-2 lg:pl-2.5 border-l border-white/10">
              <span className="rounded-full bg-surface-elevated border border-white/10 px-2.5 py-1 text-xs font-semibold text-white max-w-[96px] lg:max-w-[120px] truncate">
                {user.name}
              </span>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/12 bg-[#081326]/70 px-2.5 lg:px-3 py-1.5 text-[11px] lg:text-xs font-semibold text-ink-secondary hover:border-coral hover:text-white transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 lg:gap-2 pl-2 lg:pl-2.5 border-l border-white/10">
              <Link
                to="/login"
                className="whitespace-nowrap rounded-full border border-white/12 bg-[#081326]/60 px-2.5 lg:px-3.5 py-1.5 text-[11px] lg:text-xs font-semibold text-ink-secondary hover:border-cyan/50 hover:text-white transition-colors"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="whitespace-nowrap rounded-full bg-lime px-3 lg:px-4 py-1.5 text-[11px] lg:text-xs font-bold text-canvas shadow-[0_4px_14px_rgba(182,240,66,0.25)] hover:bg-lime-dim hover:-translate-y-px transition-all"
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#081326]/60 text-ink-secondary hover:border-cyan hover:text-white transition-colors"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setSearchOpen(false);
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#081326]/60 text-white hover:border-lime transition-colors"
            aria-expanded={menuOpen}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Inline Real-Match Search Dropdown */}
      {searchOpen && (
        <div className="border-t border-white/10 bg-[#0c1a30]/98 animate-fade-in">
          <div className="mx-auto max-w-2xl px-4 py-3 space-y-2">
            <div className="flex items-center gap-2 rounded-full border border-cyan/30 bg-[#071121] px-4 py-2">
              <Search className="h-4 w-4 text-cyan shrink-0" />
              <label htmlFor="nav-match-search" className="sr-only">
                Search cricket matches
              </label>
              <input
                id="nav-match-search"
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search teams, venues, or series..."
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
            <ul className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#071121] overflow-hidden">
              {searchLoading ? (
                <li className="px-4 py-3 text-xs text-ink-muted">
                  Loading matches...
                </li>
              ) : filtered.length === 0 ? (
                <li className="px-4 py-3 text-xs text-ink-muted">
                  {query.trim()
                    ? `No matches found for “${query}”.`
                    : "No matches available to search right now."}
                </li>
              ) : (
                filtered.slice(0, 8).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSearchSelect(item.id)}
                      className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs text-ink-secondary hover:bg-surface-elevated hover:text-white transition-colors"
                    >
                      <span className="truncate">{item.name}</span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          item.classification === "LIVE"
                            ? "bg-lime text-canvas"
                            : "bg-cyan/15 text-cyan"
                        }`}
                      >
                        {item.classification}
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
          className="border-t border-white/10 bg-[#0c1a30]/98 px-4 py-3 flex flex-col gap-1 md:hidden animate-fade-in"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);
            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-lime/15 text-lime border border-lime/30"
                    : "text-ink-secondary hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}

          <div className="mt-2 pt-3 border-t border-white/10 flex items-center justify-between gap-2 px-2">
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
                  className="rounded-full border border-white/15 px-4 py-1.5 text-xs font-semibold text-ink-secondary"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full bg-lime px-4 py-1.5 text-xs font-bold text-canvas"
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
