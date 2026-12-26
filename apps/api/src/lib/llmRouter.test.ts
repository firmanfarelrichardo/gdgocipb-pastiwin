import assert from 'node:assert/strict';
import test from 'node:test';
import type { ByokProvider } from '@temuinrekan/shared';
import { z } from 'zod';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import { encryptApiKey } from './crypto.js';
import { AppError } from './errors.js';
import {
  calculateEstimatedCostIdr,
  extractJsonString,
  generateStructuredJson,
  testLlmConnection,
} from './llmRouter.js';

const TEST_HEX_KEY = '0123456789abcdef'.repeat(4);

function makeWorkspace(overrides: Partial<WorkspaceRecord> = {}): WorkspaceRecord {
  return {
    id: 'ws_demo_router',
    user_id: null,
    business_name: 'Apotek Sehat Lampung',
    business_type: 'Apotek & Kesehatan',
    owner_name: 'Budi Santoso',
    contact_info: '0812-3456-7890',
    test_email: null,
    byok_enabled: false,
    byok_provider: null,
    byok_api_key_encrypted: null,
    byok_reasoning_model: null,
    byok_fast_model: null,
    is_demo: true,
    ...overrides,
  };
}

function jsonHttpResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function openAiBody(content: string, promptTokens = 100, completionTokens = 50) {
  return {
    choices: [{ message: { content } }],
    usage: { prompt_tokens: promptTokens, completion_tokens: completionTokens },
  };
}

function geminiBody(text: string, promptTokens = 80, completionTokens = 40) {
  return {
    candidates: [{ content: { parts: [{ text }] } }],
    usageMetadata: { promptTokenCount: promptTokens, candidatesTokenCount: completionTokens },
  };
}

function anthropicBody(text: string, inputTokens = 90, outputTokens = 45) {
  return {
    content: [{ type: 'text', text }],
    usage: { input_tokens: inputTokens, output_tokens: outputTokens },
  };
}

test('extractJsonString cleans markdown fences and surrounding prose', () => {
  assert.equal(extractJsonString('{"ok":true}'), '{"ok":true}');
  assert.equal(extractJsonString('```json\n{"score": 85}\n```'), '{"score": 85}');
  assert.equal(
    extractJsonString('Berikut hasilnya:\n```\n{"a": 1, "b": {"c": 2}}\n```\nTerima kasih.'),
    '{"a": 1, "b": {"c": 2}}',
  );
});

test('calculateEstimatedCostIdr computes rounded Rupiah cost per model', () => {
  const deepseekChatCost = calculateEstimatedCostIdr('deepseek-chat', 1000, 500);
  const deepseekReasonerCost = calculateEstimatedCostIdr('deepseek-reasoner', 1000, 500);
  const geminiCost = calculateEstimatedCostIdr('gemini-2.5-flash', 1000, 500);

  assert.ok(deepseekChatCost > 0);
  assert.ok(deepseekReasonerCost > deepseekChatCost);
  assert.ok(geminiCost > 0);
  assert.equal(Number(deepseekReasonerCost.toFixed(2)), deepseekReasonerCost);
});

test('SYSTEM mode routes REASONING to deepseek-reasoner and FAST to deepseek-chat', async () => {
  const seenModels: string[] = [];
  const schema = z.object({ partner: z.string(), score: z.number().int() });

  const mockFetch: typeof fetch = async (input, init) => {
    assert.equal(String(input), 'https://api.deepseek.com/chat/completions');
    const payload = JSON.parse(String(init?.body)) as { model: string };
    seenModels.push(payload.model);
    return jsonHttpResponse(200, openAiBody('```json\n{"partner":"PT Farma","score":88}\n```', 200, 60));
  };

  const resReasoning = await generateStructuredJson({
    workspace: makeWorkspace(),
    tier: 'REASONING',
    systemPrompt: 'STATIC_SYSTEM_PROMPT',
    userPrompt: 'Audit mitra ini',
    schema,
    config: { deepseekApiKey: 'ds-test-key', fetchImpl: mockFetch },
  });

  const resFast = await generateStructuredJson({
    workspace: makeWorkspace(),
    tier: 'FAST',
    systemPrompt: 'STATIC_SYSTEM_PROMPT',
    userPrompt: 'Tulis draf',
    schema,
    config: { deepseekApiKey: 'ds-test-key', fetchImpl: mockFetch },
  });

  assert.deepEqual(seenModels, ['deepseek-reasoner', 'deepseek-chat']);
  assert.equal(resReasoning.modelSource, 'SYSTEM');
  assert.equal(resReasoning.modelUsed, 'deepseek-reasoner');
  assert.deepEqual(resReasoning.data, { partner: 'PT Farma', score: 88 });
  assert.equal(resReasoning.promptTokens, 200);
  assert.equal(resReasoning.completionTokens, 60);
  assert.ok(resReasoning.estimatedCostIdr > 0);
  assert.equal(resFast.modelUsed, 'deepseek-chat');
});

