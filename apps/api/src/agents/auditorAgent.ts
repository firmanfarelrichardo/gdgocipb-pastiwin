import {
  PartnerAuditSchema,
  type CriterionScore,
  type HardFilter,
  type ModelSource,
  type PartnerAudit,
  type ValidDynamicRubric,
} from '@temuinrekan/shared';
import { buildBusinessContextBlock } from '../lib/businessContextPrompt.js';
import {
  generateStructuredJson,
  type LlmRouterRuntimeConfig,
  type TokenUsage,
} from '../lib/llmRouter.js';
import type { NormalizedPlace } from '../lib/placesClient.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';

// Static prefix-cache optimized prompt per AGENT_SPEC.md Section 4B
export const AUDITOR_SYSTEM_PROMPT = `Anda adalah B2B Prospect & Qualification Auditor pada TemuinRekan.
Tugas Anda menilai kelayakan satu kandidat bisnis berdasarkan data aktual Google Places / Direktori Bisnis dan Dynamic Qualification Rubric yang diberikan.
ATURAN MUTLAK:
1. DILARANG mengarang fakta (strict evidence grounding). Setiap skor pada "criteria_scores" wajib menyertakan "evidence" yang mengutip langsung fakta dari data input (misal kategori bisnis, status operasional, rating, jumlah ulasan, ketersediaan telepon/website, atau isi ulasan).
2. Pastikan nilai "awarded_score" tidak pernah melebihi "max_weight" kriteria tersebut.
3. Jangan menghitung total akhir secara manual di luar rincian kriteria; sistem backend akan menjumlahkan seluruh "awarded_score" secara deterministik.
4. Keluarkan HANYA objek JSON valid sesuai skema.`;

export interface Tier0FilterCheck {
  field: HardFilter['field'];
  passed: boolean;
  actual: string;
  reason: string;
}

export interface Tier0HardFilterResult {
  passed: boolean;
  failedReason: string | null;
  checks: Tier0FilterCheck[];
}

export interface RunAuditorInput {
  workspace: WorkspaceRecord;
  place: NormalizedPlace;
  rubric: ValidDynamicRubric;
  goalPrompt: string;
  llmConfig?: LlmRouterRuntimeConfig;
}

export interface RunAuditorResult {
  audit: PartnerAudit;
  totalScore: number;
  tier0: Tier0HardFilterResult;
  modelSource: ModelSource | 'TIER0';
  modelUsed: string;
  usage: TokenUsage;
}

export interface AuditorDeps {
  generateStructuredJson?: typeof generateStructuredJson;
}

