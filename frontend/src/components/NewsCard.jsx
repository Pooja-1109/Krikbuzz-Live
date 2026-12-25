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

export function NewsCard({ article }) {
  const { t, locale } = useLanguage();
  const publishedLabel = formatPublishedAt(article.publishedAt, locale);
  const sourceBadge = article.source?.url ? (
    <a
      href={article.source.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center rounded-full bg-electric/90 hover:bg-electric px-2.5 py-0.5 font-mono text-[10px] font-bold text-white shadow backdrop-blur-sm truncate max-w-[65%] transition-colors"
    >
      {article.source.name}
    </a>
  ) : (
    <span className="inline-flex items-center rounded-full bg-electric/20 border border-electric/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan truncate max-w-[65%]">
      {article.source?.name || t("news.unknownSource")}
    </span>
  );

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-[#11203b] to-[#0b1629] shadow-[0_10px_28px_rgba(3,9,20,0.42)] transition-all duration-300 hover:-translate-y-1 hover:border-cyan/60 hover:shadow-[0_18px_36px_rgba(3,9,20,0.62)]">
      {article.image && (
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-elevated">
          <SafeImage
            src={article.image}
            alt={article.title}
            className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b1629]/85 via-transparent to-transparent" />
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
            {sourceBadge}
            {publishedLabel && (
              <time
                dateTime={article.publishedAt}
                className="shrink-0 rounded-full bg-[#060f1e]/82 px-2 py-0.5 font-mono text-[10px] text-white/90 backdrop-blur-sm"
              >
                {t("news.published")} {publishedLabel}
              </time>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col justify-between p-5 gap-4">
        <div className="space-y-2">
          {!article.image && (
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              {sourceBadge}
              {publishedLabel && (
                <time dateTime={article.publishedAt} className="shrink-0 text-ink-muted">
                  {t("news.published")} {publishedLabel}
                </time>
              )}
            </div>
          )}

          <h3 className="text-base font-bold text-white leading-snug line-clamp-2 group-hover:text-cyan transition-colors">
            {article.title}
          </h3>

          {article.description && (
            <p className="text-xs text-ink-secondary leading-relaxed line-clamp-3">
              {article.description}
            </p>
          )}
        </div>

        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 w-fit rounded-full bg-white/6 border border-white/12 px-3 py-1.5 text-xs font-semibold text-white group-hover:border-cyan/60 group-hover:bg-cyan/12 group-hover:text-cyan transition-all"
        >
          {t("news.readFull")}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </article>
  );
}
