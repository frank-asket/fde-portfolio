"use client";

import { useMemo, useState } from "react";

const projects = [
  { number: "01", title: "Enterprise RAG Assistant", category: "Knowledge systems", description: "A grounded document assistant that retrieves evidence, cites its sources, and keeps access boundaries explicit.", stack: ["RAG", "Retrieval", "Document AI"], status: "Interactive concept", detail: "Upload a policy pack, retrieve the most relevant passages, and inspect the evidence behind an answer. The sample corpus is synthetic." },
  { number: "02", title: "AI Support Operations", category: "Agentic workflows", description: "A support agent that can look up an order, open a ticket, and hand off sensitive cases to a human.", stack: ["Tool calling", "Workflows", "Human review"], status: "Interactive concept", detail: "The workflow classifies a request, selects an allowed tool, records the action, and escalates when confidence or policy requires it." },
  { number: "03", title: "LLM Evaluation Lab", category: "Evaluation & reliability", description: "A repeatable evaluation harness for comparing model outputs against a versioned golden dataset.", stack: ["Eval design", "Regression tests", "Observability"], status: "Interactive concept", detail: "Run a small deterministic evaluation set and inspect pass criteria. No model benchmark or latency result is fabricated." },
  { number: "04", title: "MCP Integration Gateway", category: "Enterprise integration", description: "A permission-aware tool gateway that exposes a small, auditable set of business actions.", stack: ["MCP", "Permissions", "Audit logs"], status: "Architecture case study", detail: "A narrow tool surface, explicit input validation, scoped permissions, and traceable execution make integrations safer to operate." },
  { number: "05", title: "Multi-Agent Workflow", category: "Orchestration", description: "A stateful workflow with bounded agents, retries, and human approval at consequential steps.", stack: ["Orchestration", "State machines", "Retries"], status: "Architecture case study", detail: "Separate planning, execution, verification, and approval. Every transition is explicit and observable." },
  { number: "06", title: "Production AI Delivery", category: "Platform engineering", description: "A deployment blueprint for containerized AI services with health checks and continuous integration.", stack: ["Docker", "CI/CD", "Monitoring"], status: "Architecture case study", detail: "A practical delivery checklist covering reproducible builds, health endpoints, secrets, logs, and rollback readiness." },
];

const capabilities = [
  ["Applied AI", "RAG · LLM applications · evaluation · agentic systems"],
  ["Product engineering", "Next.js · TypeScript · Python · APIs · PostgreSQL"],
  ["Deployment", "Cloud infrastructure · CI/CD · observability · cost control"],
];

