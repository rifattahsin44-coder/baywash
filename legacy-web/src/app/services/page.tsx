import type { Metadata } from "next";
import { ServicesSection } from "@/components/sections/ServicesSection";
import { CtaBanner } from "@/components/sections/CtaBanner";

export const metadata: Metadata = { title: "Services and Prices | BayWash" };

export default function ServicesPage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pb-10 pt-16">
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">Services</h1>
        <p className="mt-3 max-w-xl text-lg text-muted">Three packages, all done at your parking bay. Prices are samples and will be set by the business.</p>
      </section>
      <ServicesSection showHeading={false} />
      <CtaBanner />
    </>
  );
}
