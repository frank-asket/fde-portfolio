// Scripted fake of the Anthropic Messages API. No network, no key needed.
type Reply = { text?: string; tool_use?: { name: string; input: Record<string, unknown> }[]; status?: number };
export const calls: { tools: string[]; body: Record<string, unknown> }[] = [];
let queue: Reply[] = [];
let n = 0;

export function script(...replies: Reply[]) { queue = [...replies]; calls.length = 0; }

export function install() {
  process.env.ANTHROPIC_API_KEY = "test-key";
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    calls.push({ body, tools: (body.tools ?? []).map((t: { name: string }) => t.name) });
    const r = queue.shift();
    if (!r) throw new Error("mock: no scripted reply left");
    if (r.status && r.status !== 200) return new Response("upstream failure details", { status: r.status });
    const content: unknown[] = [];
    if (r.text) content.push({ type: "text", text: r.text });
    for (const t of r.tool_use ?? []) content.push({ type: "tool_use", id: `tu_${++n}`, name: t.name, input: t.input });
    return new Response(JSON.stringify({ content, stop_reason: r.tool_use ? "tool_use" : "end_turn", usage: { input_tokens: 10, output_tokens: 5 } }), { status: 200 });
  }) as typeof fetch;
}
