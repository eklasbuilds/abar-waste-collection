import type { ReactNode } from "react";

/** Shared look for 404, 500, 401 and 403. The bin holds the code. */
export function Notice({ code, title, text, children }: { code: string; title: string; text: string; children: ReactNode }) {
  return (
    <div className="wrap grid grow place-items-center py-16">
      <div className="flex max-w-xl flex-col items-center text-center">
        <svg viewBox="0 0 220 210" className="w-48" role="img" aria-label={`Error ${code}`}>
          <rect y="186" width="220" height="10" rx="5" fill="#d9e4dc" />
          <path d="M38 62h144l-13 124H51z" fill="#0a6b47" />
          <g transform="rotate(-9 34 56)">
            <rect x="28" y="40" width="164" height="20" rx="8" fill="#0b3a2a" />
            <rect x="88" y="26" width="44" height="16" rx="7" fill="#0b3a2a" />
          </g>
          <rect x="62" y="92" width="96" height="54" rx="8" fill="#ffc933" />
          <text x="110" y="132" textAnchor="middle" fontSize="38" fontWeight="800" fill="#10261f" fontFamily="inherit">{code}</text>
        </svg>
        <h1 className="mt-8 text-4xl">{title}</h1>
        <p className="mt-3 text-lg text-soft">{text}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>
      </div>
    </div>
  );
}