test('self-healing Zod retry retries up to 2 times with static systemPrompt and accumulates tokens', async () => {
  const schema = z.object({
    totalWeight: z.number().refine((v) => v === 100, { message: 'Total bobot harus 100.' }),
  });

  let attempts = 0;
  const seenSystemPrompts: string[] = [];
  const seenUserPrompts: string[] = [];

  const mockFetch: typeof fetch = async (_input, init) => {
    attempts += 1;
    const body = JSON.parse(String(init?.body)) as {
      messages: Array<{ role: string; content: string }>;
    };
    seenSystemPrompts.push(body.messages[0]?.content ?? '');
    seenUserPrompts.push(body.messages[1]?.content ?? '');

    if (attempts === 1) {
      return jsonHttpResponse(200, openAiBody('NOT_VALID_JSON', 100, 20));
    }
    if (attempts === 2) {
      return jsonHttpResponse(200, openAiBody('{"totalWeight": 90}', 110, 25));
    }
    return jsonHttpResponse(200, openAiBody('{"totalWeight": 100}', 120, 30));
  };

  const result = await generateStructuredJson({
    workspace: makeWorkspace(),
    tier: 'REASONING',
    systemPrompt: 'STATIC_PREFIX_CACHE_PROMPT',
    userPrompt: 'Susun rubrik',
    schema,
    config: { deepseekApiKey: 'ds-test-key', fetchImpl: mockFetch },
  });

  assert.equal(attempts, 3);
  assert.deepEqual(seenSystemPrompts, [
    'STATIC_PREFIX_CACHE_PROMPT',
    'STATIC_PREFIX_CACHE_PROMPT',
    'STATIC_PREFIX_CACHE_PROMPT',
  ]);
  assert.equal(seenUserPrompts[2]?.includes('Total bobot harus 100.'), true);
  assert.equal(result.data.totalWeight, 100);
  assert.equal(result.promptTokens, 330);
  assert.equal(result.completionTokens, 75);
});

test('self-healing Zod retry fails after exhausting 2 retries (3 total attempts)', async () => {
  let attempts = 0;
  const mockFetch: typeof fetch = async () => {
    attempts += 1;
    return jsonHttpResponse(200, openAiBody('{"score": "not-a-number"}'));
  };

  await assert.rejects(
    () =>
      generateStructuredJson({
        workspace: makeWorkspace(),
        tier: 'FAST',
        systemPrompt: 'STATIC',
        userPrompt: 'Test',
        schema: z.object({ score: z.number() }),
        config: { deepseekApiKey: 'ds-test-key', fetchImpl: mockFetch },
      }),
    (err: unknown) => err instanceof AppError && err.statusCode >= 500,
  );
  assert.equal(attempts, 3);
});

test('Circuit Breaker Tier 3 falls back to Gemini default fallback on DeepSeek 429, 5xx, and timeout', async () => {
  const schema = z.object({ ok: z.literal(true) });

  for (const mode of ['429', '503', 'timeout'] as const) {
    let geminiHeaderKey: string | null = null;
    let geminiUrl = '';

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes('api.deepseek.com')) {
        if (mode === '429') return jsonHttpResponse(429, { error: { message: 'rate limited' } });
        if (mode === '503') return jsonHttpResponse(503, { error: { message: 'overloaded' } });
        return await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }

      geminiUrl = url;
      geminiHeaderKey = new Headers(init?.headers).get('x-goog-api-key');
      return jsonHttpResponse(200, geminiBody('{"ok": true}', 70, 20));
    };

    const result = await generateStructuredJson({
      workspace: makeWorkspace(),
      tier: 'REASONING',
      systemPrompt: 'STATIC',
      userPrompt: 'Run fallback test',
      schema,
      config: {
        deepseekApiKey: 'ds-key',
        geminiApiKey: 'gm-secret-key',
        timeoutMs: 25,
        fetchImpl: mockFetch,
      },
    });

    assert.equal(result.modelSource, 'SYSTEM');
    assert.equal(result.modelUsed, 'gemini-3-flash-preview');
    assert.equal(result.data.ok, true);
    assert.equal(geminiHeaderKey, 'gm-secret-key');
    assert.equal(geminiUrl.includes('gm-secret-key'), false);
  }
});

