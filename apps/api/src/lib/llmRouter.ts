import {
  BYOK_PROVIDER_CATALOG,
  SYSTEM_DEFAULT_MODELS,
  type ByokProvider,
  type ModelSource,
  type TestLlmResponse,
} from '@temuinrekan/shared';
import { z } from 'zod';
import { env } from '../config/env.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import { decryptApiKey } from './crypto.js';
import { AppError } from './errors.js';

export type LlmTier = 'REASONING' | 'FAST';

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  estimatedCostIdr: number;
}

export interface LlmRouterRuntimeConfig {
  deepseekApiKey?: string;
  geminiApiKey?: string;
  byokEncryptionKey?: string;
  timeoutMs?: number;
  maxZodRetries?: number;
  fetchImpl?: typeof fetch;
}

export interface GenerateStructuredJsonInput<T> {
  workspace: WorkspaceRecord;
  tier: LlmTier;
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  config?: LlmRouterRuntimeConfig;
}

export interface GenerateStructuredJsonResult<T> {
  data: T;
  modelSource: ModelSource;
  modelUsed: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCostIdr: number;
}

export interface TestLlmConnectionInput {
  provider: ByokProvider;
  apiKey: string;
  model: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface ProviderCallResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
}

class ProviderHttpError extends Error {
  readonly status: number;
  readonly provider: ByokProvider;

  constructor(provider: ByokProvider, status: number, message: string) {
    super(message);
    this.name = 'ProviderHttpError';
    this.provider = provider;
    this.status = status;
  }
}

class ProviderTimeoutError extends Error {
  readonly provider: ByokProvider;

  constructor(provider: ByokProvider, timeoutMs: number) {
    super(`Permintaan ke provider ${provider} melebihi batas waktu ${timeoutMs} ms.`);
    this.name = 'ProviderTimeoutError';
    this.provider = provider;
  }
}

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_ZOD_RETRIES = 2;
const USD_TO_IDR = 16_500;

interface ModelPricingUsdPerMillion {
  input: number;
  output: number;
}

const MODEL_PRICING_TABLE: Array<[prefix: string, pricing: ModelPricingUsdPerMillion]> = [
  ['deepseek-reasoner', { input: 0.55, output: 2.19 }],
  ['deepseek-chat', { input: 0.27, output: 1.1 }],
  ['gemini-3.1-flash-lite', { input: 0.1, output: 0.4 }],
  ['gemini-3-flash', { input: 0.15, output: 0.6 }],
  ['gemini-3.1-pro', { input: 1.25, output: 10.0 }],
  ['gemini-2.5-flash', { input: 0.15, output: 0.6 }],
  ['gemini-2.5-pro', { input: 1.25, output: 10.0 }],
  ['gpt-4o-mini', { input: 0.15, output: 0.6 }],
  ['gpt-4.1-mini', { input: 0.4, output: 1.6 }],
  ['gpt-4o', { input: 2.5, output: 10.0 }],
  ['gpt-4.1', { input: 2.0, output: 8.0 }],
  ['o3-mini', { input: 1.1, output: 4.4 }],
  ['claude-3-5-haiku', { input: 0.8, output: 4.0 }],
  ['claude-3-7-sonnet', { input: 3.0, output: 15.0 }],
  ['claude-3-5-sonnet', { input: 3.0, output: 15.0 }],
];

const DEFAULT_FALLBACK_PRICING: ModelPricingUsdPerMillion = { input: 0.5, output: 1.5 };

export function calculateEstimatedCostIdr(
  model: string,
  promptTokens: number,
  completionTokens: number,
): number {
  const normalized = model.toLowerCase();
  const matched = MODEL_PRICING_TABLE.find(([prefix]) => normalized.includes(prefix));
  const pricing = matched ? matched[1] : DEFAULT_FALLBACK_PRICING;

  const usd =
    (Math.max(0, promptTokens) / 1_000_000) * pricing.input +
    (Math.max(0, completionTokens) / 1_000_000) * pricing.output;

  return Math.round(usd * USD_TO_IDR * 100) / 100;
}

