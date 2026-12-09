"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page } from "../../components/AppUI";

type PilotSpec = {
  id: string;
  at: string;
  company: string;
  problemStatement: string;
  inScope: string[];
  outOfScope: string[];
  architectureBoundary: string;
  successMetrics: string[];
  week1Plan: string[];
  week2Plan: string[];
  risks: { risk: string; mitigation: string }[];
  economics: {
    currentMonthlyCostUsd: number;
    projectedAutomatedShare: number;
    aiMonthlyCostUsd: number;
    netMonthlySavingsUsd: number;
    hoursSavedPerMonth: number;
    paybackWeeks: number;
  };
};

const BRIEFS = [
  {
    company: "Volta Logistics",
    monthlyTickets: 6500,
    avgMinutes: 9,
    hourlyRate: 24,
    brief: "Our ops team handles 6,500 WhatsApp and email delivery inquiries a month. Agents copy tracking IDs from a legacy PostgreSQL ERP into Zendesk, and occasionally leak customer phone numbers or issue duplicate refunds when tired. We want a 2-week pilot that handles order status and address updates safely, while keeping refunds strictly manual.",
  },
  {
    company: "GoldCoast FinOps",
    monthlyTickets: 2400,
    avgMinutes: 14,
    hourlyRate: 42,
    brief: "Finance analysts spend hours answering internal Slack questions about procurement thresholds, vendor onboarding, and travel exceptions across 40 PDF policy docs. Different departments have different policy access. They need grounded answers with exact citations and zero hallucinated approval limits.",
  },
];

