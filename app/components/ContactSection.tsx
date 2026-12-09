"use client";

import { useState } from "react";
import { api } from "../lib/client";

const TOPICS = ["FDE Role", "2-Week AI Pilot", "Architecture Review", "General"] as const;

export function ContactSection() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentId, setSentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await api<{ ok: boolean; id: string }>("/api/contact", { name, email, topic, message });
    if (r.error) setError(r.error);
    else if (r.data) {
      setSentId(r.data.id);
      setName("");
      setEmail("");
      setMessage("");
    }
    setBusy(false);
  }

  return (
    <section className="contact-section" id="contact">
      <div className="shell contact-inner">
        <div className="eyebrow"><span className="pulse" /> HAVE A CHALLENGE IN MIND?</div>
        <h2>Let&apos;s make<br /><em>it work.</em></h2>
        <p>Open to Forward Deployed Engineer, AI Engineer, and product engineering opportunities — remote or on-site.</p>

        <div className="contact-actions">
          <button
            type="button"
            className="button button-light"
            onClick={() => { setOpen((o) => !o); setSentId(null); }}
          >
            {open ? "Hide brief form" : "Start a conversation"} <span>↗</span>
          </button>
          <a className="contact-mail" href="mailto:asketfranckolivieralex@gmail.com">
            asketfranckolivieralex@gmail.com ↗
          </a>
        </div>

        {open && (
          <form className="contact-form" onSubmit={submit}>
            {sentId ? (
              <div className="contact-success" role="status">
                <strong>Brief received ({sentId})</strong>
                <p>Thanks for reaching out. You can also email directly at asketfranckolivieralex@gmail.com.</p>
              </div>
            ) : (
              <>
                <div className="grid-two">
                  <div>
                    <label htmlFor="c-name">Name</label>
                    <input id="c-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
                  </div>
                  <div>
                    <label htmlFor="c-email">Work email</label>
                    <input id="c-email" type="email" required maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
                  </div>
                </div>
                <label htmlFor="c-topic">Topic</label>
                <select id="c-topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <label htmlFor="c-msg">Challenge or role details</label>
                <textarea id="c-msg" required minLength={10} maxLength={1200} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Share the problem, workflow, or role you are hiring for…" />
                {error && <p className="contact-err">{error}</p>}
                <button type="submit" className="button button-light" disabled={busy}>
                  {busy ? "Sending…" : "Send brief"} <span>→</span>
                </button>
              </>
            )}
          </form>
        )}

        <div className="contact-orbit" aria-hidden="true">
          <span className="c-ring c-ring-outer" />
          <span className="c-ring c-ring-mid" />
          <span className="c-ring c-ring-inner" />
          <span className="c-core" />
          <span className="c-sat c-sat-a" />
          <span className="c-sat c-sat-b" />
        </div>
      </div>
    </section>
  );
}
