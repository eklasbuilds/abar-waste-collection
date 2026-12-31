import Link from "next/link";
import { Notice } from "@/components/site/notice";
import { Logo } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <>
      <header className="wrap flex h-18 items-center"><Link href="/" aria-label="Abar home"><Logo /></Link></header>
      <Notice code="404" title="This page is not here" text="The link may be old, or the address may have a typo.">
        <Link href="/" className="btn btn-primary">Go to the homepage</Link>
        <Link href="/waste-categories" className="btn btn-outline">Browse categories</Link>
      </Notice>
    </>
  );
}
