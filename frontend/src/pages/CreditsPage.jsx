import { ArrowLeft, Camera, Database } from "lucide-react";
import { Link } from "react-router-dom";

const PHOTO_CREDITS = [
  { file: "hero-action.webp", subject: "The Gabba international cricket match", author: "Panthus", license: "CC0" },
  { file: "hero-stadium.webp", subject: "Lord's Cricket Ground pavilion & outfield", author: "Shryta234", license: "CC BY-SA 4.0" },
  { file: "match-wankhede.webp", subject: "Wankhede Stadium, Mumbai", author: "Manas46951", license: "CC BY-SA 4.0" },
  { file: "stadium-mcg.webp", subject: "Melbourne Cricket Ground", author: "DXR", license: "CC BY-SA 4.0" },
  { file: "cricket-ball.webp", subject: "Cricket ball close-up", author: "Matthew Bowden", license: "Attribution" },
];

export function CreditsPage() {
  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan hover:text-lime transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>

        <header className="space-y-2 border-b border-line pb-4">
          <h1 className="font-broadcast text-3xl sm:text-4xl font-extrabold text-white uppercase">
            Credits &amp; Licenses
          </h1>
          <p className="text-sm text-ink-secondary">
            Photography attributions and external data providers powering Krikbuzz Live.
          </p>
        </header>

        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Camera className="h-4 w-4 text-lime" />
            Stadium &amp; Cricket Photography (Wikimedia Commons)
          </div>
          <ul className="divide-y divide-line text-xs">
            {PHOTO_CREDITS.map((c) => (
              <li
                key={c.file}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-2.5"
              >
                <div>
                  <p className="font-semibold text-white">{c.subject}</p>
                  <p className="text-ink-muted">Photo by {c.author} (optimized locally to WebP)</p>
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
            Data &amp; AI Providers
          </div>
          <p>
            <strong className="text-white">CricketData / CricAPI:</strong> Real-time match totals, schedules, completed results, team logos, and announced squads.
          </p>
          <p>
            <strong className="text-white">GNews API:</strong> Publisher headlines linked back to original sources. Free plan articles are non-commercial and may be delayed up to 12 hours.
          </p>
          <p>
            <strong className="text-white">Google Gemini API:</strong> Natural-language match analysis, grounded Q&amp;A, and statistical prediction explanations.
          </p>
        </section>
      </div>
    </div>
  );
}
