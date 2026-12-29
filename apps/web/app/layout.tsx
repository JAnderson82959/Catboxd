import type { Metadata } from "next";
import { Source_Sans_3, Source_Serif_4 } from "next/font/google";
import Link from "next/link";
import { CONTACT } from "@/lib/contact";
import "./globals.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", axes: ["opsz"], style: ["normal", "italic"] });
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: { default: "Catboxd", template: "%s · Catboxd" },
  description: "A social media app for rating, reviewing and posting pictures of your friends' cats.",
};

// Every page depends on who is looking at it, so none are built ahead of time.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        {children}
        <footer className="wrap footer">
          <span>© {new Date().getFullYear()} Catboxd</span>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <a href={`mailto:${CONTACT}`}>Contact</a>
        </footer>
      </body>
    </html>
  );
}
