export function BrandMark({ tone = "light" }) {
  const isDark = tone === "dark";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Custom cricket stumps + coral bail mark */}
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="6"
          fill={isDark ? "#B7E34A" : "#153D32"}
        />
        {/* Three stylized angled stumps */}
        <path
          d="M12.5 26.5L15 11.5"
          stroke={isDark ? "#0D2922" : "#F7F5EF"}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M18 26.5L20.5 11.5"
          stroke={isDark ? "#153D32" : "#B7E34A"}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M23.5 26.5L26 11.5"
          stroke={isDark ? "#0D2922" : "#F7F5EF"}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Coral flying bail */}
        <path
          d="M11 8.5L27 7.2"
          stroke="#FF713D"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>

      <span className="flex items-center gap-1.5 leading-none">
        <span
          className={`font-broadcast text-[26px] font-extrabold tracking-[0.02em] uppercase ${
            isDark ? "text-white" : "text-green-deep"
          }`}
        >
          Krikbuzz
        </span>
        <span
          className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] uppercase ${
            isDark
              ? "bg-coral text-white"
              : "bg-lime text-green-deep"
          }`}
        >
          Live
        </span>
      </span>
    </span>
  );
}
