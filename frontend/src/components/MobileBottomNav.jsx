import { CalendarDays, Home, Newspaper, PlayCircle, Radio, Trophy } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const isLive = pathname === "/live" || pathname.startsWith("/live/");
  const isDemo = pathname === "/demo" || pathname.startsWith("/matches/");
  const isUpcoming = pathname === "/upcoming";
  const isResults = pathname === "/results";
  const isNews = pathname === "/news";

  const items = [
    { label: "Home", to: "/", icon: Home, active: isHome },
    { label: "Live", to: "/live", icon: Radio, active: isLive },
    { label: "Demo", to: "/demo", icon: PlayCircle, active: isDemo },
    { label: "Upcoming", to: "/upcoming", icon: CalendarDays, active: isUpcoming },
    { label: "Results", to: "/results", icon: Trophy, active: isResults },
    { label: "News", to: "/news", icon: Newspaper, active: isNews },
  ];

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-6 border-t border-purple/25 bg-[#091328]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Mobile quick navigation"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[10px] font-semibold transition-colors ${
              item.active ? "text-lime" : "text-ink-muted hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={item.active ? 2.4 : 1.8} />
            <span className="truncate max-w-full">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
