"use client";

import { useState } from "react";
import Link from "next/link";
import { projects } from "./data/projects";
import { RagDemo, SupportDemo, EvalDemo, GatewayDemo, WorkflowDemo, DeliveryDemo, IngestionDemo, PilotDemo } from "./components/Demos";
import { ContactSection } from "./components/ContactSection";

const capabilities = [
  ["Applied AI", "RAG · LLM applications · evaluation · agentic systems"],
  ["Product engineering", "Next.js · TypeScript · Python · APIs · PostgreSQL"],
  ["Deployment", "Cloud infrastructure · CI/CD · observability · cost control"],
];

export default function Home() {
  const [active, setActive] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const selected = projects[active];

  return (
    <main>
      <nav className="nav shell">
        <a className="brand" href="#top"><span className="brand-mark">FA</span><span>FRANCK ASKET<span className="brand-sub">ENGINEERING PORTFOLIO</span></span></a>
        <div className="nav-links"><a href="#work">Selected work</a><a href="#approach">Approach</a><a href="#about">About</a></div>
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span /><span />
        </button>
        <div id="mobile-navigation" className={menuOpen ? "mobile-nav-panel is-open" : "mobile-nav-panel"} aria-hidden={!menuOpen}>
          <a href="#work" onClick={() => setMenuOpen(false)}>Selected work</a>
          <a href="#approach" onClick={() => setMenuOpen(false)}>Approach</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>Let&apos;s talk ↗</a>
        </div>
        <a className="nav-cta" href="#contact">Let&apos;s talk <span>↗</span></a>
      </nav>

      <section className="hero shell" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span className="pulse" /> FORWARD DEPLOYED ENGINEER · ACCRA, GHANA</div>
          <h1>I turn complex<br /><em>AI ideas</em> into<br />working systems.</h1>
          <p className="hero-text">I work at the intersection of engineering and real-world operations — building useful AI products, integrating them into existing workflows, and making them reliable in production.</p>
          <div className="hero-actions"><a className="button button-dark" href="#work">Explore selected work <span>↓</span></a><a className="text-link" href="#contact">Get in touch ↗</a></div>
          <div className="hero-meta"><span>7+ YEARS BUILDING SOFTWARE</span><span>AI SYSTEMS · FULL-STACK · DELIVERY</span></div>
        </div>
        <div className="hero-art" aria-label="Abstract system architecture illustration">
          <div className="art-top"><span>FIELD NOTES / 001</span><span>BUILD · DEPLOY · LEARN</span></div>
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" />
          <div className="core"><div className="core-inner"><span>FA</span><small>ENGINEERING<br />SYSTEMS</small></div></div>
          <div className="node node-a"><i /> INPUT</div><div className="node node-b"><i /> CONTEXT</div><div className="node node-c"><i /> ACTION</div><div className="node node-d"><i /> FEEDBACK</div>
          <div className="art-bottom"><span>HUMAN-CENTERED ENGINEERING</span><span>GH / 2026</span></div>
        </div>
      </section>

      <section className="trust-strip"><div className="shell trust-inner"><span>BUILT ACROSS THE STACK</span><div>PRODUCT ENGINEERING</div><div>APPLIED AI</div><div>ENTERPRISE INTEGRATION</div><div>PRODUCTION DELIVERY</div></div></section>

      <section className="work-section shell" id="work">
        <div className="section-head"><div><div className="eyebrow">01 / SELECTED WORK</div><h2>Systems built for<br /><em>the real world.</em></h2></div><p>Practical demonstrations of how I approach AI engineering: clear boundaries, useful workflows, measurable behavior, and thoughtful delivery.</p></div>
        <div className="work-layout">
          <div className="project-list">{projects.map((project, index) => <button key={project.number} className={active === index ? "project-row active" : "project-row"} onClick={() => setActive(index)} aria-pressed={active === index}><span className="project-number">{project.number}</span><span className="project-name">{project.title}<small>{project.category}</small></span><span className="project-arrow">↗</span></button>)}</div>
          <div className="project-detail">
            <div className="detail-top"><span>CASE FILE / {selected.number}</span><span className="status"><i /> {selected.status}</span></div>
            <div className="detail-graphic"><div className="graphic-grid" /><div className="graphic-flow"><span>INPUT</span><b>→</b><span className="graphic-active">PROCESS</span><b>→</b><span>OUTPUT</span></div><div className="graphic-caption">SYSTEM DESIGN / {selected.number}</div></div>
            <div className="detail-copy"><div className="eyebrow">{selected.category}</div><h3>{selected.title}</h3><p>{selected.description}</p><div className="tags">{selected.stack.map(tag => <span key={tag}>{tag}</span>)}</div><p className="detail-note">{selected.detail}</p><div className="link-row"><Link className="case-link" href={`/apps/${selected.appSlug}`}>Open the live app →</Link><Link className="case-link alt" href={`/projects/${selected.slug}`}>Read the case study</Link></div></div>
            <div className="demo-panel"><div className="demo-heading"><span>{active === 5 ? "LIVE PROBE" : "OFFLINE PREVIEW · NO MODEL"}</span><span>SYNTHETIC DATA</span></div>{active === 0 ? <RagDemo /> : active === 1 ? <SupportDemo /> : active === 2 ? <EvalDemo /> : active === 3 ? <GatewayDemo /> : active === 4 ? <WorkflowDemo /> : active === 5 ? <DeliveryDemo /> : active === 6 ? <IngestionDemo /> : <PilotDemo />}</div>
          </div>
        </div>
        <p className="disclaimer">These are portfolio demonstrations and architecture case studies. Sample interactions use synthetic data and do not represent customer deployments or measured production outcomes.</p>
      </section>

      <section className="approach-section" id="approach"><div className="shell"><div className="eyebrow">02 / HOW I WORK</div><div className="approach-head"><h2>Engineering is more<br />than writing <em>code.</em></h2><p>I start with the operational problem, work closely with the people who experience it, then ship the smallest reliable solution that creates value.</p></div><div className="steps"><article><span>01</span><h3>Understand</h3><p>Map the workflow, constraints, users, data, and the outcome that matters.</p></article><article><span>02</span><h3>Build</h3><p>Prototype quickly. Integrate with real systems. Keep the architecture understandable.</p></article><article><span>03</span><h3>Prove</h3><p>Test failure paths, evaluate quality, and make behavior visible to operators.</p></article><article><span>04</span><h3>Deliver</h3><p>Deploy, document, hand over, and improve from actual usage and feedback.</p></article></div></div></section>

      <section className="capabilities-section shell" id="about"><div className="eyebrow">03 / CAPABILITIES</div><div className="capability-grid"><h2>From first<br /><em>conversation</em><br />to production.</h2><div>{capabilities.map(([title, desc]) => <div className="capability" key={title}><span>{title}</span><p>{desc}</p></div>)}</div></div></section>

      <ContactSection />
      <footer className="footer shell"><a className="brand" href="#top"><span className="brand-mark">FA</span><span>FRANCK ASKET<span className="brand-sub">ENGINEERING PORTFOLIO</span></span></a><span>© 2026 FRANCK ASKET · BUILT WITH INTENTION</span><div><a href="https://github.com/frank-asket" target="_blank" rel="noreferrer">GITHUB ↗</a><a href="mailto:asketfranckolivieralex@gmail.com">EMAIL ↗</a></div></footer>
    </main>
  );
}