export function extractJsonString(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced?.[1] ?? trimmed).trim();

  if (
    (candidate.startsWith('{') && candidate.endsWith('}')) ||
    (candidate.startsWith('[') && candidate.endsWith(']'))
  ) {
    return candidate;
  }

  const firstObj = candidate.indexOf('{');
  const firstArr = candidate.indexOf('[');
  const start =
    firstObj === -1 ? firstArr : firstArr === -1 ? firstObj : Math.min(firstObj, firstArr);
  if (start === -1) {
    return candidate;
  }

  const openChar = candidate[start];
  const closeChar = openChar === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth += 1;
    } else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return candidate.slice(start, i + 1);
      }
    }
  }

  return candidate;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  provider: ByokProvider,
  timeoutMs: number,
  fetchImpl: typeof fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ProviderTimeoutError(provider, timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function readErrorSummary(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.slice(0, 200);
  } catch {
    return `HTTP ${response.status}`;
  }
}

async function callProvider(params: {
  provider: ByokProvider;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  expectJson: boolean;
  timeoutMs: number;
  fetchImpl: typeof fetch;
}): Promise<ProviderCallResult> {
  const { provider, apiKey, model, systemPrompt, userPrompt, expectJson, timeoutMs, fetchImpl } =
    params;

  if (provider === 'deepseek' || provider === 'openai' || provider === 'openrouter') {
    const endpoint =
      provider === 'deepseek'
        ? 'https://api.deepseek.com/chat/completions'
        : provider === 'openai'
          ? 'https://api.openai.com/v1/chat/completions'
          : 'https://openrouter.ai/api/v1/chat/completions';

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = 'https://temuinrekan.app';
      headers['X-Title'] = 'TemuinRekan';
    }

    const body: Record<string, unknown> = {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    };

    if (expectJson && provider !== 'openrouter' && !model.startsWith('o3')) {
      body.response_format = { type: 'json_object' };
    }

    const response = await fetchWithTimeout(
      endpoint,
      { method: 'POST', headers, body: JSON.stringify(body) },
      provider,
      timeoutMs,
      fetchImpl,
    );

    if (!response.ok) {
      const detail = await readErrorSummary(response);
      throw new ProviderHttpError(provider, response.status, detail);
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    const text = json.choices?.[0]?.message?.content ?? '';
    return {
      text,
      promptTokens: Number(json.usage?.prompt_tokens ?? 0),
      completionTokens: Number(json.usage?.completion_tokens ?? 0),
    };
  }

  if (provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const body = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: expectJson ? { responseMimeType: 'application/json' } : {},
    };

    const response = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
      },
      provider,
      timeoutMs,
      fetchImpl,
    );

    if (!response.ok) {
      const detail = await readErrorSummary(response);
      throw new ProviderHttpError(provider, response.status, detail);
    }

    const json = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };

    const text =
      json.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('') ?? '';

    return {
      text,
      promptTokens: Number(json.usageMetadata?.promptTokenCount ?? 0),
      completionTokens: Number(json.usageMetadata?.candidatesTokenCount ?? 0),
    };
  }

  const response = await fetchWithTimeout(
    'https://api.anthropic.com/v1/messages',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    },
    'anthropic',
    timeoutMs,
    fetchImpl,
  );

  if (!response.ok) {
    const detail = await readErrorSummary(response);
    throw new ProviderHttpError('anthropic', response.status, detail);
  }

  const json = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
    usage?: { input_tokens?: number; output_tokens?: number };
  };

  const text = json.content?.find((block) => block.type === 'text')?.text ?? '';
  return {
    text,
    promptTokens: Number(json.usage?.input_tokens ?? 0),
    completionTokens: Number(json.usage?.output_tokens ?? 0),
  };
}

function shouldCircuitBreakToGemini(err: unknown): boolean {
  if (err instanceof ProviderTimeoutError) {
    return true;
  }
  if (err instanceof ProviderHttpError) {
    return err.status === 429 || err.status >= 500;
  }
  return err instanceof TypeError || (err instanceof Error && err.name === 'FetchError');
}

function mapByokError(err: unknown, provider: ByokProvider): AppError {
  if (err instanceof AppError) {
    return err;
  }
  if (err instanceof ProviderHttpError) {
    if (err.status === 401 || err.status === 402 || err.status === 403) {
      return new AppError(
        401,
        'BYOK_INVALID_KEY',
        `API Key BYOK ditolak oleh ${provider} (HTTP ${err.status}). Periksa key atau kembali ke System AI.`,
        'SWITCH_TO_SYSTEM_AI',
      );
    }
    if (err.status === 429) {
      return new AppError(
        429,
        'RATE_LIMIT_EXCEEDED',
        `Kuota API BYOK pada ${provider} tercapai (HTTP 429). Kembali ke System AI atau tunggu sebentar.`,
        'SWITCH_TO_SYSTEM_AI',
      );
    }
  }
  return new AppError(
    502,
    'INTERNAL_ERROR',
    `Gagal menghubungi provider BYOK (${provider}). Coba lagi atau kembali ke System AI.`,
    'SWITCH_TO_SYSTEM_AI',
  );
}

