import { Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { getPublic } from "@/lib/server";
import type { Category } from "@/lib/types";

const SOCIAL = [
  ["Facebook", "https://www.facebook.com", "M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1C16.5 4 15.5 4 14.4 4c-2.5 0-4.2 1.5-4.2 4.3v2.3H7.4v3.2h2.8V22z"],
  ["X", "https://x.com", "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"],
  ["LinkedIn", "https://www.linkedin.com", "M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.7h4V21H3zM9.5 9.7h3.8v1.55c.55-1 1.85-1.85 3.7-1.85 3.9 0 4.5 2.45 4.5 5.7V21h-4v-5.2c0-1.3 0-2.95-1.85-2.95s-2.15 1.4-2.15 2.85V21h-4z"],
  ["YouTube", "https://www.youtube.com", "M23 12s0-3.6-.46-5.3a2.8 2.8 0 0 0-1.94-1.95C18.9 4.3 12 4.3 12 4.3s-6.9 0-8.6.45A2.8 2.8 0 0 0 1.46 6.7C1 8.4 1 12 1 12s0 3.6.46 5.3c.25.95 1 1.7 1.94 1.95 1.7.45 8.6.45 8.6.45s6.9 0 8.6-.45a2.8 2.8 0 0 0 1.94-1.95C23 15.6 23 12 23 12zM9.8 15.3V8.7l5.7 3.3z"],
] as const;

const link = "text-white/80 underline-offset-4 hover:text-white hover:underline";

export async function Footer() {
  const categories = await getPublic<Category[]>("/categories");
  return (
    <footer className="mt-auto bg-pine text-white">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.3fr]">
        <div>
          <Logo inverted />
          <p className="mt-4 max-w-xs text-white/80">Waste collection and recycling for homes and businesses. The name is Bangla for “again”.</p>
          <ul className="mt-5 flex gap-2">
            {SOCIAL.map(([name, href, path]) => (
              <li key={name}>
                <a href={href} target="_blank" rel="noreferrer" aria-label={name} className="grid size-10 place-items-center rounded-md bg-white/10 hover:bg-hivis hover:text-ink">
                  <svg viewBox="0 0 24 24" className="size-4.5" fill="currentColor" aria-hidden>
                    <path d={path} />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <nav aria-label="Pages">
          <h2 className="text-lg">Explore</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {[["/", "Home"], ["/about", "About us"], ["/services", "Services"], ["/waste-categories", "Waste categories"], ["/dashboard/request-pickup", "Request a pickup"]].map(([href, label]) => (
              <li key={href}><Link href={href} className={link}>{label}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Waste categories">
          <h2 className="text-lg">We collect</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {categories?.slice(0, 6).map((c) => (
              <li key={c._id}><Link href={`/waste-categories?open=${c._id}`} className={link}>{c.name}</Link></li>
            )) ?? <li className="text-white/80">See all categories on the categories page.</li>}
          </ul>
        </nav>
        <div>
          <h2 className="text-lg">Contact</h2>
          <address className="mt-4 flex flex-col gap-3 text-white/80 not-italic">
            <span className="flex gap-3"><MapPin className="mt-1 size-4.5 shrink-0" aria-hidden /> Satmasjid Road, Dhanmondi, Dhaka 1209</span>
            <a href="mailto:hello@abar.example" className={`flex gap-3 ${link}`}><Mail className="mt-1 size-4.5 shrink-0" aria-hidden /> hello@abar.example</a>
            <a href="tel:+8801700000000" className={`flex gap-3 ${link}`}><Phone className="mt-1 size-4.5 shrink-0" aria-hidden /> +880 1700 000000</a>
          </address>
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-5 text-[0.9375rem] text-white/80">
          <p>© {new Date().getFullYear()} Abar. All rights reserved.</p>
          <div className="flex flex-wrap gap-6">
            <Link href="/privacy" className={link}>Privacy policy</Link>
            <Link href="/terms" className={link}>Terms and conditions</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
