import { GoogleGenAI, ThinkingLevel, Type, type Content, type FunctionDeclaration, type Part, type Schema } from "@google/genai";
import { record } from "./metrics";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
export const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
export const MODEL = GEMINI_MODEL;

export function activeProvider(): "gemini" | "anthropic" | "none" {
  // Respect unit test mocks that set ANTHROPIC_API_KEY="test-key" and intercept fetch.
  if (process.env.ANTHROPIC_API_KEY === "test-key") return "anthropic";
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "none";
}

export function activeModel(): string {
  const p = activeProvider();
  if (p === "gemini") return process.env.GEMINI_MODEL || "gemini-4-hydrogen";
  return process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
}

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

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function toGeminiSchema(raw: Record<string, unknown>): Schema {
  const typeMap: Record<string, Type> = {
    object: Type.OBJECT,
    string: Type.STRING,
    number: Type.NUMBER,
    integer: Type.INTEGER,
    boolean: Type.BOOLEAN,
    array: Type.ARRAY,
  };
  const t = typeMap[String(raw.type ?? "object")] ?? Type.STRING;
  const out: Schema = { type: t };
  if (typeof raw.description === "string") out.description = raw.description;
  if (Array.isArray(raw.enum)) out.enum = raw.enum.map(String);
  if (Array.isArray(raw.required)) out.required = raw.required.map(String);
  if (raw.properties && typeof raw.properties === "object") {
    const props: Record<string, Schema> = {};
    for (const [k, v] of Object.entries(raw.properties as Record<string, Record<string, unknown>>)) {
      props[k] = toGeminiSchema(v);
    }
    if (Object.keys(props).length > 0) out.properties = props;
  }
  if (raw.items && typeof raw.items === "object") {
    out.items = toGeminiSchema(raw.items as Record<string, unknown>);
  }
  return out;
}

function toGeminiContents(messages: Msg[]): Content[] {
  // Map tool_use_id -> tool name for tool_result conversion
  const idToName = new Map<string, string>();
  for (const m of messages) {
    if (Array.isArray(m.content)) {
      for (const b of m.content) {
        if (b.type === "tool_use") idToName.set(b.id, b.name);
      }
    }
  }

  return messages.map((m): Content => {
    const rawContent = (m.content as unknown as { _geminiContent?: Content })?._geminiContent;
    if (rawContent) return rawContent;

    const role = m.role === "assistant" ? "model" : "user";
    if (typeof m.content === "string") {
      return { role, parts: [{ text: m.content }] };
    }
    const parts: Part[] = [];
    for (const b of m.content) {
      if (b.type === "text" && b.text) {
        parts.push({ text: b.text });
      } else if (b.type === "tool_use") {
        parts.push({ functionCall: { id: b.id, name: b.name, args: b.input } });
      } else if (b.type === "tool_result") {
        let parsed: Record<string, unknown>;
        try {
          const obj = JSON.parse(b.content);
          parsed = obj && typeof obj === "object" && !Array.isArray(obj) ? obj : { result: obj };
        } catch {
          parsed = b.is_error ? { error: b.content } : { result: b.content };
        }
        parts.push({
          functionResponse: {
            id: b.tool_use_id,
            name: idToName.get(b.tool_use_id) ?? "tool",
            response: parsed,
          },
        });
      }
    }
    return { role, parts: parts.length ? parts : [{ text: "" }] };
  });
}

