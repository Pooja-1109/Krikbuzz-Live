import { CalendarDays, Home, Radio, Sparkles } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

export function MobileBottomNav() {
  const { pathname, hash, search } = useLocation();
  const isHome = pathname === "/" && !hash;
  const isSchedule = pathname === "/" && hash === "#matches";
  const isAsk = pathname.startsWith("/matches/") && search.includes("tab=ask");
  const isLive = pathname.startsWith("/matches/") && !isAsk;

  const items = [
    { label: "Home", to: "/", icon: Home, active: isHome },
    { label: "Live", to: "/matches/demo", icon: Radio, active: isLive },
    { label: "Schedule", to: "/#matches", icon: CalendarDays, active: isSchedule },
    { label: "AI", to: "/matches/demo?tab=ask", icon: Sparkles, active: isAsk },
  ];

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 border-t border-line bg-canvas/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Mobile quick navigation"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.label}
            to={item.to}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition-colors ${
              item.active ? "text-lime" : "text-ink-muted hover:text-white"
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
