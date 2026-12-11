import Link from "next/link";

type Props = {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "light";
  className?: string;
};

const styles = {
  primary: "bg-teal text-white hover:bg-teal-dark",
  secondary: "border border-navy/20 text-navy hover:border-navy hover:bg-mist",
  light: "bg-white text-navy hover:bg-mist",
};

// One button style used everywhere, so calls to action look consistent.
export function ButtonLink({ href, children, variant = "primary", className = "" }: Props) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center rounded-lg px-5 py-3 text-sm font-semibold transition-colors ${styles[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}
