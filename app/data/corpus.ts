// Synthetic data for demonstration only.
export type Passage = { id: string; doc: string; section: string; text: string };

export const corpus: Passage[] = [
  { id: "hb-2.1", doc: "Employee Handbook", section: "Leave Policy 2.1", text: "Eligible employees may request annual leave through their manager at least ten working days in advance." },
  { id: "hb-2.3", doc: "Employee Handbook", section: "Leave Policy 2.3", text: "Sick leave does not require advance notice but should be reported to the manager on the first day of absence." },
  { id: "hb-4.2", doc: "Employee Handbook", section: "Remote Work 4.2", text: "Employees may work remotely up to three days per week with manager approval and a secure network connection." },
  { id: "ex-1.1", doc: "Expense Guide", section: "Reimbursement 1.1", text: "Submit expense claims within thirty days with itemized receipts. Claims without receipts are returned for correction." },
  { id: "ex-1.4", doc: "Expense Guide", section: "Travel 1.4", text: "Flights and hotels must be booked through the approved travel portal. Exceptions need written approval from finance." },
  { id: "sec-3.1", doc: "Security Policy", section: "Passwords 3.1", text: "Passwords must be at least fourteen characters and stored in the approved password manager. Sharing passwords is not permitted." },
];