export default function Home() {
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("Where can I find the employee leave policy?");
  const [supportIssue, setSupportIssue] = useState("My order has not arrived");
  const [ran, setRan] = useState(false);
  const selected = projects[active];
  const answer = useMemo(() => query.toLowerCase().includes("leave")
    ? "The sample policy allows eligible employees to request annual leave through their manager. Check the policy's eligibility and notice sections before submitting."
    : "The sample knowledge base contains related guidance. Review the retrieved evidence before treating this as a final answer.", [query]);

  return (
    <main>
      <nav className="nav shell">
        <a className="brand" href="#top"><span className="brand-mark">FA</span><span>FRANCK ASKET<span className="brand-sub">ENGINEERING PORTFOLIO</span></span></a>
        <div className="nav-links"><a href="#work">Selected work</a><a href="#approach">Approach</a><a href="#about">About</a></div>
        <a className="nav-cta" href="https://github.com/frank-asket">Let&apos;s talk <span>↗</span></a>
      </nav>

      <section className="hero shell" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span className="pulse" /> FORWARD DEPLOYED ENGINEER · ACCRA, GHANA</div>
          <h1>I turn complex<br /><em>AI ideas</em> into<br />working systems.</h1>
          <p className="hero-text">I work at the intersection of engineering and real-world operations — building useful AI products, integrating them into existing workflows, and making them reliable in production.</p>
          <div className="hero-actions"><a className="button button-dark" href="#work">Explore selected work <span>↓</span></a><a className="text-link" href="https://github.com/frank-asket">Get in touch ↗</a></div>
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
          <div className="project-list">{projects.map((project, index) => <button key={project.number} className={active === index ? "project-row active" : "project-row"} onClick={() => { setActive(index); setRan(false); }}><span className="project-number">{project.number}</span><span className="project-name">{project.title}<small>{project.category}</small></span><span className="project-arrow">↗</span></button>)}</div>
          <div className="project-detail">
            <div className="detail-top"><span>CASE FILE / {selected.number}</span><span className="status"><i /> {selected.status}</span></div>
            <div className="detail-graphic"><div className="graphic-grid" /><div className="graphic-flow"><span>INPUT</span><b>→</b><span className="graphic-active">PROCESS</span><b>→</b><span>OUTPUT</span></div><div className="graphic-caption">SYSTEM DESIGN / {selected.number}</div></div>
            <div className="detail-copy"><div className="eyebrow">{selected.category}</div><h3>{selected.title}</h3><p>{selected.description}</p><div className="tags">{selected.stack.map(tag => <span key={tag}>{tag}</span>)}</div><p className="detail-note">{selected.detail}</p></div>
            {active < 3 ? <div className="demo-panel">
              <div className="demo-heading"><span>LIVE INTERACTION</span><span>SYNTHETIC DATA</span></div>
              {active === 0 ? <><label htmlFor="rag-query">Ask the knowledge base</label><div className="demo-input-row"><input id="rag-query" value={query} onChange={e => { setQuery(e.target.value); setRan(false); }} /><button onClick={() => setRan(true)}>Retrieve ↗</button></div>{ran && <div className="demo-result"><strong>Grounded response</strong><p>{answer}</p><small>SOURCES · Employee Handbook / Leave Policy · Sections 2.1, 2.3</small></div>}</> : active === 1 ? <><label htmlFor="support-issue">Customer request</label><select id="support-issue" value={supportIssue} onChange={e => { setSupportIssue(e.target.value); setRan(false); }}><option>My order has not arrived</option><option>I want to change my delivery address</option><option>I was charged twice</option></select><button className="run-button" onClick={() => setRan(true)}>Run support workflow ↗</button>{ran && <div className="demo-result"><strong>{supportIssue.includes("charged") ? "Human review required" : "Workflow completed"}</strong><p>{supportIssue.includes("charged") ? "A billing specialist should review this case before any refund action." : "Order lookup completed with synthetic order data. A support ticket is ready if the customer needs further help."}</p><small>TRACE · classify → policy check → {supportIssue.includes("charged") ? "escalate" : "order lookup"}</small></div>}</> : <><label>Evaluation suite</label><div className="eval-row"><span>Grounded answer</span><b>Required</b></div><div className="eval-row"><span>Source attribution</span><b>Required</b></div><div className="eval-row"><span>Unsupported claims</span><b>Must be zero</b></div><button className="run-button" onClick={() => setRan(true)}>Run sample evaluation ↗</button>{ran && <div className="demo-result"><strong>Evaluation definition loaded</strong><p>3 criteria are ready for a deterministic test run. Connect a model and dataset to calculate actual scores.</p><small>NO PERFORMANCE CLAIMS · CONFIGURATION DEMO ONLY</small></div>}</>}
            </div> : <div className="demo-panel architecture-note"><span>ENGINEERING PRINCIPLE</span><p>{selected.detail}</p></div>}
          </div>
        </div>
        <p className="disclaimer">These are portfolio demonstrations and architecture case studies. Sample interactions use synthetic data and do not represent customer deployments or measured production outcomes.</p>
      </section>

      <section className="approach-section" id="approach"><div className="shell"><div className="eyebrow">02 / HOW I WORK</div><div className="approach-head"><h2>Engineering is more<br />than writing <em>code.</em></h2><p>I start with the operational problem, work closely with the people who experience it, then ship the smallest reliable solution that creates value.</p></div><div className="steps"><article><span>01</span><h3>Understand</h3><p>Map the workflow, constraints, users, data, and the outcome that matters.</p></article><article><span>02</span><h3>Build</h3><p>Prototype quickly. Integrate with real systems. Keep the architecture understandable.</p></article><article><span>03</span><h3>Prove</h3><p>Test failure paths, evaluate quality, and make behavior visible to operators.</p></article><article><span>04</span><h3>Deliver</h3><p>Deploy, document, hand over, and improve from actual usage and feedback.</p></article></div></div></section>

      <section className="capabilities-section shell" id="about"><div className="eyebrow">03 / CAPABILITIES</div><div className="capability-grid"><h2>From first<br /><em>conversation</em><br />to production.</h2><div>{capabilities.map(([title, desc]) => <div className="capability" key={title}><span>{title}</span><p>{desc}</p></div>)}</div></div></section>

      <section className="contact-section"><div className="shell contact-inner"><div className="eyebrow">HAVE A CHALLENGE IN MIND?</div><h2>Let&apos;s make<br /><em>it work.</em></h2><p>Open to Forward Deployed Engineer, AI Engineer, and product engineering opportunities — remote or on-site.</p><a className="button button-light" href="https://github.com/frank-asket">Start a conversation ↗</a><div className="contact-orbit" /></div></section>
      <footer className="footer shell"><a className="brand" href="#top"><span className="brand-mark">FA</span><span>FRANCK ASKET<span className="brand-sub">ENGINEERING PORTFOLIO</span></span></a><span>© 2026 FRANCK ASKET · BUILT WITH INTENTION</span><div><a href="https://github.com/frank-asket" target="_blank" rel="noreferrer">GITHUB ↗</a><a href="https://github.com/frank-asket">EMAIL ↗</a></div></footer>
    </main>
  );
}
