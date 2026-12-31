import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageIntro } from "@/components/site/page-intro";
import { Process } from "@/components/site/process";

export const metadata: Metadata = { title: "About us" };

const PRINCIPLES = [
  ["Weigh first, bill second", "Nobody pays for a guess. The scale decides the fee, and you see every line of it."],
  ["Sort by hand", "Mixed waste is mostly lost waste. Our operators check each load before it goes to a center."],
  ["Show the result", "If something could not be recycled, we say so. The numbers on your request are the numbers we recorded."],
];

export default function AboutPage() {
  return (
    <>
      <PageIntro title="Abar means “again”">We collect what people throw away in Bangladeshi cities and get as much of it as possible back into use.</PageIntro>
      <section className="wrap grid items-center gap-12 py-20 lg:grid-cols-2 lg:gap-20">
        <div className="flex flex-col gap-4 text-lg">
          <h2 className="title-section">Why we started</h2>
          <p>Plenty of household waste is worth something: bottles, boxes, tins, wire. It loses that value the moment it is mixed with everything else and dumped.</p>
          <p>Abar connects the people who have the waste with the operators who collect it and the centers that process it. Each step is recorded, so a bag of bottles can be followed from a doorstep to the place it was recycled.</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {["plastic", "metal", "paper", "glass"].map((n) => (
            <Image key={n} src={`/categories/${n}.svg`} alt="" width={480} height={320} unoptimized className="w-full rounded-lg" />
          ))}
        </div>
      </section>
      <section className="bg-pine text-white">
        <div className="wrap py-20">
          <h2 className="title-section">What we hold ourselves to</h2>
          <dl className="mt-10 grid gap-10 md:grid-cols-3">
            {PRINCIPLES.map(([title, text]) => (
              <div key={title} className="border-t-4 border-hivis pt-5">
                <dt className="text-xl font-bold">{title}</dt>
                <dd className="mt-2 text-white/80">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className="wrap py-20">
        <h2 className="title-section">From your door to a recycling center</h2>
        <div className="mt-10"><Process /></div>
        <Link href="/dashboard/request-pickup" className="btn mt-12 btn-primary btn-lg">Request a pickup</Link>
      </section>
    </>
  );
}
