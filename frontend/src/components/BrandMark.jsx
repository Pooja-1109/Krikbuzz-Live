export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="34" height="34" rx="7" fill="#162235" stroke="#263954" strokeWidth="1.5" />
        <path d="M12.5 26.5L15 11.5" stroke="#F4F7FB" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M18 26.5L20.5 11.5" stroke="#B6F042" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M23.5 26.5L26 11.5" stroke="#F4F7FB" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M11 8.5L27 7.2" stroke="#FF6B4A" strokeWidth="2.5" strokeLinecap="round" />
      </svg>

      <span className="flex items-center gap-1.5 leading-none">
        <span className="font-broadcast text-[25px] font-extrabold tracking-[0.03em] text-white uppercase">
          Krikbuzz
        </span>
        <span className="rounded-sm bg-lime px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] text-canvas uppercase">
          Live
        </span>
      </span>
    </span>
  );
}