function parseNumericThreshold(rawExpected: string): number | null {
  const match = rawExpected.replace(',', '.').match(/\d+(\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function evaluateHardFiltersTier0(
  place: NormalizedPlace,
  hardFilters: HardFilter[],
  targetCity?: string,
): Tier0HardFilterResult {
  const checks: Tier0FilterCheck[] = [];

  for (const filter of hardFilters) {
    const expectedTrimmed = filter.expected.trim();

    if (filter.field === 'business_status') {
      const expectedStatus = expectedTrimmed.toUpperCase();
      const actualStatus = (place.businessStatus || 'UNKNOWN').toUpperCase();
      const passed =
        expectedStatus === 'TRUE'
          ? actualStatus === 'OPERATIONAL'
          : actualStatus === expectedStatus;
      checks.push({
        field: filter.field,
        passed,
        actual: actualStatus,
        reason: passed
          ? `Status operasional ${actualStatus} sesuai.`
          : `Status bisnis tercatat ${actualStatus} (wajib ${expectedStatus}). ${filter.reason}`,
      });
      continue;
    }

    if (filter.field === 'has_contact') {
      const requireContact = !['false', 'no', '0', 'tidak'].includes(
        expectedTrimmed.toLowerCase(),
      );
      const hasContact = Boolean(place.phone || place.website);
      const passed = !requireContact || hasContact;
      checks.push({
        field: filter.field,
        passed,
        actual: `phone=${place.phone ?? 'null'}, website=${place.website ?? 'null'}`,
        reason: passed
          ? 'Memiliki kontak bisnis.'
          : `Tidak tersedia nomor telepon maupun situs web resmi. ${filter.reason}`,
      });
      continue;
    }

    if (filter.field === 'min_rating') {
      const minRating = parseNumericThreshold(expectedTrimmed) ?? 4.0;
      const actualRating = place.rating;
      const passed = actualRating !== null && actualRating >= minRating;
      checks.push({
        field: filter.field,
        passed,
        actual: actualRating === null ? 'null' : String(actualRating),
        reason: passed
          ? `Rating ${actualRating} memenuhi batas minimal ${minRating}.`
          : `Rating ${actualRating ?? 'tidak tersedia'} di bawah batas minimal ${minRating}. ${filter.reason}`,
      });
      continue;
    }

    if (filter.field === 'city_match') {
      const expectedLower = expectedTrimmed.toLowerCase();
      const cityToMatch =
        expectedLower === 'true' || expectedLower === 'ya'
          ? (targetCity ?? '').trim().toLowerCase()
          : expectedLower;
      const haystack = `${place.city} ${place.address}`.toLowerCase();
      const tokens = cityToMatch
        .split(/\s+/)
        .filter((token) => token.length >= 3 && token !== 'kota' && token !== 'kabupaten');
      const passed =
        cityToMatch.length === 0 ||
        haystack.includes(cityToMatch) ||
        tokens.some((token) => haystack.includes(token));
      checks.push({
        field: filter.field,
        passed,
        actual: `${place.city} (${place.address})`,
        reason: passed
          ? `Lokasi ${place.city} sesuai target wilayah.`
          : `Lokasi ${place.city} berada di luar target wilayah ${cityToMatch}. ${filter.reason}`,
      });
    }
  }

  const failed = checks.find((item) => !item.passed);
  return {
    passed: !failed,
    failedReason: failed ? failed.reason : null,
    checks,
  };
}

export function sanitizeAndScoreAudit(
  rawAudit: PartnerAudit,
  rubric: ValidDynamicRubric,
  tier0: Tier0HardFilterResult,
): { audit: PartnerAudit; totalScore: number } {
  const criteriaMap = new Map(rubric.weighted_criteria.map((c) => [c.id, c]));
  const rawScoreById = new Map(rawAudit.criteria_scores.map((c) => [c.criterion_id, c]));

  const sanitizedCriteria: CriterionScore[] = rubric.weighted_criteria.map((criterion, index) => {
    const matched =
      rawScoreById.get(criterion.id) ?? rawAudit.criteria_scores[index];

    const rawAwarded = matched?.awarded_score ?? 0;
    const clampedScore = Math.min(Math.max(0, Math.round(rawAwarded)), criterion.weight);
    const evidence =
      matched?.evidence && matched.evidence.trim().length >= 10
        ? matched.evidence.trim()
        : `Evaluasi kriteria ${criterion.name} mengacu pada data direktori bisnis resmi.`;

    return {
      criterion_id: criterion.id,
      criterion_name: criterion.name,
      max_weight: criterion.weight,
      awarded_score: clampedScore,
      evidence,
    };
  });

  // Preserve any extra criteria only if rubric map matched differently, otherwise canonical rubric order
  void criteriaMap;

  const passedHardFilters = tier0.passed && rawAudit.passed_hard_filters;
  const failedFilterReason = !tier0.passed
    ? tier0.failedReason
    : !rawAudit.passed_hard_filters
      ? rawAudit.failed_filter_reason || 'Tidak memenuhi syarat mutlak rubrik.'
      : null;

  const finalCriteriaScores = passedHardFilters
    ? sanitizedCriteria
    : sanitizedCriteria.map((item) => ({
        ...item,
        awarded_score: 0,
      }));

  const totalScore = passedHardFilters
    ? Math.min(
        100,
        finalCriteriaScores.reduce((sum, item) => sum + item.awarded_score, 0),
      )
    : 0;

  return {
    audit: {
      passed_hard_filters: passedHardFilters,
      failed_filter_reason: failedFilterReason,
      criteria_scores: finalCriteriaScores,
      executive_summary: rawAudit.executive_summary,
      recommended_angle: rawAudit.recommended_angle,
      ...(rawAudit.identified_problems ? { identified_problems: rawAudit.identified_problems } : {}),
      ...(rawAudit.our_solutions ? { our_solutions: rawAudit.our_solutions } : {}),
      ...(rawAudit.collaboration_value ? { collaboration_value: rawAudit.collaboration_value } : {}),
    },
    totalScore,
  };
}

export function buildAuditorUserPrompt(input: {
  workspace: WorkspaceRecord;
  place: NormalizedPlace;
  rubric: ValidDynamicRubric;
  goalPrompt: string;
  tier0: Tier0HardFilterResult;
}): string {
  const reviewSnippets =
    input.place.reviews.length > 0
      ? input.place.reviews
          .slice(0, 3)
          .map((r, i) => `  ${i + 1}. "${r.text}" (${r.rating ?? '-'} bintang)`)
          .join('\n')
      : '  (Tidak ada ulasan tertulis)';

  const businessContextBlock = buildBusinessContextBlock(input.workspace);

  return [
    businessContextBlock,
    `Tujuan Kerja Sama: ${input.goalPrompt.trim()}`,
    '',
    'Data Kandidat Mitra (Sumber Aktual):',
    `- Nama Perusahaan: ${input.place.companyName}`,
    `- Kategori: ${input.place.category}`,
    `- Kota: ${input.place.city}`,
    `- Alamat: ${input.place.address}`,
    `- Status Operasional: ${input.place.businessStatus}`,
    `- Rating: ${input.place.rating ?? 'Tidak tersedia'} (${input.place.userRatingCount} ulasan)`,
    `- Telepon: ${input.place.phone ?? 'Tidak tersedia'}`,
    `- Website: ${input.place.website ?? 'Tidak tersedia'}`,
    `- Types: ${input.place.types.join(', ') || '-'}`,
    '- Cuplikan Ulasan:',
    reviewSnippets,
    '',
    'Hasil Cek Tier 0 (Hard Filters):',
    JSON.stringify(input.tier0.checks, null, 2),
    '',
    'Dynamic Qualification Rubric (weighted_criteria):',
    JSON.stringify(input.rubric.weighted_criteria, null, 2),
    '',
    'Keluarkan JSON dengan field: passed_hard_filters (boolean), failed_filter_reason (string|null), criteria_scores (array untuk SEMUA criterion_id di atas dengan max_weight tepat sama dan evidence kutipan nyata min 10 karakter), executive_summary (min 20 char), recommended_angle (min 15 char), identified_problems (array 2-3 masalah/kebutuhan operasional spesifik yang dimiliki kandidat mitra ini), our_solutions (array 2-3 solusi konkret dari KONTEKS PERUSAHAAN PENGIRIM yang menyelesaikan masalah mitra tersebut), dan collaboration_value (1 kalimat manfaat timbal balik mengapa kedua bisnis cocok bekerja sama).',
  ].join('\n');
}

export async function runAuditorAgent(
  input: RunAuditorInput,
  deps: AuditorDeps = {},
): Promise<RunAuditorResult> {
  const tier0 = evaluateHardFiltersTier0(
    input.place,
    input.rubric.hard_filters,
    input.rubric.target_city,
  );

  // Deterministic Tier 0 short-circuit when a hard filter fails ($0 LLM cost)
  if (!tier0.passed) {
    const failEvidence = `Data direktori mencatat status=${input.place.businessStatus}, rating=${input.place.rating ?? 'null'}, telepon=${input.place.phone ?? 'null'}, kota=${input.place.city}. ${tier0.failedReason ?? ''}`.trim();
    const audit: PartnerAudit = {
      passed_hard_filters: false,
      failed_filter_reason: tier0.failedReason,
      criteria_scores: input.rubric.weighted_criteria.map((criterion) => ({
        criterion_id: criterion.id,
        criterion_name: criterion.name,
        max_weight: criterion.weight,
        awarded_score: 0,
        evidence: failEvidence,
      })),
      executive_summary: `${input.place.companyName} tidak lolos syarat mutlak rubrik: ${tier0.failedReason ?? 'kriteria dasar tidak terpenuhi'}.`,
      recommended_angle:
        'Tidak direkomendasikan untuk dilanjutkan ke tahap penawaran karena gagal syarat mutlak.',
    };

    return {
      audit,
      totalScore: 0,
      tier0,
      modelSource: 'TIER0',
      modelUsed: 'tier0-deterministic',
      usage: { promptTokens: 0, completionTokens: 0, estimatedCostIdr: 0 },
    };
  }

  const invokeLlm = deps.generateStructuredJson ?? generateStructuredJson;
  const userPrompt = buildAuditorUserPrompt({
    workspace: input.workspace,
    place: input.place,
    rubric: input.rubric,
    goalPrompt: input.goalPrompt,
    tier0,
  });

  const result = await invokeLlm<PartnerAudit>({
    workspace: input.workspace,
    tier: 'REASONING',
    systemPrompt: AUDITOR_SYSTEM_PROMPT,
    userPrompt,
    schema: PartnerAuditSchema,
    config: input.llmConfig,
  });

  const sanitized = sanitizeAndScoreAudit(result.data, input.rubric, tier0);

  return {
    audit: sanitized.audit,
    totalScore: sanitized.totalScore,
    tier0,
    modelSource: result.modelSource,
    modelUsed: result.modelUsed,
    usage: {
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      estimatedCostIdr: result.estimatedCostIdr,
    },
  };
}
