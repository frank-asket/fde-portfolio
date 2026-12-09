"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { projects } from "../data/projects";

export function AppNav() {
  const path = usePathname();
  return (
    <nav className="app-tabs" aria-label="Apps">
      {projects.map((p) => (
        <Link key={p.slug} href={`/apps/${p.appSlug}`} aria-current={path === `/apps/${p.appSlug}` ? "page" : undefined}>
          <span>{p.number}</span> {p.title}
        </Link>
      ))}
    </nav>
  );
}

export function ErrorBox({ error, code }: { error?: string; code?: string }) {
  if (!error) return null;
  return (
    <div className="app-error" role="alert">
      <strong>{code === "not_configured" ? "Server not configured" : code === "rate_limited" ? "Slow down" : "Something went wrong"}</strong>
      <p>{error}</p>
      {code === "not_configured" && <p>Set <code>ANTHROPIC_API_KEY</code> in your hosting environment (see <code>.env.example</code>) and redeploy.</p>}
    </div>
  );
}

export function Trace({ items }: { items: { kind: string; text: string }[] }) {
  return (
    <ol className="trace" aria-label="Execution trace">
      {items.map((t, i) => (
        <li key={i} className={`trace-${t.kind}`}><b>{t.kind}</b> <span>{t.text}</span></li>
      ))}
    </ol>
  );
}

export function Page({ number, title, intro, children }: { number: string; title: string; intro: string; children: React.ReactNode }) {
  return (
    <section className="app-page">
      <div className="eyebrow">LIVE APP / {number}</div>
      <h1>{title}</h1>
      <p className="case-lede">{intro}</p>
      {children}
    </section>
  );
}
