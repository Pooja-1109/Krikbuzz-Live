import { ExternalLink } from "lucide-react";
import { useLanguage } from "../context/LanguageContext.jsx";
import { SafeImage } from "./SafeImage.jsx";

function formatPublishedAt(isoString, locale) {
  if (!isoString) return "";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(locale || "en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function NewsCard({ article, variant = "dark", featured = false }) {
  const { t, locale } = useLanguage();
  const publishedLabel = formatPublishedAt(article.publishedAt, locale);
  const isLight = variant === "light";

  const sourceBadge = article.source?.url ? (
    <a
      href={article.source.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold shadow backdrop-blur-sm truncate max-w-[65%] transition-colors ${
        isLight
          ? "bg-[#0c2348] text-white hover:bg-electric"
          : "bg-electric/90 hover:bg-electric text-white"
      }`}
    >
      {article.source.name}
    </a>
  ) : (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold truncate max-w-[65%] ${
        isLight
          ? "bg-[#e8effa] text-[#0c2348] border border-[#cbd7ea]"
          : "bg-electric/20 border border-electric/40 text-cyan"
      }`}
    >
      {article.source?.name || t("news.unknownSource")}
    </span>
  );

  const shellClass = isLight
    ? "border-[#dce4f0] bg-white shadow-[0_8px_24px_rgba(12,35,72,0.08)] hover:border-electric/50 hover:shadow-[0_14px_34px_rgba(12,35,72,0.14)]"
    : "border-line bg-gradient-to-b from-[#11203b] to-[#0b1629] shadow-[0_10px_28px_rgba(3,9,20,0.42)] hover:border-cyan/60 hover:shadow-[0_18px_36px_rgba(3,9,20,0.62)]";

  return (
    <article
      className={`group flex overflow-hidden rounded-2xl border transition-all duration-300 hover:-translate-y-1 ${
        featured ? "flex-col lg:flex-row" : "flex-col"
      } ${shellClass}`}
    >
      {article.image && (
        <div
          className={`relative overflow-hidden ${
            isLight ? "bg-[#eaf0f8]" : "bg-surface-elevated"
          } ${
            featured
              ? "aspect-[16/10] lg:aspect-auto lg:w-[54%] lg:min-h-[300px] shrink-0"
              : "aspect-[16/10] w-full"
          }`}
        >
          <SafeImage
            src={article.image}
            alt={article.title}
            className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105"
          />
          <div
            className={`pointer-events-none absolute inset-0 bg-gradient-to-t ${
              isLight ? "from-[#09162b]/65 via-transparent" : "from-[#0b1629]/85 via-transparent"
            } to-transparent`}
          />
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
            {sourceBadge}
            {publishedLabel && (
              <time
                dateTime={article.publishedAt}
                className="shrink-0 rounded-full bg-[#060f1e]/82 px-2.5 py-0.5 font-mono text-[10px] text-white/95 backdrop-blur-sm"
              >
                {t("news.published")} {publishedLabel}
              </time>
            )}
          </div>
        </div>
      )}

      <div
        className={`flex flex-1 flex-col justify-between gap-4 ${
          featured ? "p-6 sm:p-7" : "p-5"
        }`}
      >
        <div className="space-y-2.5">
          {!article.image && (
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              {sourceBadge}
              {publishedLabel && (
                <time
                  dateTime={article.publishedAt}
                  className={`shrink-0 ${isLight ? "text-[#51627f]" : "text-ink-muted"}`}
                >
                  {t("news.published")} {publishedLabel}
                </time>
              )}
            </div>
          )}

          {featured && (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                isLight
                  ? "bg-coral/12 text-[#c84315]"
                  : "bg-coral/20 text-coral"
              }`}
            >
              Top Story
            </span>
          )}

          <h3
            className={`font-bold leading-snug line-clamp-2 transition-colors ${
              featured ? "text-xl sm:text-2xl" : "text-base"
            } ${
              isLight
                ? "text-[#0b1a30] group-hover:text-electric"
                : "text-white group-hover:text-cyan"
            }`}
          >
            {article.title}
          </h3>

          {article.description && (
            <p
              className={`leading-relaxed ${
                featured ? "text-sm line-clamp-4" : "text-xs line-clamp-3"
              } ${isLight ? "text-[#425470]" : "text-ink-secondary"}`}
            >
              {article.description}
            </p>
          )}
        </div>

        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 w-fit rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
            isLight
              ? "bg-[#0c2348] border-[#0c2348] text-white hover:bg-electric hover:border-electric"
              : "bg-white/6 border-white/12 text-white group-hover:border-cyan/60 group-hover:bg-cyan/12 group-hover:text-cyan"
          }`}
        >
          {t("news.readFull")}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </article>
  );
}
