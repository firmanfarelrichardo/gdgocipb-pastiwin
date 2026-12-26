import {
  BusinessContextSchema,
  ChatPersonaConfigSchema,
  type BusinessContext,
  type ChatPersonaConfig,
} from '@temuinrekan/shared';
import type { WorkspaceRecord } from '../middleware/workspace.js';

const ROLE_LABELS: Record<BusinessContext['business_role'], string> = {
  BUYER: 'Pencari Pemasok / Vendor / Distributor (Buyer)',
  SELLER: 'Penyedia Produk / Jasa B2B (Seller)',
  BOTH: 'Buyer & Seller B2B (Kemitraan Dua Arah)',
};

const TONE_LABELS: Record<BusinessContext['communication_tone'], string> = {
  FORMAL: 'Formal Korporat (resmi, terstruktur)',
  PROFESIONAL_HANGAT: 'Profesional Hangat (sopan, ramah, meyakinkan)',
  RINGKAS_LANGSUNG: 'Ringkas Langsung ke Inti (to the point)',
};

export function normalizeBusinessContext(raw: unknown): BusinessContext {
  const parsed = BusinessContextSchema.safeParse(raw && typeof raw === 'object' ? raw : {});
  if (parsed.success) {
    return parsed.data;
  }
  return BusinessContextSchema.parse({});
}

export function normalizeChatPersonaConfig(raw: unknown): ChatPersonaConfig {
  const parsed = ChatPersonaConfigSchema.safeParse(raw && typeof raw === 'object' ? raw : {});
  if (parsed.success) {
    return parsed.data;
  }
  return ChatPersonaConfigSchema.parse({});
}

/**
 * Kontrak bersama Dev 3 -> Dev 1 & Dev 2 (TASKS_2.0.md Bagian 7).
 * Menyusun blok konteks perusahaan pengirim yang konsisten untuk disuntikkan ke
 * Orchestrator, Auditor, Document Agent, Outreach Agent, dan Chat Co-Pilot Agent.
 */
export function buildBusinessContextBlock(workspace: WorkspaceRecord): string {
  const ctx = normalizeBusinessContext(workspace.business_context_json);
  const lines: string[] = [
    '=== KONTEKS PERUSAHAAN PENGIRIM ===',
    `Nama Perusahaan: ${workspace.business_name}`,
    `Bidang Usaha: ${workspace.business_type}`,
    `Pemilik / PIC: ${workspace.owner_name}`,
    `Kontak Resmi: ${workspace.contact_info}`,
    `Peran B2B: ${ROLE_LABELS[ctx.business_role]}`,
    `Gaya Komunikasi Bawaan: ${TONE_LABELS[ctx.communication_tone]}`,
  ];

  if (ctx.operating_region) {
    lines.push(`Wilayah Operasi: ${ctx.operating_region}`);
  }
  if (ctx.business_summary) {
    lines.push(`Ringkasan Usaha & Produk/Jasa: ${ctx.business_summary}`);
  }
  if (ctx.value_proposition) {
    lines.push(`Keunggulan / Value Proposition: ${ctx.value_proposition}`);
  }
  if (ctx.ideal_partner_criteria) {
    lines.push(`Kriteria Mitra Ideal: ${ctx.ideal_partner_criteria}`);
  }
  if (ctx.budget_or_order_range) {
    lines.push(`Estimasi Volume / Anggaran Kerja Sama: ${ctx.budget_or_order_range}`);
  }
  if (ctx.knowledge_facts.length > 0) {
    lines.push('Fakta & Kebijakan Resmi Perusahaan (acuan faktual, dilarang mengarang di luar ini):');
    ctx.knowledge_facts.forEach((fact, idx) => {
      lines.push(`  ${idx + 1}. ${fact}`);
    });
  }
  if (ctx.search_feedback_memories.length > 0) {
    lines.push(
      'Memori Feedback Pengguna dari Pencarian Sebelumnya (WAJIB dipelajari agar rekomendasi berikutnya lebih akurat dan tidak mengulang kesalahan):',
    );
    ctx.search_feedback_memories.slice(0, 12).forEach((fb, idx) => {
      lines.push(`  ${idx + 1}. [Nilai ${fb.rating}/10] ${fb.company_name}: ${fb.note}`);
    });
  }

  return lines.join('\n');
}
