import { ButtonLink } from "./ButtonLink";

// Temporary page content for routes that are built in a later phase.
export function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <section className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="font-display text-3xl font-semibold">{title}</h1>
      <p className="mt-3 text-muted">This page is not built yet. It is planned for {phase}.</p>
      <ButtonLink href="/" variant="secondary" className="mt-6">Back to home</ButtonLink>
    </section>
  );
}
