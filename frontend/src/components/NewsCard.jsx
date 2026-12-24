import { ExternalLink } from "lucide-react";
import { SafeImage } from "./SafeImage.jsx";

function formatPublishedAt(isoString) {
  if (!isoString) return "";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NewsCard({ article }) {
  const publishedLabel = formatPublishedAt(article.publishedAt);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-cyan/60">
      {article.image && (
        <div className="aspect-[16/10] w-full overflow-hidden bg-surface-elevated">
          <SafeImage
            src={article.image}
            alt={article.title}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>
      )}

      <div className="flex flex-1 flex-col justify-between p-5 gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
            {article.source?.url ? (
              <a
                href={article.source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan hover:underline truncate"
              >
                {article.source.name}
              </a>
            ) : (
              <span className="text-cyan truncate">
                {article.source?.name || "Unknown source"}
              </span>
            )}

            {publishedLabel && (
              <time
                dateTime={article.publishedAt}
                className="shrink-0 text-ink-muted"
              >
                Published {publishedLabel}
              </time>
            )}
          </div>

          <h3 className="text-base font-bold text-white leading-snug line-clamp-2">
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
          className="inline-flex items-center gap-1.5 w-fit text-xs font-semibold text-lime hover:text-cyan transition-colors"
        >
          Read full article
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </article>
  );
}