export default function PilotApp() {
  const [company, setCompany] = useState(BRIEFS[0].company);
  const [brief, setBrief] = useState(BRIEFS[0].brief);
  const [monthlyTickets, setMonthlyTickets] = useState(BRIEFS[0].monthlyTickets);
  const [avgMinutes, setAvgMinutes] = useState(BRIEFS[0].avgMinutes);
  const [hourlyRate, setHourlyRate] = useState(BRIEFS[0].hourlyRate);
  const [busy, setBusy] = useState(false);
  const [spec, setSpec] = useState<PilotSpec | null>(null);
  const [history, setHistory] = useState<PilotSpec[]>([]);
  const [err, setErr] = useState<{ error?: string; code?: string }>({});

  useEffect(() => {
    api<{ pilots: PilotSpec[] }>("/api/pilot").then((r) => {
      if (r.data?.pilots?.length) {
        setHistory(r.data.pilots);
        setSpec(r.data.pilots[0]);
      }
    });
  }, []);

  async function generate() {
    setBusy(true);
    setErr({});
    const r = await api<{ spec: PilotSpec; pilots: PilotSpec[] }>("/api/pilot", {
      company,
      brief,
      monthlyTickets,
      avgMinutesPerTicket: avgMinutes,
      hourlyCostUsd: hourlyRate,
    });
    if (r.error) setErr(r);
    else if (r.data) {
      setSpec(r.data.spec);
      setHistory(r.data.pilots);
    }
    setBusy(false);
  }

  return (
    <Page
      number="08"
      title="FDE Pilot Scoping & Unit Economics"
      intro="Turns a messy customer discovery brief into a bounded 2-week pilot specification—in-scope deliverables, explicit exclusions, architecture boundaries, exit criteria, and unit-economics ROI."
    >
      <div className="app-card">
        <label>Sample discovery call notes</label>
        <div className="chips" style={{ marginTop: 4, marginBottom: 12 }}>
          {BRIEFS.map((b) => (
            <button
              key={b.company}
              onClick={() => {
                setCompany(b.company);
                setBrief(b.brief);
                setMonthlyTickets(b.monthlyTickets);
                setAvgMinutes(b.avgMinutes);
                setHourlyRate(b.hourlyRate);
              }}
            >
              {b.company}
            </button>
          ))}
        </div>

        <label htmlFor="p-co">Customer / account name</label>
        <input id="p-co" maxLength={80} value={company} onChange={(e) => setCompany(e.target.value)} />

        <label htmlFor="p-brief">Discovery notes or RFP brief</label>
        <textarea id="p-brief" rows={5} maxLength={2000} value={brief} onChange={(e) => setBrief(e.target.value)} />

        <div className="grid-two" style={{ marginTop: 12 }}>
          <div>
            <label htmlFor="p-vol">Monthly request volume</label>
            <input id="p-vol" type="number" min={100} max={5000000} value={monthlyTickets} onChange={(e) => setMonthlyTickets(Number(e.target.value))} />
          </div>
          <div>
            <label htmlFor="p-min">Avg human handling time (minutes)</label>
            <input id="p-min" type="number" min={1} max={180} value={avgMinutes} onChange={(e) => setAvgMinutes(Number(e.target.value))} />
          </div>
        </div>
        <div style={{ marginTop: 8 }}>
          <label htmlFor="p-rate">Loaded operator hourly cost (USD)</label>
          <input id="p-rate" type="number" min={5} max={300} value={hourlyRate} onChange={(e) => setHourlyRate(Number(e.target.value))} />
        </div>

        <button className="run-button" onClick={generate} disabled={busy || !brief.trim()}>
          {busy ? "Scoping 2-week pilot…" : "Generate pilot spec & ROI ↗"}
        </button>
      </div>

      <ErrorBox {...err} />

      {spec && (
        <div className="app-card" aria-live="polite">
          <div className="row-between">
            <strong>{spec.id}: {spec.company} — 2-Week Pilot Spec</strong>
            <span className="hint">{spec.at.slice(0, 10)}</span>
          </div>
          <p className="answer">{spec.problemStatement}</p>

          <h3>Unit economics model (conservative 65% routine automation)</h3>
          <div className="tags">
            <span>Current human spend: ${spec.economics.currentMonthlyCostUsd.toLocaleString()}/mo</span>
            <span>Projected AI + infra: ${spec.economics.aiMonthlyCostUsd.toLocaleString()}/mo</span>
            <span>Net monthly savings: ${spec.economics.netMonthlySavingsUsd.toLocaleString()}/mo</span>
            <span>Hours reclaimed: {spec.economics.hoursSavedPerMonth} hrs/mo</span>
            <span>Pilot payback: ~{spec.economics.paybackWeeks} wks</span>
          </div>

          <h3>Architecture &amp; safety boundary</h3>
          <p>{spec.architectureBoundary}</p>

          <div className="grid-two" style={{ marginTop: 12 }}>
            <div>
              <h3>In scope (2 weeks)</h3>
              <ul className="evidence">{spec.inScope.map((x, i) => <li key={i}><b className="ok">✓</b> {x}</li>)}</ul>
            </div>
            <div>
              <h3>Explicitly out of scope</h3>
              <ul className="evidence">{spec.outOfScope.map((x, i) => <li key={i}><b className="bad">✕</b> {x}</li>)}</ul>
            </div>
          </div>

          <div className="grid-two" style={{ marginTop: 12 }}>
            <div>
              <h3>Week 1 milestones</h3>
              <ul className="evidence">{spec.week1Plan.map((x, i) => <li key={i}><b>W1</b> {x}</li>)}</ul>
            </div>
            <div>
              <h3>Week 2 milestones</h3>
              <ul className="evidence">{spec.week2Plan.map((x, i) => <li key={i}><b>W2</b> {x}</li>)}</ul>
            </div>
          </div>

          <h3>Exit criteria</h3>
          <ul className="evidence">{spec.successMetrics.map((m, i) => <li key={i}>{m}</li>)}</ul>

          <h3>Key deployment risks</h3>
          <table className="case-table">
            <thead><tr><th>Risk</th><th>Mitigation</th></tr></thead>
            <tbody>{spec.risks.map((r, i) => <tr key={i}><td>{r.risk}</td><td>{r.mitigation}</td></tr>)}</tbody>
          </table>
        </div>
      )}

      {history.length > 1 && (
        <div className="app-card">
          <strong>Scoped pilots ({history.length})</strong>
          <ul className="evidence">
            {history.map((p) => (
              <li key={p.id} className="row-between">
                <span><b>{p.id}</b> {p.company} — est. ${p.economics.netMonthlySavingsUsd.toLocaleString()}/mo net savings</span>
                <button type="button" className="link-btn" onClick={() => setSpec(p)}>View spec</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Page>
  );
}
