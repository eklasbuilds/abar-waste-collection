import type { ReactNode } from "react";
import { Reveal } from "./reveal";

const Stop = ({ bg, children }: { bg: string; children: ReactNode }) => (
  <svg viewBox="0 0 160 120" className="w-full rounded-lg" aria-hidden>
    <rect width="160" height="120" fill={bg} />
    {children}
  </svg>
);

const STEPS = [
  {
    title: "Submit a request",
    text: "Pick your categories, estimate the weight and choose a time that suits you.",
    art: (
      <Stop bg="#8cc9ee">
        <rect x="54" y="14" width="52" height="92" rx="9" fill="#10261f" />
        <rect x="59" y="23" width="42" height="70" rx="3" fill="#fff" />
        <rect x="64" y="30" width="14" height="14" rx="3" fill="#ffc933" />
        <rect x="82" y="30" width="14" height="14" rx="3" fill="#e8593c" />
        <path d="M65 54h30M65 63h20" stroke="#b9c9c0" strokeWidth="5" strokeLinecap="round" />
        <rect x="64" y="74" width="32" height="12" rx="4" fill="#0a6b47" />
      </Stop>
    ),
  },
  {
    title: "An admin approves it",
    text: "We check the details and assign an operator who covers your area.",
    art: (
      <Stop bg="#ffd45c">
        <rect x="42" y="20" width="66" height="84" rx="6" fill="#fff" />
        <rect x="60" y="13" width="30" height="14" rx="5" fill="#0b3a2a" />
        <path d="M54 44h42M54 58h42M54 72h24" stroke="#d9e4dc" strokeWidth="6" strokeLinecap="round" />
        <circle cx="106" cy="84" r="21" fill="#0a7a50" />
        <path d="m96 84 7 8 14-15" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Stop>
    ),
  },
  {
    title: "The operator collects",
    text: "Everything is weighed in front of you, one category at a time.",
    art: (
      <Stop bg="#a9d88a">
        <rect y="98" width="160" height="22" fill="#10261f" />
        <path d="M24 34h70c5 0 8 3 8 8v46H24z" fill="#0a6b47" />
        <path d="M106 48h20c5 0 8 2 10 6l8 18c1 3 2 5 2 8v8h-40z" fill="#fff" />
        <path d="M112 55h13c3 0 4 1 5 3l6 14h-24z" fill="#8cc9ee" />
        <circle cx="46" cy="92" r="11" fill="#10261f" stroke="#d9e4dc" strokeWidth="4" />
        <circle cx="122" cy="92" r="11" fill="#10261f" stroke="#d9e4dc" strokeWidth="4" />
        <circle cx="62" cy="60" r="12" fill="none" stroke="#ffc933" strokeWidth="6" strokeDasharray="58 18" strokeLinecap="round" />
      </Stop>
    ),
  },
  {
    title: "You pay the fee",
    text: "The final amount uses the real weight and the price you were shown.",
    art: (
      <Stop bg="#f6ab95">
        <path d="M46 14h68v90l-9-7-8 7-9-7-8 7-8-7-9 7-8-7-9 7z" fill="#fff" />
        <path d="M58 32h26M58 46h44M58 58h44" stroke="#d9e4dc" strokeWidth="6" strokeLinecap="round" />
        <rect x="56" y="70" width="48" height="16" rx="4" fill="#0a6b47" />
        <path d="M66 78h28" stroke="#ffc933" strokeWidth="5" strokeLinecap="round" />
      </Stop>
    ),
  },
  {
    title: "It gets recycled",
    text: "Your waste is sorted and you can see how much was recovered.",
    art: (
      <Stop bg="#bfe5cb">
        <path d="M80 22a38 38 0 1 1-34 21" fill="none" stroke="#0a6b47" strokeWidth="11" strokeLinecap="round" />
        <path d="M34 30l24 2-10 22z" fill="#0a6b47" />
        <path d="M72 44h16v7c0 5 6 7 6 14v12a4 4 0 0 1-4 4H70a4 4 0 0 1-4-4V65c0-7 6-9 6-14z" fill="#1f6fa8" />
        <path d="M66 62h28v9H66z" fill="#fff" />
      </Stop>
    ),
  },
];

export function Process() {
  return (
    <ol className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
      {STEPS.map((step, i) => (
        <li key={step.title}>
          <Reveal className="flex gap-5 sm:block">
            <div className="w-32 shrink-0 sm:w-full">{step.art}</div>
            <div>
              <h3 className="text-xl sm:mt-4">
                {i + 1}. {step.title}
              </h3>
              <p className="mt-1.5 text-soft">{step.text}</p>
            </div>
          </Reveal>
        </li>
      ))}
    </ol>
  );
}
