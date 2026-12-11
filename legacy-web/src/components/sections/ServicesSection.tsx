import { services } from "@/data/services";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ServiceCard } from "./ServiceCard";

export function ServicesSection({ showHeading = true }: { showHeading?: boolean }) {
  return (
    <section id="services" className="bg-mist py-20">
      <div className="mx-auto max-w-6xl px-5">
        {showHeading && <SectionHeading title="Service packages" text="Choose the level of clean your car needs. Prices shown are samples." />}
        <div className={`grid gap-6 md:grid-cols-3 ${showHeading ? "mt-10" : ""}`}>
          {services.map((s) => <ServiceCard key={s.id} service={s} />)}
        </div>
      </div>
    </section>
  );
}
