"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, Droplets } from "lucide-react";
import { navLinks, site } from "@/data/site";
import { ButtonLink } from "@/components/ui/ButtonLink";

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy text-white">
            <Droplets size={18} aria-hidden />
          </span>
          {site.name}
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} className="text-sm font-medium text-muted hover:text-navy">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link href="/login" className="text-sm font-medium text-muted hover:text-navy">Log in</Link>
          <ButtonLink href="/book">Book a Wash</ButtonLink>
        </div>

        <button
          className="rounded-lg p-2 md:hidden"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-line bg-white px-5 pb-5 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col">
            {navLinks.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="border-b border-line py-3 text-base font-medium">
                {l.label}
              </Link>
            ))}
            <Link href="/login" onClick={() => setOpen(false)} className="py-3 text-base font-medium">Log in</Link>
          </nav>
          <ButtonLink href="/book" className="mt-2 w-full">Book a Wash</ButtonLink>
        </div>
      )}
    </header>
  );
}
