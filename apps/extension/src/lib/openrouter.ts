import type {
  AskAnswer,
  AskRequest,
  Critique,
  CritiqueRequest,
} from "@kestrel/inspector-core";
import {
  ASK_SCHEMA,
  ASK_SYSTEM,
  askPrompt,
  CRITIQUE_SCHEMA,
  CRITIQUE_SYSTEM,
  critiquePrompt,
  parseAnswer,
  parseCritique,
} from "@kestrel/inspector-core";
import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";

/**
 * Design reviews go straight from the side panel to OpenRouter with your own key. No Kestrel
 * server sits in between; the key stays in this browser's extension storage.
 */
const API = "https://openrouter.ai/api/v1";
const SETTINGS_KEY = "kestrel:ai";
export const KEYS_URL = "https://openrouter.ai/keys";

export interface AiSettings {
  apiKey: string;
  /** An OpenRouter model id, e.g. anthropic/claude-sonnet-…; empty picks the newest Claude Sonnet. */
  model: string;
}

const EMPTY: AiSettings = { apiKey: "", model: "" };

export async function loadAiSettings(): Promise<AiSettings> {
  const found = await browser.storage.local.get(SETTINGS_KEY);
  return {
    ...EMPTY,
    ...(found[SETTINGS_KEY] as Partial<AiSettings> | undefined),
  };
}

export async function saveAiSettings(patch: Partial<AiSettings>) {
  const next = { ...(await loadAiSettings()), ...patch };
  await browser.storage.local.set({ [SETTINGS_KEY]: next });
}

export function forgetAiSettings() {
  return browser.storage.local.remove(SETTINGS_KEY);
}

/** The saved settings, kept current across the panel and other extension pages. null while loading. */
export function useAiSettings(): AiSettings | null {
  const [settings, setSettings] = useState<AiSettings | null>(null);
  useEffect(() => {
    let live = true;
    const read = () =>
      loadAiSettings()
        .then((next) => {
          if (live) {
            setSettings(next);
          }
        })
        .catch(() => undefined);
    read();
    const onChange = (changes: Record<string, unknown>, area: string) => {
      if (area === "local" && SETTINGS_KEY in changes) {
        read();
      }
    };
    browser.storage.onChanged.addListener(onChange);
    return () => {
      live = false;
      browser.storage.onChanged.removeListener(onChange);
    };
  }, []);
  return settings;
}

const headers = (apiKey: string) => ({
  Authorization: `Bearer ${apiKey}`,
  "Content-Type": "application/json",
  // OpenRouter's app attribution.
  "HTTP-Referer": "https://github.com/JaberHPranto/kestrel",
  "X-Title": "Kestrel",
});

/** What went wrong, in words someone can act on. */
async function failure(response: Response): Promise<Error> {
  let detail = "";
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    detail = body.error?.message ?? "";
  } catch {
    // Not JSON; the status says enough.
  }
  const reasons: Record<number, string> = {
    401: "OpenRouter didn't accept the key. Check it, or make a new one.",
    402: "Your OpenRouter account is out of credits.",
    403: "OpenRouter refused this request.",
    408: "The model took too long. Try again.",
    429: "Too many requests right now. Wait a moment and try again.",
    502: "The model's provider is down or busy. Try again, or pick another model.",
    503: "No provider can serve this model right now. Pick another model.",
  };
  const reason =
    reasons[response.status] ?? `OpenRouter answered ${response.status}.`;
  return new Error(
    detail && !reasons[response.status] ? `${reason} ${detail}` : reason
  );
}

export interface KeyInfo {
  label: string;
  /** Credit limit in dollars, or null for none. */
  limit: number | null;
  usage: number;
}

/** Checks a key with OpenRouter before it's saved. */
export async function checkKey(apiKey: string): Promise<KeyInfo> {
  const response = await fetch(`${API}/key`, { headers: headers(apiKey) });
  if (!response.ok) {
    throw await failure(response);
  }
  const { data } = (await response.json()) as {
    data: { label?: string; limit?: number | null; usage?: number };
  };
  return {
    label: data.label ?? "",
    limit: data.limit ?? null,
    usage: data.usage ?? 0,
  };
}

export interface ModelOption {
  id: string;
  name: string;
}

interface RawModel {
  architecture?: { input_modalities?: string[] };
  created?: number;
  id: string;
  name?: string;
}

let modelsCache: Promise<ModelOption[]> | null = null;

/** Models that can look at a picture, newest first. Public list; no key needed. */
export function listVisionModels(): Promise<ModelOption[]> {
  modelsCache ??= fetch(`${API}/models`)
    .then(async (response) => {
      if (!response.ok) {
        throw await failure(response);
      }
      const { data } = (await response.json()) as { data: RawModel[] };
      return data
        .filter((m) => m.architecture?.input_modalities?.includes("image"))
        .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
        .map((m) => ({ id: m.id, name: m.name ?? m.id }));
    })
    .catch((error: unknown) => {
      modelsCache = null;
      throw error;
    });
  return modelsCache;
}

/** The newest Claude Sonnet that takes pictures, else the newest Claude, else the newest model. */
export function defaultModel(models: readonly ModelOption[]): string {
  const pick =
    models.find((m) => m.id.startsWith("anthropic/claude-sonnet")) ??
    models.find((m) => m.id.startsWith("anthropic/claude")) ??
    models[0];
  return pick?.id ?? "";
}

/** The model a review uses: the one you chose, or the default. */
export async function resolveModel(settings: AiSettings): Promise<string> {
  return settings.model || defaultModel(await listVisionModels());
}

