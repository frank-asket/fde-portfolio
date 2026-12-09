import { fail, guard, json, readJson, str, ValidationError } from "../../lib/http";

export type ContactInquiry = {
  id: string;
  at: string;
  name: string;
  email: string;
  topic: string;
  message: string;
};

const TOPICS = new Set(["FDE Role", "2-Week AI Pilot", "Architecture Review", "General"]);
const g = globalThis as unknown as { __inquiries?: ContactInquiry[]; __inqSeq?: number };
const store = (g.__inquiries ??= []);
g.__inqSeq ??= 0;

export async function GET() {
  return json({ count: store.length });
}

export async function POST(req: Request) {
  const limited = guard(req, 1);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    const name = str(body.name, "name", 80);
    const email = str(body.email, "email", 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError("Please enter a valid email address.");
    const topic = typeof body.topic === "string" && TOPICS.has(body.topic) ? body.topic : "General";
    const message = str(body.message, "message", 1200, 10);

    const entry: ContactInquiry = {
      id: `INQ-${++g.__inqSeq!}`,
      at: new Date().toISOString(),
      name,
      email,
      topic,
      message,
    };
    store.unshift(entry);
    if (store.length > 50) store.pop();
    return json({ ok: true, id: entry.id, receivedAt: entry.at });
  } catch (e) {
    return fail(e);
  }
}
