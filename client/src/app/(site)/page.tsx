import { ArrowRight, MapPin, Receipt, Recycle, Scale, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { CatalogUnavailable, CategoryCard } from "@/components/site/category-card";
import { HeroScene } from "@/components/site/hero-scene";
import { Process } from "@/components/site/process";
import { Reveal } from "@/components/site/reveal";
import { getPublic } from "@/lib/server";
import type { Area, Category } from "@/lib/types";

const BENEFITS = [
  { icon: Scale, title: "Pay for the real weight", text: "Your estimate is only for planning. The bill uses what our scale reads at your door." },
  { icon: Receipt, title: "Prices that hold", text: "The price per kg is saved with your request, so a later change never affects your bill." },
  { icon: UserRoundCheck, title: "A named operator", text: "You know who is coming and when, and you can follow each step from your dashboard." },
  { icon: Recycle, title: "Proof of recycling", text: "After sorting, we show how many kilograms were recovered and which center took them." },
];

// NOAA estimates, in years. Bars are drawn to a true linear scale.
const LIFETIMES = [
  { item: "Newspaper", time: "6 weeks", years: 0.12 },
  { item: "Plastic bag", time: "up to 20 years", years: 20 },
  { item: "Tin can", time: "50 years", years: 50 },
  { item: "Aluminium can", time: "200 years", years: 200 },
  { item: "Plastic bottle", time: "450 years", years: 450 },
];

const FAQ = [
  ["How is the fee worked out?", "We multiply the weight collected in each category by its price per kg, then add those together. You see an estimate before you submit and the exact amount after collection."],
  ["When do I pay?", "After your waste has been collected and weighed. You pay online by card or mobile banking from the request page."],
  ["Can I cancel a pickup?", "Yes, for free, at any time before the operator collects. Open the request in your dashboard and choose Cancel request."],
  ["Do I have to separate my waste?", "Please keep categories in separate bags. It makes weighing quicker, and much more of a clean bag can be recycled."],
  ["What will you not take?", "Medical, chemical and explosive waste. These need a licensed handler. If you are unsure about something, ask the assistant in the corner of this page."],
];

export default async function HomePage() {
  const [categories, areas] = await Promise.all([getPublic<Category[]>("/categories"), getPublic<Area[]>("/areas")]);
  const cities = [...new Set(areas?.map((a) => a.city))];

  return (
    <>
      <section className="overflow-hidden bg-hivis">
        <div className="wrap pt-14 pb-8 md:pt-20">
          <h1 className="max-w-[17ch] text-[clamp(2.75rem,7.2vw,5.25rem)] leading-[1.04]">Your waste has another life in it.</h1>
          <div className="mt-6 flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
            <p className="max-w-[46ch] text-xl leading-relaxed">
              Book a pickup from your home or business. We weigh it at your door, you pay for exactly that, and we show you what got recycled.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/dashboard/request-pickup" className="btn btn-neutral btn-lg">
                Request waste pickup
              </Link>
              <Link href="/services" className="btn border-ink bg-transparent btn-lg hover:bg-ink hover:text-white">
                Explore services
              </Link>
            </div>
          </div>
        </div>
        <HeroScene />
      </section>

      <section className="wrap py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="title-section">What we collect</h2>
          <Link href="/waste-categories" className="inline-flex items-center gap-2 font-semibold text-primary underline decoration-2 underline-offset-4 hover:decoration-hivis">
            All categories and prices <ArrowRight className="size-4.5" aria-hidden />
          </Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories ? categories.slice(0, 8).map((c) => <CategoryCard key={c._id} category={c} />) : <CatalogUnavailable />}
        </div>
        {categories?.length === 0 && <p className="text-soft">No categories are open for collection right now. Please check back soon.</p>}
      </section>

      <section className="bg-base-200">
        <div className="wrap grid gap-10 py-20 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
          <div>
            <h2 className="title-section">Why choose us?</h2>
            <p className="mt-4 text-lg text-soft">Handing over your waste should not mean guessing at the price or wondering where it went.</p>
          </div>
          <ul className="divide-y divide-base-300 border-y border-base-300">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="grid grid-cols-[auto_1fr] gap-x-5 py-6 sm:grid-cols-[auto_13rem_1fr]">
                <Icon className="size-7 text-primary" aria-hidden />
                <h3 className="text-xl">{title}</h3>
                <p className="col-start-2 text-soft sm:col-start-3">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="wrap py-20">
        <h2 className="title-section">How it works</h2>
        <div className="mt-10">
          <Process />
        </div>
      </section>

      <section className="bg-pine text-white">
        <div className="wrap grid gap-12 py-20 lg:grid-cols-2 lg:gap-20">
          <div>
            <h2 className="title-section">Thrown away is not gone</h2>
            <p className="mt-4 text-lg text-white/80">
              A drink bottle can outlast everyone who ever used it. Recycling keeps it out of canals and rivers, and saves the energy of making a new one from scratch.
            </p>
            <ul className="mt-8 flex flex-col gap-4 text-lg">
              <li><strong className="text-hivis">Aluminium</strong> made from old cans takes about 95% less energy than new metal.</li>
              <li><strong className="text-hivis">Glass</strong> can be melted and remade endlessly without losing quality.</li>
              <li><strong className="text-hivis">Food waste</strong> gives off methane when buried. Composted, it feeds the soil instead.</li>
            </ul>
          </div>
          <figure>
            <figcaption className="text-lg font-bold">How long it lasts in the sea</figcaption>
            <dl className="mt-5 flex flex-col gap-4">
              {LIFETIMES.map((l) => (
                <Reveal key={l.item}>
                  <div className="flex justify-between gap-4">
                    <dt>{l.item}</dt>
                    <dd className="font-bold">{l.time}</dd>
                  </div>
                  <div className="mt-1.5 h-3 rounded-r bg-hivis" style={{ width: `max(3px, ${(l.years / 450) * 100}%)` }} />
                </Reveal>
              ))}
            </dl>
            <p className="mt-5 text-[0.9375rem] text-white/80">Estimates published by the US National Oceanic and Atmospheric Administration.</p>
          </figure>
        </div>
      </section>

      <section className="wrap py-20">
        <h2 className="title-section">Where we collect</h2>
        {!areas && <p className="mt-4 text-soft">We could not load our service areas right now. Please refresh in a moment.</p>}
        <div className="mt-8 flex flex-col gap-10">
          {cities.map((city) => (
            <div key={city} className="grid gap-4 lg:grid-cols-[12rem_1fr]">
              <h3 className="text-xl">{city}</h3>
              <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                {areas!.filter((a) => a.city === city).map((a) => (
                  <li key={a._id} className="flex gap-3">
                    <MapPin className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <p className="font-bold">{a.name}</p>
                      <p className="text-soft">{a.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-base-300">
        <div className="wrap grid gap-8 py-20 lg:grid-cols-[1fr_1.8fr] lg:gap-20">
          <h2 className="title-section">Questions people ask</h2>
          <div className="divide-y divide-base-300 border-y border-base-300">
            {FAQ.map(([question, answer]) => (
              <details key={question} className="group py-5" name="faq">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold">
                  {question}
                  <span className="text-2xl leading-none text-primary transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 max-w-[62ch] text-soft">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