const REVIEW_TIMEOUT_MS = 120_000;
/** Room for the answer, plus a little thinking for models that always reason first. */
const MAX_TOKENS = 8000;

interface ChatMessage {
  content?: string | { text?: string; type?: string }[] | null;
}

interface ChatReply {
  choices?: { finish_reason?: string | null; message?: ChatMessage }[];
  error?: { message?: string };
}

/** The answer's text, whether a provider sends it as a string or as text parts. */
function textOf(message: ChatMessage | undefined): string {
  const content = message?.content;
  if (typeof content === "string") {
    return content.trim();
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }
  return "";
}

/**
 * One call to the model. `structured` asks for the JSON schema and, so the request isn't sent to
 * a provider that would ignore it, only to providers that support it.
 */
async function askModel(
  apiKey: string,
  model: string,
  messages: unknown[],
  structured: { name: string; schema: unknown } | null,
  signal: AbortSignal
): Promise<{ finish: string; reply: string }> {
  const response = await fetch(`${API}/chat/completions`, {
    method: "POST",
    headers: headers(apiKey),
    signal,
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      max_tokens: MAX_TOKENS,
      // Models that think before answering: keep it short, and leave the thinking out of the reply.
      reasoning: { effort: "low", exclude: true },
      ...(structured
        ? {
            response_format: {
              type: "json_schema",
              json_schema: {
                name: structured.name,
                strict: true,
                schema: structured.schema,
              },
            },
            provider: { require_parameters: true },
          }
        : {}),
    }),
  });
  if (!response.ok) {
    throw Object.assign(await failure(response), { status: response.status });
  }
  const body = (await response.json()) as ChatReply;
  if (body.error?.message) {
    throw new Error(body.error.message);
  }
  const choice = body.choices?.[0];
  return {
    reply: textOf(choice?.message),
    finish: choice?.finish_reason ?? "",
  };
}

interface JsonTask<T> {
  image: string;
  /** Reads the reply; throws when it can't. */
  parse: (reply: string) => T;
  schema: unknown;
  schemaName: string;
  system: string;
  text: string;
}

/**
 * Asks the model for one JSON answer about a picture and its text. First with the schema, and
 * only from providers that support it; when that fails, comes back empty or doesn't parse, once
 * more in plain JSON, which every model can do.
 */
async function askForJson<T>(
  settings: AiSettings,
  task: JsonTask<T>,
  signal: AbortSignal
): Promise<{ model: string; result: T }> {
  const model = await resolveModel(settings);
  const combined = AbortSignal.any([
    signal,
    AbortSignal.timeout(REVIEW_TIMEOUT_MS),
  ]);
  const messages = [
    { role: "system", content: task.system },
    {
      role: "user",
      content: [
        { type: "image_url", image_url: { url: task.image } },
        { type: "text", text: task.text },
      ],
    },
  ];

  try {
    const first = await askModel(
      settings.apiKey,
      model,
      messages,
      { name: task.schemaName, schema: task.schema },
      combined
    );
    if (first.reply) {
      return { model, result: task.parse(first.reply) };
    }
  } catch (error) {
    const { status } = error as { status?: number };
    if (isAbort(error) || status === 401 || status === 402 || status === 429) {
      throw error;
    }
  }
  const last = await askModel(settings.apiKey, model, messages, null, combined);
  if (!last.reply) {
    throw new Error(
      last.finish === "length"
        ? `${model} ran out of room before it answered. Pick another model in Settings.`
        : `${model} sent back an empty answer. Try again, or pick another model in Settings.`
    );
  }
  try {
    return { model, result: task.parse(last.reply) };
  } catch (error) {
    throw new Error(
      `${model} didn't answer in the format Kestrel reads. Pick another model in Settings; Claude, GPT and Gemini models do this well.`,
      { cause: error }
    );
  }
}

/** Asks the model for a design review of one collected area. */
export async function reviewDesign(
  settings: AiSettings,
  request: CritiqueRequest,
  image: string,
  signal: AbortSignal
): Promise<{ critique: Critique; model: string }> {
  const refs = request.elements.map((e) => e.ref);
  const { model, result } = await askForJson(
    settings,
    {
      image,
      system: CRITIQUE_SYSTEM,
      text: critiquePrompt(request),
      schema: CRITIQUE_SCHEMA,
      schemaName: "design_review",
      parse: (reply) => parseCritique(reply, refs),
    },
    signal
  );
  return { critique: result, model };
}

/** Asks the model why the selected element looks off. */
export async function explainWhy(
  settings: AiSettings,
  request: AskRequest,
  image: string,
  signal: AbortSignal
): Promise<{ answer: AskAnswer; model: string }> {
  const refs = request.elements.map((e) => e.ref);
  const { model, result } = await askForJson(
    settings,
    {
      image,
      system: ASK_SYSTEM,
      text: askPrompt(request),
      schema: ASK_SCHEMA,
      schemaName: "layout_answer",
      parse: (reply) => parseAnswer(reply, refs),
    },
    signal
  );
  return { answer: result, model };
}

/** Last error message from a failed call, for showing; aborts are not errors. */
export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

export const isAbort = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError";

/** Saves a key after OpenRouter confirms it works. */
export function useConnectKey() {
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const connect = useCallback(async (apiKey: string) => {
    setChecking(true);
    setProblem(null);
    try {
      await checkKey(apiKey.trim());
      await saveAiSettings({ apiKey: apiKey.trim() });
      return true;
    } catch (error) {
      setProblem(errorText(error));
      return false;
    } finally {
      setChecking(false);
    }
  }, []);
  return { checking, connect, problem };
}
