import { testimonials } from "@/data/content";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function Testimonials() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <SectionHeading title="What customers say" text="Demo content for design purposes. These are not real reviews." />
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {testimonials.map((t) => (
          <figure key={t.name} className="rounded-xl border border-line p-6">
            <blockquote className="text-base leading-relaxed">&ldquo;{t.quote}&rdquo;</blockquote>
            <figcaption className="mt-4 text-sm text-muted">{t.name}, {t.place}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
