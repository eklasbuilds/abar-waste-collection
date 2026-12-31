export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
        <rect width="40" height="40" rx="9" fill="#0a6b47" />
        <path d="M29.5 20a9.5 9.5 0 1 1-3.2-7.1" fill="none" stroke="#ffc933" strokeWidth="5" strokeLinecap="round" />
        <path d="M30.5 6.5v9h-9z" fill="#ffc933" />
        <circle cx="20" cy="20" r="2.8" fill="#fff" />
      </svg>
      <span className={`text-2xl leading-none font-extrabold tracking-tight [font-stretch:118%] ${inverted ? "text-white" : "text-ink"}`}>Abar</span>
    </span>
  );
}
