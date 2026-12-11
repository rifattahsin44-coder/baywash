import type { Metadata } from "next";
import "@fontsource-variable/figtree";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "Mobile Car Wash in Dubai | We Wash Your Car Where It's Parked",
  description:
    "Book a professional car wash at your residential parking bay in Dubai. Pick a package, choose a time, and we come to you.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // lang and dir live here so Arabic and RTL can be added later in one place.
    <html lang="en" dir="ltr">
      <body className="flex min-h-screen flex-col antialiased">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
