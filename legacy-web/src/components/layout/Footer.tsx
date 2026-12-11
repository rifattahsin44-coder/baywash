import Link from "next/link";
import { Mail, Phone, Clock } from "lucide-react";
import { navLinks, site } from "@/data/site";

export function Footer() {
  return (
    <footer className="bg-navy text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-3">
        <div>
          <p className="font-display text-xl font-semibold">{site.name}</p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/70">{site.tagline}. We wash your car at your parking bay.</p>
        </div>
        <div>
          <p className="text-sm font-semibold">Explore</p>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            {navLinks.map((l) => (
              <li key={l.href}><Link href={l.href} className="hover:text-white">{l.label}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Contact (placeholders)</p>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            <li className="flex items-center gap-2"><Phone size={15} aria-hidden />{site.phone}</li>
            <li className="flex items-center gap-2"><Mail size={15} aria-hidden />{site.email}</li>
            <li className="flex items-center gap-2"><Clock size={15} aria-hidden />{site.hours}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">
        © {site.copyrightYear} {site.name}. Sample content for development.
      </div>
    </footer>
  );
}
