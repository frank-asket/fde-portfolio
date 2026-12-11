"use client";

import { useState } from "react";

const TOPICS = ["FDE Role", "2-Week AI Pilot", "Architecture Review", "General"] as const;
const CONTACT_EMAIL = "asketfranckolivieralex@gmail.com";

export function ContactSection() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [draftReady, setDraftReady] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const subject = encodeURIComponent(`Portfolio enquiry: ${topic}`);
    const body = encodeURIComponent(
      `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}`,
    );
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    setDraftReady(true);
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
            onClick={() => { setOpen((o) => !o); setDraftReady(false); }}
          >
            {open ? "Hide brief form" : "Start a conversation"} <span>↗</span>
          </button>
          <a className="contact-mail" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL} ↗
          </a>
        </div>

        {open && (
          <form className="contact-form" onSubmit={submit}>
            {draftReady ? (
              <div className="contact-success" role="status">
                <strong>Your email draft is ready.</strong>
                <p>Your email app should open with the brief filled in. Review it and press Send to complete delivery. If it did not open, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
                <button type="button" className="button button-light" onClick={() => setDraftReady(false)}>Edit brief</button>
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
                <button type="submit" className="button button-light">
                  Prepare email <span>→</span>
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
