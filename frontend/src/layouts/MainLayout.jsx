import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Footer } from "../components/Footer.jsx";
import { MobileBottomNav } from "../components/MobileBottomNav.jsx";
import { Navbar } from "../components/Navbar.jsx";
import { useBackendHealth } from "../hooks/useBackendHealth.js";

export function MainLayout() {
  const apiHealth = useBackendHealth();
  const { pathname, hash } = useLocation();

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
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <Navbar apiHealth={apiHealth} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer apiHealth={apiHealth} />
      <MobileBottomNav />
    </div>
  );
}
