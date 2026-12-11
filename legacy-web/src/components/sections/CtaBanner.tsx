import { ButtonLink } from "@/components/ui/ButtonLink";

export function CtaBanner() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <div className="rounded-2xl bg-teal-tint px-6 py-12 text-center">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Ready for a cleaner car?</h2>
        <p className="mx-auto mt-3 max-w-md text-muted">Book in a few minutes. We handle the rest at your parking bay.</p>
        <ButtonLink href="/book" className="mt-6">Book a Wash</ButtonLink>
      </div>
    </section>
  );
}
