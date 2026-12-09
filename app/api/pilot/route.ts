import { fail, guard, json, readJson, str } from "../../lib/http";
import { clearPilots, generatePilotSpec, listPilots } from "../../lib/pilot";

export async function GET() {
  return json({ pilots: listPilots() });
}

export async function DELETE() {
  clearPilots();
  return json({ pilots: [] });
}

export async function POST(req: Request) {
  const limited = guard(req, 2);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    const company = str(body.company ?? "Enterprise Prospect", "company", 80);
    const brief = str(body.brief, "brief", 2000);
    const monthlyTickets = Number(body.monthlyTickets) || 4000;
    const avgMinutesPerTicket = Number(body.avgMinutesPerTicket) || 8;
    const hourlyCostUsd = Number(body.hourlyCostUsd) || 28;
    const spec = await generatePilotSpec({ company, brief, monthlyTickets, avgMinutesPerTicket, hourlyCostUsd });
    return json({ spec, pilots: listPilots() });
  } catch (e) {
    return fail(e);
  }
}
