import { ArrowLeft, Camera, Database } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext.jsx";

const PHOTO_CREDITS = [
  { file: "hero-action.webp", subject: "The Gabba international cricket match", author: "Panthus", license: "CC0" },
  { file: "hero-stadium.webp", subject: "Lord's Cricket Ground pavilion & outfield", author: "Shryta234", license: "CC BY-SA 4.0" },
  { file: "match-wankhede.webp", subject: "Wankhede Stadium, Mumbai", author: "Manas46951", license: "CC BY-SA 4.0" },
  { file: "stadium-mcg.webp", subject: "Melbourne Cricket Ground", author: "DXR", license: "CC BY-SA 4.0" },
  { file: "cricket-ball.webp", subject: "Cricket ball close-up", author: "Matthew Bowden", license: "Attribution" },
];

export function CreditsPage() {
  const { t } = useLanguage();

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan hover:text-lime transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("credits.backHome")}
        </Link>

        <header className="space-y-2 border-b border-line pb-4">
          <h1 className="font-broadcast text-3xl sm:text-4xl font-extrabold text-white uppercase">
            {t("credits.title")}
          </h1>
          <p className="text-sm text-ink-secondary">{t("credits.subtitle")}</p>
        </header>

        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Camera className="h-4 w-4 text-lime" />
            {t("credits.photosHeading")}
          </div>
          <ul className="divide-y divide-line text-xs">
            {PHOTO_CREDITS.map((c) => (
              <li
                key={c.file}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-2.5"
              >
                <div>
                  <p className="font-semibold text-white">{c.subject}</p>
                  <p className="text-ink-muted">
                    {t("credits.photoBy", { author: c.author })}
                  </p>
                </div>
                <span className="shrink-0 w-fit rounded-full bg-cyan-soft border border-cyan/30 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan">
                  {c.license}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-3 text-xs text-ink-secondary leading-relaxed">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Database className="h-4 w-4 text-cyan" />
            {t("credits.providersHeading")}
          </div>
          <p>
            <strong className="text-white">CricketData / CricAPI:</strong>{" "}
            {t("credits.cricketDataDesc")}
          </p>
          <p>
            <strong className="text-white">GNews API:</strong>{" "}
            {t("credits.gnewsDesc")}
          </p>
          <p>
            <strong className="text-white">Google Gemini API:</strong>{" "}
            {t("credits.geminiDesc")}
          </p>
        </section>
      </div>
    </div>
  );
}
