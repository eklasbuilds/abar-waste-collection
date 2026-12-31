import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid grow lg:grid-cols-[1fr_1.15fr]">
      <main className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" aria-label="Abar home" className="self-start"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-md grow flex-col justify-center py-12">{children}</div>
      </main>
      <aside className="hidden flex-col justify-between bg-hivis p-14 lg:flex">
        <p className="max-w-[15ch] text-5xl leading-[1.08] font-bold tracking-tight [font-stretch:112%]">Sorted at your door. Used again.</p>
        <div className="grid grid-cols-2 gap-4">
          {["plastic", "glass", "organic", "e-waste"].map((n) => (
            <Image key={n} src={`/categories/${n}.svg`} alt="" width={480} height={320} unoptimized className="w-full rounded-lg" />
          ))}
        </div>
      </aside>
    </div>
  );
}
