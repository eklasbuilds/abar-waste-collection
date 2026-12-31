import { ChatWidget } from "@/components/site/chat-widget";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";
import { getOptionalUser } from "@/lib/server";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Navbar user={await getOptionalUser()} />
      <main className="grow">{children}</main>
      <Footer />
      <ChatWidget />
    </>
  );
}