test('BYOK mode supports all 5 providers with decrypted keys and proper headers', async () => {
  const providers: Array<{
    provider: ByokProvider;
    expectedHost: string;
    headerName: string;
    expectedHeaderValue: string;
    responseBody: unknown;
  }> = [
    {
      provider: 'deepseek',
      expectedHost: 'api.deepseek.com',
      headerName: 'authorization',
      expectedHeaderValue: 'Bearer sk-byok-secret-1234',
      responseBody: openAiBody('{"provider":"deepseek"}'),
    },
    {
      provider: 'openai',
      expectedHost: 'api.openai.com',
      headerName: 'authorization',
      expectedHeaderValue: 'Bearer sk-byok-secret-1234',
      responseBody: openAiBody('{"provider":"openai"}'),
    },
    {
      provider: 'openrouter',
      expectedHost: 'openrouter.ai',
      headerName: 'authorization',
      expectedHeaderValue: 'Bearer sk-byok-secret-1234',
      responseBody: openAiBody('{"provider":"openrouter"}'),
    },
    {
      provider: 'gemini',
      expectedHost: 'generativelanguage.googleapis.com',
      headerName: 'x-goog-api-key',
      expectedHeaderValue: 'sk-byok-secret-1234',
      responseBody: geminiBody('{"provider":"gemini"}'),
    },
    {
      provider: 'anthropic',
      expectedHost: 'api.anthropic.com',
      headerName: 'x-api-key',
      expectedHeaderValue: 'sk-byok-secret-1234',
      responseBody: anthropicBody('{"provider":"anthropic"}'),
    },
  ];

  const encryptedKey = encryptApiKey('sk-byok-secret-1234', TEST_HEX_KEY);

  for (const item of providers) {
    let seenUrl = '';
    let seenHeader: string | null = null;

    const result = await generateStructuredJson({
      workspace: makeWorkspace({
        byok_enabled: true,
        byok_provider: item.provider,
        byok_api_key_encrypted: encryptedKey,
        byok_reasoning_model: null,
        byok_fast_model: null,
      }),
      tier: 'REASONING',
      systemPrompt: 'STATIC',
      userPrompt: 'Ping',
      schema: z.object({ provider: z.string() }),
      config: {
        byokEncryptionKey: TEST_HEX_KEY,
        fetchImpl: async (input, init) => {
          seenUrl = String(input);
          seenHeader = new Headers(init?.headers).get(item.headerName);
          return jsonHttpResponse(200, item.responseBody);
        },
      },
    });

    assert.equal(seenUrl.includes(item.expectedHost), true);
    assert.equal(seenHeader, item.expectedHeaderValue);
    assert.equal(result.modelSource, 'BYOK');
    assert.equal(result.data.provider, item.provider);
  }
});

test('BYOK auth failure throws 401 BYOK_INVALID_KEY without falling back to System AI', async () => {
  let calledFallback = false;
  const encryptedKey = encryptApiKey('sk-invalid-key-9999', TEST_HEX_KEY);

  await assert.rejects(
    () =>
      generateStructuredJson({
        workspace: makeWorkspace({
          byok_enabled: true,
          byok_provider: 'openai',
          byok_api_key_encrypted: encryptedKey,
          byok_reasoning_model: 'gpt-4o',
        }),
        tier: 'REASONING',
        systemPrompt: 'STATIC',
        userPrompt: 'Test',
        schema: z.object({ ok: z.boolean() }),
        config: {
          byokEncryptionKey: TEST_HEX_KEY,
          geminiApiKey: 'gm-system-key',
          fetchImpl: async (input) => {
            if (String(input).includes('generativelanguage.googleapis.com')) {
              calledFallback = true;
            }
            return jsonHttpResponse(401, { error: { message: 'Invalid API key' } });
          },
        },
      }),
    (err: unknown) => {
      assert.ok(err instanceof AppError);
      assert.equal(err.statusCode, 401);
      assert.equal(err.code, 'BYOK_INVALID_KEY');
      assert.equal(err.action, 'SWITCH_TO_SYSTEM_AI');
      return true;
    },
  );

  assert.equal(calledFallback, false);
});

test('testLlmConnection verifies valid JSON, non-JSON output, and invalid BYOK key', async () => {
  const validRes = await testLlmConnection({
    provider: 'openai',
    apiKey: 'sk-valid-123456',
    model: 'gpt-4o-mini',
    fetchImpl: async () => jsonHttpResponse(200, openAiBody('{"ok": true}')),
  });
  assert.equal(validRes.valid, true);
  assert.equal(validRes.supportsJson, true);
  assert.ok(validRes.latencyMs >= 0);

  const nonJsonRes = await testLlmConnection({
    provider: 'anthropic',
    apiKey: 'sk-ant-valid-1234',
    model: 'claude-3-5-haiku-latest',
    fetchImpl: async () => jsonHttpResponse(200, anthropicBody('Halo, saya siap membantu!')),
  });
  assert.equal(nonJsonRes.valid, true);
  assert.equal(nonJsonRes.supportsJson, false);

  await assert.rejects(
    () =>
      testLlmConnection({
        provider: 'gemini',
        apiKey: 'AIza-bad-key-1234',
        model: 'gemini-2.5-flash',
        fetchImpl: async () => jsonHttpResponse(401, { error: { message: 'API key not valid' } }),
      }),
    (err: unknown) => err instanceof AppError && err.statusCode === 401 && err.code === 'BYOK_INVALID_KEY',
  );
});
