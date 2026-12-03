import type { Metadata } from "next";
import { Cormorant_Garamond, Italiana, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Plus_Jakarta_Sans({ variable: "--font-inter", subsets: ["latin"] });
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});
const italiana = Italiana({ variable: "--font-italiana", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: { default: "Aurum Jewellers", template: "%s · Aurum Jewellers" },
  description: "Fine gold, diamond and silver jewellery.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${cormorant.variable} ${italiana.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
