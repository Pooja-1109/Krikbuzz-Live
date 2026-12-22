const TEAM_STYLES = {
  IND: { bg: "bg-navy", stripe: "bg-amber", text: "text-white" },
  AUS: { bg: "bg-green", stripe: "bg-amber", text: "text-white" },
  ENG: { bg: "bg-navy", stripe: "bg-coral", text: "text-white" },
  SA: { bg: "bg-green-mid", stripe: "bg-amber", text: "text-white" },
  NZ: { bg: "bg-ink", stripe: "bg-white", text: "text-white" },
  PAK: { bg: "bg-green", stripe: "bg-lime", text: "text-white" },
  SL: { bg: "bg-navy", stripe: "bg-amber", text: "text-white" },
  WI: { bg: "bg-coral", stripe: "bg-amber", text: "text-white" },
};

export function TeamCrest({ code, size = "md", onDark = false }) {
  const style = TEAM_STYLES[code] || {
    bg: "bg-green",
    stripe: "bg-lime",
    text: "text-white",
  };

  const sizeClass =
    size === "lg"
      ? "h-12 w-12 text-base rounded-md"
      : size === "sm"
        ? "h-7 w-7 text-[11px] rounded-sm"
        : "h-9 w-9 text-xs rounded-sm";

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden font-broadcast font-extrabold tracking-wider ${
        style.bg
      } ${style.text} ${sizeClass} ${
        onDark ? "ring-1 ring-white/25" : "ring-1 ring-ink/10"
      }`}
      aria-hidden="true"
    >
      <span
        className={`absolute inset-x-0 bottom-0 h-1.5 ${style.stripe}`}
      />
      <span className="relative -mt-0.5">{code}</span>
    </span>
  );
}
