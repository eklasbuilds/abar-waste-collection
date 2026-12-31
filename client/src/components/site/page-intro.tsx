import type { ReactNode } from "react";

export const PageIntro = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="bg-hivis">
    <div className="wrap py-14 md:py-20">
      <h1 className="title-page max-w-[20ch]">{title}</h1>
      <p className="mt-5 max-w-[56ch] text-xl leading-relaxed">{children}</p>
    </div>
  </div>
);
