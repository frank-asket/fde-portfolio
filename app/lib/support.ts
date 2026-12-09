// Synthetic orders and a rule-based workflow, for demonstration only.
export const requests = [
  "My order has not arrived",
  "I want to change my delivery address",
  "I was charged twice",
  "Please delete my account",
] as const;

export type Step = { name: string; detail: string; kind: "auto" | "human" };
export type Outcome = { title: string; summary: string; steps: Step[]; escalated: boolean };

const orders = { "A-1042": { status: "In transit", shipped: true }, "A-2077": { status: "Processing", shipped: false } };

export function runSupport(request: string): Outcome {
  const r = request.toLowerCase();
  if (r.includes("charged") || r.includes("refund") || r.includes("delete my account")) {
    return {
      title: "Human review required", escalated: true,
      summary: "This request involves money or account data, so policy requires a person to decide.",
      steps: [
        { name: "Classify", detail: r.includes("charged") ? "billing_dispute" : "account_change", kind: "auto" },
        { name: "Policy check", detail: "Sensitive intent: automatic action not allowed", kind: "auto" },
        { name: "Escalate", detail: "Case handed to a specialist with full trace", kind: "human" },
      ],
    };
  }
  if (r.includes("address")) {
    const o = orders["A-2077"];
    return {
      title: "Workflow completed", escalated: false,
      summary: `Order A-2077 is ${o.status.toLowerCase()} and has not shipped, so the address can be updated.`,
      steps: [
        { name: "Classify", detail: "address_change", kind: "auto" },
        { name: "Policy check", detail: "Allowed only before shipment", kind: "auto" },
        { name: "Tool: order_lookup", detail: "A-2077 → Processing, shipped=false", kind: "auto" },
        { name: "Tool: update_address", detail: "Address updated; confirmation recorded", kind: "auto" },
      ],
    };
  }
  if (r.includes("not arrived") || r.includes("order")) {
    const o = orders["A-1042"];
    return {
      title: "Workflow completed", escalated: false,
      summary: `Order A-1042 is ${o.status.toLowerCase()}. A support ticket can be opened if it is late.`,
      steps: [
        { name: "Classify", detail: "order_status", kind: "auto" },
        { name: "Policy check", detail: "Read-only lookup allowed", kind: "auto" },
        { name: "Tool: order_lookup", detail: "A-1042 → In transit", kind: "auto" },
      ],
    };
  }
  return {
    title: "Human review required", escalated: true,
    summary: "The request did not match a known intent, so it was escalated.",
    steps: [
      { name: "Classify", detail: "unknown", kind: "auto" },
      { name: "Escalate", detail: "Unknown intents always go to a person", kind: "human" },
    ],
  };
}
