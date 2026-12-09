export type ApiResult<T> = { data?: T; error?: string; code?: string };

export async function api<T>(url: string, body?: unknown, headers: Record<string, string> = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
    const json = await res.json();
    if (!res.ok) return { error: json.error ?? `Request failed (${res.status})`, code: json.code };
    return { data: json as T };
  } catch {
    return { error: "Network error. Check your connection and try again." };
  }
}
