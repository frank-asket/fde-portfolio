// Synthetic data for demonstration only.
export type Tenant = "public" | "hr" | "finance" | "engineering" | "custom";
export type Passage = {
  id: string;
  doc: string;
  section: string;
  text: string;
  tenant?: Tenant;
  updatedAt?: string;
};

export const corpus: Passage[] = [
  {
    id: "hb-2.1",
    doc: "Employee Handbook",
    section: "Leave Policy 2.1",
    tenant: "hr",
    updatedAt: "2026-10-12",
    text: "Eligible employees may request annual leave through their manager at least ten working days in advance.",
  },
  {
    id: "hb-2.3",
    doc: "Employee Handbook",
    section: "Leave Policy 2.3",
    tenant: "hr",
    updatedAt: "2026-10-12",
    text: "Sick leave does not require advance notice but should be reported to the manager on the first day of absence.",
  },
  {
    id: "hb-4.2",
    doc: "Employee Handbook",
    section: "Remote Work 4.2",
    tenant: "hr",
    updatedAt: "2026-11-01",
    text: "Employees may work remotely up to three days per week with manager approval and a secure network connection.",
  },
  {
    id: "ex-1.1",
    doc: "Expense Guide",
    section: "Reimbursement 1.1",
    tenant: "finance",
    updatedAt: "2026-09-20",
    text: "Submit expense claims within thirty days with itemized receipts. Claims without receipts are returned for correction.",
  },
  {
    id: "ex-1.4",
    doc: "Expense Guide",
    section: "Travel 1.4",
    tenant: "finance",
    updatedAt: "2026-09-20",
    text: "Flights and hotels must be booked through the approved travel portal. Exceptions need written approval from finance.",
  },
  {
    id: "sec-3.1",
    doc: "Security Policy",
    section: "Passwords 3.1",
    tenant: "public",
    updatedAt: "2026-11-15",
    text: "Passwords must be at least fourteen characters and stored in the approved password manager. Sharing passwords is not permitted.",
  },
  {
    id: "eng-1.2",
    doc: "Engineering Runbook",
    section: "Incident Response 1.2",
    tenant: "engineering",
    updatedAt: "2026-11-28",
    text: "Severity-1 production incidents require acknowledging the page within five minutes and posting status updates every fifteen minutes until mitigated.",
  },
  {
    id: "eng-2.1",
    doc: "Engineering Runbook",
    section: "Deployment Windows 2.1",
    tenant: "engineering",
    updatedAt: "2026-11-28",
    text: "Production deploys pause on Fridays after 14:00 UTC unless an incident lead approves a hotfix with a verified rollback plan.",
  },
  {
    id: "fin-3.2",
    doc: "Procurement Policy",
    section: "Vendor Onboarding 3.2",
    tenant: "finance",
    updatedAt: "2026-10-30",
    text: "New software vendors exceeding 5,000 USD annually require security review and dual sign-off from finance and legal before signing.",
  },
  {
    id: "pub-1.1",
    doc: "Workplace Guide",
    section: "IT Helpdesk 1.1",
    tenant: "public",
    updatedAt: "2026-11-10",
    text: "The IT helpdesk operates Monday to Friday from 08:00 to 18:00 UTC. Hardware replacements are dispatched within two business days.",
  },
];