interface ResolvedRoute {
  modelSource: ModelSource;
  provider: ByokProvider;
  apiKey: string;
  model: string;
}

function resolvePrimaryRoute(
  workspace: WorkspaceRecord,
  tier: LlmTier,
  config: LlmRouterRuntimeConfig,
): ResolvedRoute {
  if (workspace.byok_enabled) {
    const provider = workspace.byok_provider;
    if (!provider || !workspace.byok_api_key_encrypted) {
      throw new AppError(
        401,
        'BYOK_INVALID_KEY',
        'Konfigurasi BYOK belum lengkap. Masukkan provider dan API Key valid atau kembali ke System AI.',
        'SWITCH_TO_SYSTEM_AI',
      );
    }

    let decryptedKey: string;
    try {
      decryptedKey = decryptApiKey(workspace.byok_api_key_encrypted, config.byokEncryptionKey);
    } catch {
      throw new AppError(
        401,
        'BYOK_INVALID_KEY',
        'API Key BYOK tidak dapat didekripsi. Simpan ulang API Key atau kembali ke System AI.',
        'SWITCH_TO_SYSTEM_AI',
      );
    }

    const catalog = BYOK_PROVIDER_CATALOG[provider];
    const model =
      tier === 'REASONING'
        ? workspace.byok_reasoning_model || catalog.defaultReasoningModel
        : workspace.byok_fast_model || catalog.defaultFastModel;

    return { modelSource: 'BYOK', provider, apiKey: decryptedKey, model };
  }

  const deepseekKey = config.deepseekApiKey ?? env.DEEPSEEK_API_KEY;
  const geminiKey = config.geminiApiKey ?? env.GEMINI_API_KEY;
  const preferredSystemProvider =
    workspace.byok_provider === 'gemini' || workspace.byok_provider === 'deepseek'
      ? workspace.byok_provider
      : null;

  if (preferredSystemProvider === 'gemini' && geminiKey) {
    const geminiCatalog = BYOK_PROVIDER_CATALOG.gemini;
    return {
      modelSource: 'SYSTEM',
      provider: 'gemini',
      apiKey: geminiKey,
      model:
        tier === 'REASONING'
          ? workspace.byok_reasoning_model || geminiCatalog.defaultReasoningModel
          : workspace.byok_fast_model || geminiCatalog.defaultFastModel,
    };
  }

  if (preferredSystemProvider === 'deepseek' && deepseekKey) {
    return {
      modelSource: 'SYSTEM',
      provider: 'deepseek',
      apiKey: deepseekKey,
      model:
        tier === 'REASONING'
          ? workspace.byok_reasoning_model || SYSTEM_DEFAULT_MODELS.reasoning
          : workspace.byok_fast_model || SYSTEM_DEFAULT_MODELS.fast,
    };
  }

  if (deepseekKey) {
    return {
      modelSource: 'SYSTEM',
      provider: 'deepseek',
      apiKey: deepseekKey,
      model: tier === 'REASONING' ? SYSTEM_DEFAULT_MODELS.reasoning : SYSTEM_DEFAULT_MODELS.fast,
    };
  }

  if (geminiKey) {
    return {
      modelSource: 'SYSTEM',
      provider: 'gemini',
      apiKey: geminiKey,
      model: SYSTEM_DEFAULT_MODELS.fallback,
    };
  }

  throw new AppError(
    500,
    'INTERNAL_ERROR',
    'API Key System AI belum dikonfigurasi (isi DEEPSEEK_API_KEY atau GEMINI_API_KEY di apps/api/.env).',
  );
}