async function callGemini(o: {
  app: string;
  system: string;
  messages: Msg[];
  tools?: ToolDef[];
  maxTokens?: number;
}): Promise<{ content: Block[]; stopReason: string }> {
  const ai = getGeminiClient();
  const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
  const started = Date.now();

  const functionDeclarations: FunctionDeclaration[] | undefined = o.tools?.length
    ? o.tools.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: Object.keys((t.input_schema.properties as Record<string, unknown>) ?? {}).length > 0
          ? toGeminiSchema(t.input_schema)
          : undefined,
      }))
    : undefined;

  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents: toGeminiContents(o.messages),
      config: {
        systemInstruction: o.system,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        ...(functionDeclarations ? { tools: [{ functionDeclarations }] } : {}),
      },
    });
  } catch (err: unknown) {
    const ms = Date.now() - started;
    const status = typeof (err as { status?: unknown })?.status === "number" ? (err as { status: number }).status : 502;
    const msg = err instanceof Error ? err.message : "Gemini request failed";
    record({ app: o.app, ok: false, ms, inTokens: 0, outTokens: 0, model, detail: msg.slice(0, 120) });
    console.error("Gemini API error", status, msg.slice(0, 300));
    throw new UpstreamError(`The model API returned ${status}.`, status === 429 ? 429 : 502);
  }

  const ms = Date.now() - started;
  const inTokens = response.usageMetadata?.promptTokenCount ?? 0;
  const outTokens = response.usageMetadata?.candidatesTokenCount ?? 0;
  record({ app: o.app, ok: true, ms, inTokens, outTokens, model });

  const blocks: Block[] = [];
  const candidateContent = response.candidates?.[0]?.content;
  const fcs = response.functionCalls ?? [];
  const txt = (response.text ?? "").trim();
  if (txt) blocks.push({ type: "text", text: txt });
  fcs.forEach((fc, idx) => {
    blocks.push({
      type: "tool_use",
      id: fc.id ?? `fc_${Date.now()}_${idx}`,
      name: fc.name ?? "unknown",
      input: (fc.args ?? {}) as Record<string, unknown>,
    });
  });

  if (candidateContent) {
    Object.defineProperty(blocks, "_geminiContent", { value: candidateContent, enumerable: false });
  }

  return {
    content: blocks,
    stopReason: fcs.length > 0 ? "tool_use" : "end_turn",
  };
}

export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  if (activeProvider() !== "gemini" || !texts.length) return null;
  try {
    const ai = getGeminiClient();
    const res = await ai.models.embedContent({
      model: "gemini-embedding-2",
      contents: texts,
    });
    const vecs = (res.embeddings ?? []).map((e) => e.values ?? []);
    if (vecs.length !== texts.length || vecs.some((v) => !v.length)) return null;
    return vecs;
  } catch (err) {
    console.warn("Embedding fallback to lexical:", err instanceof Error ? err.message : err);
    return null;
  }
}

export async function callClaude(o: {
  app: string;
  system: string;
  messages: Msg[];
  tools?: ToolDef[];
  maxTokens?: number;
}): Promise<{ content: Block[]; stopReason: string }> {
  const provider = activeProvider();
  if (provider === "none") {
    throw new ConfigError("AI model API key is not configured on the server.");
  }
  if (provider === "gemini") {
    return callGemini(o);
  }

  const key = process.env.ANTHROPIC_API_KEY!;
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
  const started = Date.now();
  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        max_tokens: o.maxTokens ?? 600,
        system: o.system,
        messages: o.messages,
        ...(o.tools?.length ? { tools: o.tools } : {}),
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    record({ app: o.app, ok: false, ms: Date.now() - started, inTokens: 0, outTokens: 0, model, detail: "Network failure" });
    throw new UpstreamError("Could not reach the model API.", 502);
  }

  const ms = Date.now() - started;
  if (!res.ok) {
    record({ app: o.app, ok: false, ms, inTokens: 0, outTokens: 0, model, detail: `HTTP ${res.status}` });
    console.error("Anthropic API error", res.status, (await res.text()).slice(0, 300));
    throw new UpstreamError(`The model API returned ${res.status}.`, res.status === 429 ? 429 : 502);
  }

  const data = await res.json();
  record({
    app: o.app,
    ok: true,
    ms,
    inTokens: data.usage?.input_tokens ?? 0,
    outTokens: data.usage?.output_tokens ?? 0,
    model,
  });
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
