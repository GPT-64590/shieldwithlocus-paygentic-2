import Link from "next/link";
import { ShieldMark } from "@/components/ui/shield-wordmark";
import { LocusWordmark } from "@/components/ui/locus-wordmark";

export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 py-12 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <Link href="/" className="inline-flex items-center gap-2" aria-label="ShieldWithLocus">
            <ShieldMark size={20} className="text-primary" />
            <span className="type-wordmark text-foreground">ShieldWith</span>
            <LocusWordmark className="text-foreground" height={16} />
          </Link>
          <p className="max-w-sm type-body-sm text-muted-foreground">
            Runtime security monitoring for solo builders on BuildWithLocus. Built during
            Paygentic Week 2 by Athena.
          </p>
        </div>
        <FooterCol title="Product" items={[
          { label: "Detect", href: "#detect" },
          { label: "Contain", href: "#contain" },
          { label: "Report", href: "#report" },
          { label: "Try the demo", href: "/login" },
        ]} />
        <FooterCol title="Context" items={[
          { label: "FAQ", href: "#faq" },
          { label: "Honest limits", href: "#faq" },
        ]} />
        <FooterCol title="Platform" items={[
          { label: "BuildWithLocus", href: "https://beta.buildwithlocus.com", external: true },
          { label: "GitHub source", href: "https://github.com/GPT-64590/shieldwithlocus-paygentic-2", external: true },
          { label: "Contact", href: "mailto:hi@shieldwithlocus.dev" },
        ]} />
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 type-caption text-muted-foreground">
          <span>Beta &middot; built on BuildWithLocus</span>
          <span>&copy; 2026 ShieldWithLocus</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  items,
}: {
  title: string;
  items: Array<{ label: string; href: string; external?: boolean }>;
}) {
  return (
    <div className="space-y-3">
      <div className="type-caption text-muted-foreground">{title}</div>
      <ul className="space-y-2">
        {items.map((i) => (
          <li key={i.label}>
            {i.external ? (
              <a
                href={i.href}
                target="_blank"
                rel="noreferrer"
                className="type-body-sm text-foreground transition-colors hover:text-primary"
              >
                {i.label}
              </a>
            ) : (
              <Link
                href={i.href}
                className="type-body-sm text-foreground transition-colors hover:text-primary"
              >
                {i.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
