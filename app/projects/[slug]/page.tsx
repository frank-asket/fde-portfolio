import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject, projects } from "../../data/projects";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = getProject((await params).slug);
  if (!project) return {};
  return { title: `${project.title} — Franck Asket`, description: project.description };
}

export default async function CaseStudy({ params }: Props) {
  const project = getProject((await params).slug);
  if (!project) notFound();
  const index = projects.findIndex((p) => p.slug === project.slug);
  const next = projects[(index + 1) % projects.length];

  return (
    <main>
      <nav className="nav shell">
        <Link className="brand" href="/"><span className="brand-mark">FA</span><span>FRANCK ASKET<span className="brand-sub">ENGINEERING PORTFOLIO</span></span></Link>
        <Link className="nav-cta" href="/#work">← All work</Link>
      </nav>

      <article className="case shell">
        <div className="eyebrow">CASE FILE / {project.number} · {project.category.toUpperCase()}</div>
        <h1>{project.title}</h1>
        <p className="case-lede">{project.description}</p>
        <div className="tags">{project.stack.map((t) => <span key={t}>{t}</span>)}<span>{project.status}</span></div>

        <section><h2>The problem</h2><p>{project.problem}</p></section>

        <section>
          <h2>How it works</h2>
          <ol className="case-flow">
            {project.flow.map((f, i) => (
              <li key={f.step}><span>{String(i + 1).padStart(2, "0")}</span><div><h3>{f.step}</h3><p>{f.note}</p></div></li>
            ))}
          </ol>
        </section>

        <section>
          <h2>Design decisions</h2>
          <div className="case-grid">
            {project.decisions.map((d) => <div key={d.title}><h3>{d.title}</h3><p>{d.body}</p></div>)}
          </div>
        </section>

        <section>
          <h2>Failure modes</h2>
          <table className="case-table">
            <thead><tr><th>Risk</th><th>Mitigation</th></tr></thead>
            <tbody>{project.failureModes.map((f) => <tr key={f.risk}><td>{f.risk}</td><td>{f.mitigation}</td></tr>)}</tbody>
          </table>
        </section>

        <section>
          <h2>What I would build next</h2>
          <ul className="case-next">{project.nextSteps.map((n) => <li key={n}>{n}</li>)}</ul>
        </section>

        <p className="disclaimer">Portfolio case study. Any demo on the home page uses synthetic data and makes no claim about customer deployments or measured production results.</p>
        <Link className="button button-dark" href={`/projects/${next.slug}`}>Next: {next.title} <span>→</span></Link>
      </article>
    </main>
  );
}
