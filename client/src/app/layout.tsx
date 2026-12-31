import type { Metadata, Viewport } from "next";
import { Anek_Bangla } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const anek = Anek_Bangla({ variable: "--font-anek", subsets: ["latin", "bengali"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: { default: "Abar | Waste collection and recycling", template: "%s | Abar" },
  description: "Book a waste pickup, pay for what is actually collected, and see how much of it gets recycled.",
};
export const viewport: Viewport = { themeColor: "#ffc933" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="abar" className={`${anek.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
