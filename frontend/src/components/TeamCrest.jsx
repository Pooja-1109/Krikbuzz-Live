const TEAM_STYLES = {
  IND: { bg: "bg-[#1b3a6f]", stripe: "bg-[#ff9933]" },
  AUS: { bg: "bg-[#144734]", stripe: "bg-[#f5b942]" },
  ENG: { bg: "bg-[#1d2e57]", stripe: "bg-[#ff6b4a]" },
  SA: { bg: "bg-[#124938]", stripe: "bg-[#f5b942]" },
  NZ: { bg: "bg-[#1a2230]", stripe: "bg-[#b1bdd0]" },
  PAK: { bg: "bg-[#0f4c36]", stripe: "bg-[#b6f042]" },
  SL: { bg: "bg-[#193066]", stripe: "bg-[#f5b942]" },
  WI: { bg: "bg-[#5a1f2d]", stripe: "bg-[#f5b942]" },
};

export function TeamCrest({ code, size = "md" }) {
  const style = TEAM_STYLES[code] || {
    bg: "bg-surface-elevated",
    stripe: "bg-cyan",
  };

  const sizeClass =
    size === "lg"
      ? "h-12 w-12 text-base rounded-lg"
      : size === "sm"
        ? "h-7 w-7 text-[11px] rounded-md"
        : "h-9 w-9 text-xs rounded-md";

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden font-broadcast font-extrabold tracking-wider text-white ring-1 ring-white/15 ${style.bg} ${sizeClass}`}
      aria-hidden="true"
    >
      <span className={`absolute inset-x-0 bottom-0 h-1 ${style.stripe}`} />
      <span className="relative -mt-0.5">{code}</span>
    </span>
  );
}
