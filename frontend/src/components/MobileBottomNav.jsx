import { CalendarDays, Home, Radio } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
const LIVE_MATCH_PATH = "/matches/demo";

export function MobileBottomNav() {
  const { pathname, hash } = useLocation();
  const isHome = pathname === "/" && !hash;
  const isMatch = pathname.startsWith("/matches/");
  const isMatches = pathname === "/" && hash === "#matches";

  const items = [
    { label: "Home", to: "/", icon: Home, active: isHome },
    {
      label: "Centre",
      to: LIVE_MATCH_PATH,
      icon: Radio,
      active: isMatch,
    },
    { label: "Matches", to: "/#matches", icon: CalendarDays, active: isMatches },
  ];

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-3 border-t border-rule bg-white md:hidden"
      aria-label="Mobile quick navigation"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.label}
            to={item.to}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition-colors ${
              item.active ? "text-green" : "text-ink-muted"
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={item.active ? 2.4 : 1.8} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
