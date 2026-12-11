import { ChevronDown } from "lucide-react";
import { faqs } from "@/data/content";
import { SectionHeading } from "@/components/ui/SectionHeading";

// Uses the browser's built-in <details> element, so no JavaScript is needed.
export function Faq() {
  return (
    <section id="faq" className="bg-mist py-20">
      <div className="mx-auto max-w-3xl px-5">
        <SectionHeading title="Frequently asked questions" />
        <div className="mt-8 divide-y divide-line rounded-xl border border-line bg-white">
          {faqs.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {f.q}
                <ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
