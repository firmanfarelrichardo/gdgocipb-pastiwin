import {
  DynamicRubricSchema,
  type DocMode,
  type DynamicRubric,
  type ModelSource,
} from '@temuinrekan/shared';
import {
  generateStructuredJson,
  type LlmRouterRuntimeConfig,
  type TokenUsage,
} from '../lib/llmRouter.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';

// Static prefix-cache optimized prompt per AGENT_SPEC.md Section 4A
export const ORCHESTRATOR_SYSTEM_PROMPT = `Anda adalah Mini CEO Orchestrator pada platform B2B TemuinRekan.
Tugas Anda:
1. Memvalidasi apakah permintaan pengguna berkaitan dengan pencarian mitra bisnis, pemasok, distributor, atau calon klien B2B. Jika permintaan di luar konteks bisnis (misal resep masakan, curhat, soal matematika), keluarkan HANYA { "is_valid_b2b_request": false, "rejection_reason": "<alasan sopan>" }.
2. Jika valid ("is_valid_b2b_request": true, "rejection_reason": null), ekstrak kata kunci pencarian Google Places ("search_query") dan kota/wilayah target ("target_city").
3. Susun "hard_filters" hanya menggunakan nilai "field" berikut: "business_status", "has_contact", "city_match", atau "min_rating". Syarat di luar keempat field tersebut (misal keberadaan website atau jenis layanan) wajib dimasukkan ke "weighted_criteria".
4. Susun 3 hingga 5 "weighted_criteria" yang relevan dengan kebutuhan unik pengguna. ATURAN MUTLAK: Jumlah seluruh nilai "weight" HARUS TEPAT 100.
5. Keluarkan HANYA objek JSON valid sesuai skema tanpa teks tambahan di luar JSON.`;

export interface RunOrchestratorInput {
  workspace: WorkspaceRecord;
  goalPrompt: string;
  docMode: DocMode;
  scoreThreshold: number;
  llmConfig?: LlmRouterRuntimeConfig;
}

export interface RunOrchestratorResult {
  rubric: DynamicRubric;
  modelSource: ModelSource;
  modelUsed: string;
  usage: TokenUsage;
}

export interface OrchestratorDeps {
  generateStructuredJson?: typeof generateStructuredJson;
}

export function buildOrchestratorUserPrompt(input: {
  workspace: WorkspaceRecord;
  goalPrompt: string;
  docMode: DocMode;
  scoreThreshold: number;
}): string {
  return [
    'Konteks Bisnis Pengirim:',
    `- Nama Usaha: ${input.workspace.business_name}`,
    `- Bidang Usaha: ${input.workspace.business_type}`,
    `- Mode Dokumen Dipilih: ${input.docMode}`,
    `- Ambang Skor Lolos Target: ${input.scoreThreshold}/100`,
    '',
    'Permintaan Pengguna (Goal Prompt):',
    input.goalPrompt.trim(),
    '',
    'Format Output JSON Wajib:',
    '- Jika non-B2B: { "is_valid_b2b_request": false, "rejection_reason": "..." }',
    '- Jika B2B valid: { "is_valid_b2b_request": true, "rejection_reason": null, "search_query": "...", "target_city": "...", "hard_filters": [{ "field": "business_status"|"has_contact"|"city_match"|"min_rating", "expected": "...", "reason": "..." }], "weighted_criteria": [{ "id": "c1", "name": "...", "type": "NUMERIC_RULE"|"SEMANTIC_LLM", "description": "...", "weight": 35 }], "subtasks": ["..."] }',
    'Pastikan jumlah weight pada weighted_criteria tepat 100.',
  ].join('\n');
}

export async function runOrchestrator(
  input: RunOrchestratorInput,
  deps: OrchestratorDeps = {},
): Promise<RunOrchestratorResult> {
  const invokeLlm = deps.generateStructuredJson ?? generateStructuredJson;
  const userPrompt = buildOrchestratorUserPrompt({
    workspace: input.workspace,
    goalPrompt: input.goalPrompt,
    docMode: input.docMode,
    scoreThreshold: input.scoreThreshold,
  });

  const result = await invokeLlm<DynamicRubric>({
    workspace: input.workspace,
    tier: 'REASONING',
    systemPrompt: ORCHESTRATOR_SYSTEM_PROMPT,
    userPrompt,
    schema: DynamicRubricSchema,
    config: input.llmConfig,
  });

  return {
    rubric: result.data,
    modelSource: result.modelSource,
    modelUsed: result.modelUsed,
    usage: {
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      estimatedCostIdr: result.estimatedCostIdr,
    },
  };
}
