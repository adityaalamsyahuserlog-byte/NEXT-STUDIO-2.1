import "server-only";
import {
  LlmRotatableError,
  type DecryptedLlmKey,
} from "@/llm-keys/rotation";
import type { LlmProvider } from "@/llm-keys/schemas";

const DEFAULT_MODELS: Record<LlmProvider, string> = {
  gemini: "gemini-3.8-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  groq: "openai/gpt-oss-20b",
  openrouter: "openrouter/auto",
  custom: "gpt-4o-mini",
};

const OPENAI_COMPAT_ENDPOINTS: Partial<Record<LlmProvider, string>> = {
  openai: "https://api.openai.com/v1/chat/completions",
  groq: "https://api.groq.com/openai/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
};

export interface LlmTextResponse {
  text: string;
  model: string;
}

function handleHttpError(status: number, bodyText: string, provider: LlmProvider): never {
  const short = bodyText.slice(0, 200);
  if (status === 429 || status === 503 || status === 502 || status === 504 || status === 500) {
    throw new LlmRotatableError(
      `${provider} HTTP ${status}: ${short}`,
      { isRateLimit: status === 429 },
    );
  }
  if (status === 401 || status === 403 || status === 404) {
    throw new LlmRotatableError(
      `${provider} HTTP ${status}: ${short}`,
      { isRateLimit: false, cooldownMinutes: status === 404 ? 5 : 30 },
    );
  }
  throw new Error(`${provider} error (HTTP ${status}): ${short}`);
}

export async function callLlmText(
  key: DecryptedLlmKey,
  prompt: { system: string; user: string },
): Promise<LlmTextResponse> {
  const model = key.model?.trim() || DEFAULT_MODELS[key.provider];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    if (key.provider === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: prompt.system }] },
          contents: [{ role: "user", parts: [{ text: prompt.user }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
        }),
      });
      if (!res.ok) handleHttpError(res.status, await res.text(), key.provider);
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
      if (!text) throw new Error("Gemini mengembalikan respons kosong.");
      return { text, model };
    }

    if (key.provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": key.apiKey,
          "anthropic-version": "2023-06-01",
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          max_tokens: 1200,
          system: prompt.system,
          messages: [{ role: "user", content: prompt.user }],
        }),
      });
      if (!res.ok) handleHttpError(res.status, await res.text(), key.provider);
      const data = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      const text = data.content?.find((c) => c.type === "text")?.text?.trim() ?? "";
      if (!text) throw new Error("Anthropic mengembalikan respons kosong.");
      return { text, model };
    }

    // OpenAI-compatible: openai, groq, openrouter, custom
    const endpoint =
      key.provider === "custom"
        ? `${(key.baseUrl ?? "").replace(/\/+$/, "")}/chat/completions`
        : OPENAI_COMPAT_ENDPOINTS[key.provider];

    if (!endpoint) {
      throw new Error(`Endpoint untuk provider "${key.provider}" tidak valid.`);
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key.apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 1200,
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
      }),
    });
    if (!res.ok) handleHttpError(res.status, await res.text(), key.provider);
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) throw new Error(`${key.provider} mengembalikan respons kosong.`);
    return { text, model };
  } catch (err) {
    if (err instanceof LlmRotatableError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new LlmRotatableError(`${key.provider} timeout setelah 30 detik`);
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
