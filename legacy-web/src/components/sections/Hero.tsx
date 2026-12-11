import { MapPin, CalendarClock, Banknote } from "lucide-react";
import { ButtonLink } from "@/components/ui/ButtonLink";

// The hero shows a sample booking slip pinned to a parking bay,
// because the service is about coming to the customer's own bay.
export function Hero() {
  return (
    <section className="bg-navy text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:grid-cols-2 md:py-24">
        <div>
          <h1 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            Your car, washed right where it&apos;s parked.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/75">
            Book a professional wash online. Our team comes to your residential parking bay in Dubai, so you never have to queue at a car wash centre.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/book">Book a Wash</ButtonLink>
            <ButtonLink href="/services" variant="light">View packages</ButtonLink>
          </div>
        </div>

        {/* Parking bay: dashed lines like painted bay markings */}
        <div className="slip-in mx-auto w-full max-w-sm">
          <div className="rounded-xl border-2 border-dashed border-white/30 p-5 pb-8">
            <div className="rounded-lg bg-white p-5 text-navy shadow-xl">
              <div className="flex items-center justify-between">
                <p className="font-display text-lg font-semibold">Premium Wash</p>
                <span className="rounded-full bg-teal-tint px-2.5 py-1 text-xs font-semibold text-teal-dark">Confirmed</span>
              </div>
              <ul className="mt-4 space-y-3 text-sm text-muted">
                <li className="flex items-start gap-3"><MapPin size={16} className="mt-0.5 shrink-0 text-teal" aria-hidden />Sample Community, Building 12, Bay P2-114</li>
                <li className="flex items-start gap-3"><CalendarClock size={16} className="mt-0.5 shrink-0 text-teal" aria-hidden />Tomorrow, 9:00 to 10:15 AM</li>
                <li className="flex items-start gap-3"><Banknote size={16} className="mt-0.5 shrink-0 text-teal" aria-hidden />AED 95, cash on service</li>
              </ul>
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Sample booking for illustration</p>
            </div>
            <p className="mt-4 text-center text-xs text-white/60">Bay P2-114</p>
          </div>
        </div>
      </div>
    </section>
  );
}
