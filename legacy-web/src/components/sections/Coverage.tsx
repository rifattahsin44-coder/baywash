import { MapPin } from "lucide-react";
import { communities } from "@/data/content";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function Coverage() {
  return (
    <section id="coverage" className="bg-navy py-20 text-white">
      <div className="mx-auto max-w-6xl px-5">
        <div className="[&_p]:text-white/70">
          <SectionHeading title="Communities we cover" text="Sample list. Final coverage will be confirmed by the business." />
        </div>
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {communities.map((c) => (
            <li key={c} className="flex items-center gap-2 rounded-lg border border-white/15 px-4 py-3 text-sm">
              <MapPin size={15} className="text-teal" aria-hidden />{c}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
