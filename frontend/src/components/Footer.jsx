import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext.jsx";
import { BrandMark } from "./BrandMark.jsx";

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-cyan/15 bg-gradient-to-r from-[#0b182c] via-[#0f213b] to-[#0b182c] text-white pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-4">
          <BrandMark />
          <span className="text-xs text-ink-muted">
            © {new Date().getFullYear()} Krikbuzz Live
          </span>
        </div>

        <nav
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-secondary"
          aria-label="Footer"
        >
          <Link to="/#live" className="hover:text-lime transition-colors">
            {t("nav.live")}
          </Link>
          <Link to="/#upcoming" className="hover:text-lime transition-colors">
            {t("nav.schedule")}
          </Link>
          <Link to="/#results" className="hover:text-lime transition-colors">
            {t("nav.results")}
          </Link>
          <Link to="/#insights" className="hover:text-lime transition-colors">
            {t("nav.insights")}
          </Link>
          <Link to="/news" className="hover:text-lime transition-colors">
            {t("nav.news")}
          </Link>
          <Link
            to="/credits"
            className="text-cyan hover:text-lime transition-colors"
          >
            {t("nav.credits")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