export async function generateStructuredJson<T>(
  input: GenerateStructuredJsonInput<T>,
): Promise<GenerateStructuredJsonResult<T>> {
  const config = input.config ?? {};
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxZodRetries = config.maxZodRetries ?? DEFAULT_MAX_ZOD_RETRIES;
  const fetchImpl = config.fetchImpl ?? fetch;

  let activeRoute = resolvePrimaryRoute(input.workspace, input.tier, config);
  const geminiFallbackKey = config.geminiApiKey ?? env.GEMINI_API_KEY;

  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;
  let totalCostIdr = 0;
  let currentUserPrompt = input.userPrompt;
  let lastValidationError = 'Output JSON tidak sesuai skema.';

  for (let attempt = 0; attempt <= maxZodRetries; attempt++) {
    let response: ProviderCallResult;
    try {
      response = await callProvider({
        provider: activeRoute.provider,
        apiKey: activeRoute.apiKey,
        model: activeRoute.model,
        systemPrompt: input.systemPrompt,
        userPrompt: currentUserPrompt,
        expectJson: true,
        timeoutMs,
        fetchImpl,
      });
    } catch (err) {
      if (activeRoute.modelSource === 'BYOK') {
        throw mapByokError(err, activeRoute.provider);
      }

      if (
        activeRoute.provider === 'deepseek' &&
        geminiFallbackKey &&
        shouldCircuitBreakToGemini(err)
      ) {
        activeRoute = {
          modelSource: 'SYSTEM',
          provider: 'gemini',
          apiKey: geminiFallbackKey,
          model: SYSTEM_DEFAULT_MODELS.fallback,
        };
        response = await callProvider({
          provider: activeRoute.provider,
          apiKey: activeRoute.apiKey,
          model: activeRoute.model,
          systemPrompt: input.systemPrompt,
          userPrompt: currentUserPrompt,
          expectJson: true,
          timeoutMs,
          fetchImpl,
        });
      } else {
        throw new AppError(
          502,
          'INTERNAL_ERROR',
          'Layanan System AI sedang sibuk atau tidak merespons. Coba lagi atau gunakan Replay Trace.',
        );
      }
    }

    totalPromptTokens += response.promptTokens;
    totalCompletionTokens += response.completionTokens;
    totalCostIdr =
      Math.round(
        (totalCostIdr +
          calculateEstimatedCostIdr(
            activeRoute.model,
            response.promptTokens,
            response.completionTokens,
          )) *
          100,
      ) / 100;

    const jsonText = extractJsonString(response.text);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(jsonText);
    } catch {
      lastValidationError = 'Respons bukan JSON valid. Kembalikan HANYA objek JSON valid tanpa teks tambahan.';
      currentUserPrompt = `${input.userPrompt}\n\n[KOREKSI VALIDASI]: ${lastValidationError}`;
      continue;
    }

    const validated = input.schema.safeParse(parsedJson);
    if (validated.success) {
      return {
        data: validated.data,
        modelSource: activeRoute.modelSource,
        modelUsed: activeRoute.model,
        promptTokens: totalPromptTokens,
        completionTokens: totalCompletionTokens,
        estimatedCostIdr: totalCostIdr,
      };
    }

    lastValidationError = validated.error.issues
      .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
      .join('; ');
    currentUserPrompt = `${input.userPrompt}\n\n[KOREKSI VALIDASI ZOD]: ${lastValidationError}. Perbaiki struktur JSON dan keluarkan HANYA JSON valid.`;
  }

  throw new AppError(
    502,
    'INTERNAL_ERROR',
    `Model gagal menghasilkan JSON sesuai skema setelah ${maxZodRetries}x perbaikan otomatis: ${lastValidationError}`,
  );
}

const TestPingSchema = z.object({ ok: z.literal(true) });

export async function testLlmConnection(
  input: TestLlmConnectionInput,
): Promise<TestLlmResponse> {
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = input.fetchImpl ?? fetch;
  const startedAt = Date.now();

  let response: ProviderCallResult;
  try {
    response = await callProvider({
      provider: input.provider,
      apiKey: input.apiKey.trim(),
      model: input.model.trim(),
      systemPrompt: 'Balas HANYA dengan JSON valid persis {"ok": true} tanpa teks tambahan.',
      userPrompt: 'Ping uji koneksi JSON.',
      expectJson: true,
      timeoutMs,
      fetchImpl,
    });
  } catch (err) {
    throw mapByokError(err, input.provider);
  }

  const latencyMs = Math.max(0, Date.now() - startedAt);

  try {
    const parsed: unknown = JSON.parse(extractJsonString(response.text));
    const supportsJson = TestPingSchema.safeParse(parsed).success;
    return { valid: true, latencyMs, supportsJson };
  } catch {
    return { valid: true, latencyMs, supportsJson: false };
  }
}
