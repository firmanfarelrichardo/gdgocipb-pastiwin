import { z } from 'zod';

export type RegisteredToolName =
  | 'plan_subtasks'
  | 'search_business_directory'
  | 'evaluate_partner_rubric'
  | 'upsert_lead_crm'
  | 'prepare_cooperation_doc'
  | 'stage_outreach_draft'
  | 'revise_outreach_draft';

export interface ToolDefinition {
  name: RegisteredToolName;
  agent: 'Orchestrator' | 'Auditor' | 'Document' | 'Outreach';
  description: string;
  inputSchema: z.ZodTypeAny;
}

// FR-03 Architectural Hard Lock:
// Exactly 7 structured tools per AGENT_SPEC.md Section 2.
// NEVER register any external dispatch/send/webhook/whatsapp/email-blast tool here.
export const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: 'plan_subtasks',
    agent: 'Orchestrator',
    description:
      'Menyusun Dynamic Qualification Rubric berbobot 100 poin dan dekomposisi sub-tugas ke agent_runs.',
    inputSchema: z.object({
      goalPrompt: z.string().min(5),
      docMode: z.enum(['UPLOADED_PDF', 'FILLED_DOCX', 'AI_PDF']),
      scoreThreshold: z.number().int().min(50).max(90),
    }),
  },
  {
    name: 'search_business_directory',
    agent: 'Auditor',
    description:
      'Mencari kandidat bisnis B2B dari places_cache, Google Places API (New), atau fallback direktori simulasi.',
    inputSchema: z.object({
      searchQuery: z.string().min(2),
      city: z.string().min(2),
      maxResults: z.number().int().min(1).max(10),
    }),
  },
  {
    name: 'evaluate_partner_rubric',
    agent: 'Auditor',
    description:
      'Menjalankan evaluasi hard filter deterministik (Tier 0) dan penilaian rubrik semantik berbasis bukti nyata.',
    inputSchema: z.object({
      placeId: z.string().min(1),
      scoreThreshold: z.number().int().min(50).max(90),
    }),
  },
  {
    name: 'upsert_lead_crm',
    agent: 'Auditor',
    description:
      'Menyimpan atau memperbarui profil mitra B2B dan hasil audit ke tabel leads dengan isolasi workspace_id.',
    inputSchema: z.object({
      workspaceId: z.string().min(1),
      companyName: z.string().min(1),
      city: z.string().min(1),
      qualificationScore: z.number().int().min(0).max(100),
    }),
  },
  {
    name: 'prepare_cooperation_doc',
    agent: 'Document',
    description:
      'Menyiapkan dokumen kerja sama B2B (UPLOADED_PDF, FILLED_DOCX, atau AI_PDF) dan mencatat metadata ke proposals.',
    inputSchema: z.object({
      leadId: z.string().min(1),
      docMode: z.enum(['UPLOADED_PDF', 'FILLED_DOCX', 'AI_PDF']),
      uploadedDocId: z.string().optional(),
    }),
  },
  {
    name: 'stage_outreach_draft',
    agent: 'Outreach',
    description:
      'Menyusun draf pesan penawaran personal dan mengantrekannya ke outreach_queue berstatus PENDING_APPROVAL.',
    inputSchema: z.object({
      workspaceId: z.string().min(1),
      leadId: z.string().min(1),
      proposalId: z.string().min(1),
      channel: z.enum(['WHATSAPP', 'EMAIL']),
    }),
  },
  {
    name: 'revise_outreach_draft',
    agent: 'Outreach',
    description:
      'Merevisi draf pesan outreach berdasarkan catatan penolakan manusia (maksimal 2 kali revisi).',
    inputSchema: z.object({
      outreachId: z.string().min(1),
      rejectionNote: z.string().min(3),
    }),
  },
] as const;

export const REGISTERED_TOOL_NAMES: readonly RegisteredToolName[] = TOOL_DEFINITIONS.map(
  (tool) => tool.name,
);

export const FORBIDDEN_SEND_TOOL_PATTERNS: readonly RegExp[] = [
  /send_/i,
  /dispatch/i,
  /webhook/i,
  /blast/i,
  /deliver_message/i,
  /send_whatsapp/i,
  /send_email/i,
];

export function assertHardLockCompliance(): void {
  if (TOOL_DEFINITIONS.length !== 7) {
    throw new Error(
      `FR-03 Violation: toolRegistry harus berisi tepat 7 tool, ditemukan ${TOOL_DEFINITIONS.length}.`,
    );
  }

  const seen = new Set<string>();
  for (const tool of TOOL_DEFINITIONS) {
    if (seen.has(tool.name)) {
      throw new Error(`Duplikasi tool di toolRegistry: ${tool.name}`);
    }
    seen.add(tool.name);

    for (const pattern of FORBIDDEN_SEND_TOOL_PATTERNS) {
      if (pattern.test(tool.name)) {
        throw new Error(
          `FR-03 Violation: Tool pengiriman eksternal dilarang terdaftar (${tool.name}).`,
        );
      }
    }
  }
}

assertHardLockCompliance();
