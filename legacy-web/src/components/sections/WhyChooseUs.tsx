import { MapPin, Clock, ShieldCheck, Droplets, Wallet, BadgeCheck, type LucideIcon } from "lucide-react";
import { benefits } from "@/data/content";
import { SectionHeading } from "@/components/ui/SectionHeading";

const icons: Record<string, LucideIcon> = { MapPin, Clock, ShieldCheck, Droplets, Wallet, BadgeCheck };

export function WhyChooseUs() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <SectionHeading title="Why choose us" text="A car wash that fits around your day." />
      <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {benefits.map((b) => {
          const Icon = icons[b.icon];
          return (
            <div key={b.title} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-tint text-teal-dark"><Icon size={20} aria-hidden /></span>
              <div>
                <h3 className="font-display text-lg font-semibold">{b.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{b.text}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
