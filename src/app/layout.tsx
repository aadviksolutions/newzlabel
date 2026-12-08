import type { Metadata } from "next";
import { Inter, Mukta, Noto_Sans, Noto_Serif } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const mukta = Mukta({
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mukta",
  display: "swap",
});

const notoSans = Noto_Sans({
  subsets: ["devanagari", "latin"],
  variable: "--font-noto-sans",
  display: "swap",
});

const notoSerif = Noto_Serif({
  subsets: ["latin"],
  variable: "--font-noto-serif",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "NEWZ LABEL — National Bilingual Digital News Portal",
    template: "%s | NEWZ LABEL",
  },
  description:
    "Verified breaking news, national affairs, Chhattisgarh regional coverage, politics, business, technology, sports, and fact checks in English and Hindi.",
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  icons: {
    icon: "/images/newzlabel-logo.jpg",
    apple: "/images/newzlabel-logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${mukta.variable} ${notoSans.variable} ${notoSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full nl-animated-red-bg text-white flex flex-col selection:bg-[#080808] selection:text-white">
        {children}
      </body>
    </html>
  );
}
