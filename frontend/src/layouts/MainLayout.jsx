import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Footer } from "../components/Footer.jsx";
import { MobileBottomNav } from "../components/MobileBottomNav.jsx";
import { Navbar } from "../components/Navbar.jsx";
import { OfflineBanner } from "../components/OfflineBanner.jsx";

export function MainLayout() {
  const { pathname, hash } = useLocation();
  const isHome = pathname === "/";

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);

  return (
    <div
      className={`flex flex-col bg-canvas text-ink ${
        isHome ? "h-[100dvh] overflow-hidden" : "min-h-screen"
      }`}
    >
      <Navbar />
      <OfflineBanner isHome={isHome} />
      <main className={`flex-1 ${isHome ? "min-h-0 overflow-hidden" : ""}`}>
        <Outlet />
      </main>
      {!isHome && <Footer />}
      <MobileBottomNav />
    </div>
  );
}
