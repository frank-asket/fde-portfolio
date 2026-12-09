import { record } from "./metrics";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

export class ConfigError extends Error {}
export class UpstreamError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export type ToolDef = { name: string; description: string; input_schema: Record<string, unknown> };
export type TextBlock = { type: "text"; text: string };
export type ToolUse = { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };
export type ToolResult = { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };
export type Block = TextBlock | ToolUse | ToolResult;
export type Msg = { role: "user" | "assistant"; content: string | Block[] };

export async function callClaude(o: {
  app: string;
  system: string;
  messages: Msg[];
  tools?: ToolDef[];
  maxTokens?: number;
}): Promise<{ content: Block[]; stopReason: string }> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new ConfigError("ANTHROPIC_API_KEY is not set on the server.");

  const started = Date.now();
  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: o.maxTokens ?? 600,
        system: o.system,
        messages: o.messages,
        ...(o.tools?.length ? { tools: o.tools } : {}),
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    record({ app: o.app, ok: false, ms: Date.now() - started, inTokens: 0, outTokens: 0 });
    throw new UpstreamError("Could not reach the model API.", 502);
  }

  const ms = Date.now() - started;
  if (!res.ok) {
    record({ app: o.app, ok: false, ms, inTokens: 0, outTokens: 0 });
    console.error("Anthropic API error", res.status, (await res.text()).slice(0, 300));
    throw new UpstreamError(`The model API returned ${res.status}.`, res.status === 429 ? 429 : 502);
  }

  const data = await res.json();
  record({ app: o.app, ok: true, ms, inTokens: data.usage?.input_tokens ?? 0, outTokens: data.usage?.output_tokens ?? 0 });
  return { content: data.content as Block[], stopReason: String(data.stop_reason) };
}

export const textOf = (c: Block[]) =>
  c.filter((b): b is TextBlock => b.type === "text").map((b) => b.text).join("\n").trim();

export function parseJson<T>(text: string): T | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as T;
  } catch {
    return null;
  }
}
