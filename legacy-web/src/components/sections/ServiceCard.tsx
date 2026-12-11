import { Check, Clock } from "lucide-react";
import type { Service } from "@/data/services";
import { formatAed } from "@/lib/format";
import { ButtonLink } from "@/components/ui/ButtonLink";

export function ServiceCard({ service }: { service: Service }) {
  return (
    <article className={`flex flex-col rounded-xl border bg-white p-6 shadow-sm ${service.popular ? "border-teal" : "border-line"}`}>
      <div className="flex items-center justify-between">
        <h3 className="font-display text-xl font-semibold">{service.name}</h3>
        {service.popular && <span className="rounded-full bg-teal-tint px-2.5 py-1 text-xs font-semibold text-teal-dark">Most popular</span>}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{service.description}</p>

      <p className="mt-5 font-display text-3xl font-semibold">{formatAed(service.priceAed)}</p>
      <p className="text-xs text-muted">Sample price, may change</p>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted"><Clock size={15} aria-hidden />About {service.durationMinutes} minutes</p>

      <ul className="mt-5 flex-1 space-y-2 border-t border-line pt-5 text-sm">
        {service.includes.map((item) => (
          <li key={item} className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0 text-teal" aria-hidden />{item}</li>
        ))}
      </ul>

      <ButtonLink href={`/book?service=${service.id}`} className="mt-6">Book {service.name}</ButtonLink>
    </article>
  );
}
