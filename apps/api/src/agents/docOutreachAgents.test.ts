import assert from 'node:assert/strict';
import test from 'node:test';
import type { PartnerAudit, SseAgentEvent } from '@temuinrekan/shared';
import {
  createSimpleDocxBuffer,
  extractDocxPlaceholders,
} from '../lib/docProcessor.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import { runDocumentAgent, type DocumentAgentStore } from './documentAgent.js';
import {
  buildOfficialProposalLink,
  injectDeterministicDocumentLink,
  reviseOutreachDraft,
  runOutreachAgent,
} from './outreachAgent.js';
import type { LeadRecord, OutreachRecord, ProposalRecord } from './pipeline.js';

const WORKSPACE: WorkspaceRecord = {
  id: 'ws_demo_doc_test',
  user_id: null,
  business_name: 'Apotek Sehat Lampung',
  business_type: 'Apotek & Kesehatan',
  owner_name: 'Budi Santoso',
  contact_info: '0812-3456-7890 | halo@apoteksehat.id',
  test_email: 'juri@example.com',
  byok_enabled: false,
  byok_provider: null,
  byok_api_key_encrypted: null,
  byok_reasoning_model: null,
  byok_fast_model: null,
  is_demo: true,
};

const LEAD: LeadRecord = {
  id: '11111111-1111-4111-8111-111111111111',
  workspace_id: WORKSPACE.id,
  last_run_id: null,
  place_id: 'sim_pbf_01',
  company_name: 'PT Farma Nusantara Lampung',
  category: 'Pabrik Farmasi & PBF',
  city: 'Bandar Lampung',
  address: 'Jl. Soekarno Hatta Km 7, Bandar Lampung',
  contact_info_json: { phone: '0721-555123' },
  raw_place_data_json: { rating: 4.7 },
  data_source: 'SIMULATED_FALLBACK',
  qualification_score: 88,
  rubric_evaluation_json: {},
  status: 'QUALIFIED',
  is_custom: false,
};

const AUDIT: PartnerAudit = {
  passed_hard_filters: true,
  failed_filter_reason: null,
  criteria_scores: [
    {
      criterion_id: 'c1',
      criterion_name: 'Pabrik / PBF',
      max_weight: 40,
      awarded_score: 36,
      evidence: 'Terdaftar sebagai Pabrik Farmasi & PBF di Bandar Lampung.',
    },
  ],
  executive_summary: 'Distributor PBF resmi di Bandar Lampung dengan rating 4.7.',
  recommended_angle: 'Ajukan kerja sama pengadaan stok obat rutin bulanan.',
};

test('runDocumentAgent Mode 1 (UPLOADED_PDF) runs Tier 0 with 0 LLM calls', async () => {
  let llmCalls = 0;
  const events: SseAgentEvent[] = [];

  const store: DocumentAgentStore = {
    async getUploadedDocument() {
      return {
        id: 'doc_1234',
        workspace_id: WORKSPACE.id,
        file_name: 'profil.pdf',
        doc_type: 'UPLOADED_PDF',
        storage_path: `${WORKSPACE.id}/doc_1234.pdf`,
        file_url: `storage://uploaded-templates/${WORKSPACE.id}/doc_1234.pdf`,
        detected_placeholders_json: [],
        extracted_text: 'Profil Apotek Sehat Lampung untuk pengadaan farmasi.',
      };
    },
    async downloadUploadedTemplate() {
      throw new Error('should not download template for Mode 1');
    },
    async uploadGeneratedDocument() {
      throw new Error('should not upload generated file for Mode 1');
    },
    async insertProposal(payload) {
      return payload;
    },
  };

  const result = await runDocumentAgent(
    {
      workspace: WORKSPACE,
      lead: LEAD,
      audit: AUDIT,
      goalPrompt: 'Cari pabrik obat Lampung',
      docMode: 'UPLOADED_PDF',
      uploadedDocId: 'doc_1234',
    },
    (ev) => events.push(ev),
    {
      store,
      generateJson: (async () => {
        llmCalls += 1;
        throw new Error('LLM must not be called in Mode 1');
      }) as typeof import('../lib/llmRouter.js').generateStructuredJson,
    },
  );

  assert.equal(llmCalls, 0);
  assert.equal(result.usage.estimatedCostIdr, 0);
  assert.equal(result.proposal.doc_mode, 'UPLOADED_PDF');
  assert.equal(events[0]?.type, 'DOC_READY');
});

test('runDocumentAgent Mode 2 (FILLED_DOCX) fills all placeholders and leaves zero {{...}} tokens', async () => {
  const templateBuf = createSimpleDocxBuffer([
    { text: 'Kepada {{nama_mitra}} di {{alamat_mitra}}' },
    { text: 'Dari {{nama_pengirim}}: {{alasan_kecocokan}}' },
  ]);

  let uploadedBuffer: Buffer | null = null;
  const events: SseAgentEvent[] = [];

  const store: DocumentAgentStore = {
    async getUploadedDocument() {
      return {
        id: 'doc_docx',
        workspace_id: WORKSPACE.id,
        file_name: 'template.docx',
        doc_type: 'FILLED_DOCX',
        storage_path: `${WORKSPACE.id}/doc_docx.docx`,
        file_url: `storage://uploaded-templates/${WORKSPACE.id}/doc_docx.docx`,
        detected_placeholders_json: ['nama_mitra', 'alamat_mitra', 'nama_pengirim', 'alasan_kecocokan'],
        extracted_text: null,
      };
    },
    async downloadUploadedTemplate() {
      return templateBuf;
    },
    async uploadGeneratedDocument({ storagePath, buffer }) {
      uploadedBuffer = buffer;
      return `https://example.supabase.co/storage/v1/object/public/generated-documents/${storagePath}`;
    },
    async insertProposal(payload) {
      return payload;
    },
  };

  const result = await runDocumentAgent(
    {
      workspace: WORKSPACE,
      lead: LEAD,
      audit: AUDIT,
      goalPrompt: 'Cari pabrik obat Lampung',
      docMode: 'FILLED_DOCX',
      uploadedDocId: 'doc_docx',
    },
    (ev) => events.push(ev),
    {
      store,
      generateJson: (async () => ({
        data: {
          variables: {
            nama_mitra: 'PT Farma Nusantara Lampung',
            alamat_mitra: 'Jl. Soekarno Hatta Km 7, Bandar Lampung',
            nama_pengirim: 'Apotek Sehat Lampung',
            alasan_kecocokan: 'Reputasi PBF 4.7 dan kelengkapan izin distribusi resmi.',
          },
        },
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        promptTokens: 300,
        completionTokens: 120,
        estimatedCostIdr: 8.5,
      })) as typeof import('../lib/llmRouter.js').generateStructuredJson,
    },
  );

  assert.ok(uploadedBuffer);
  assert.deepEqual(extractDocxPlaceholders(uploadedBuffer!), []);
  assert.equal(result.proposal.doc_mode, 'FILLED_DOCX');
  assert.equal(result.usage.estimatedCostIdr, 8.5);
  assert.equal(events[0]?.type, 'DOC_READY');
});

test('runOutreachAgent stages PENDING_APPROVAL with deterministic link and reviseOutreachDraft blocks revision > 2', async () => {
  const proposal: ProposalRecord = {
    id: '22222222-2222-4222-8222-222222222222',
    workspace_id: WORKSPACE.id,
    lead_id: LEAD.id,
    doc_mode: 'FILLED_DOCX',
    template_variables_json: { nama_mitra: LEAD.company_name },
    structured_content_json: null,
    file_url: 'https://acvprelqlbtcpzkiqiay.supabase.co/storage/v1/object/public/generated-documents/ws/doc.docx',
    file_mime_type:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };

  const events: SseAgentEvent[] = [];
  const staged = await runOutreachAgent(
    {
      workspace: WORKSPACE,
      lead: LEAD,
      audit: AUDIT,
      proposal,
      channel: 'WHATSAPP',
    },
    (ev) => events.push(ev),
    {
      store: {
        async insertOutreach(payload): Promise<OutreachRecord> {
          return {
            ...payload,
            id: '33333333-3333-4333-8333-333333333333',
            rejection_note: null,
            approved_by: null,
            sent_at: null,
            sandbox_payload_json: null,
          };
        },
      },
      generateJson: (async () => ({
        data: {
          subject: 'Seharusnya jadi null untuk WA',
          message_body:
            'Halo Tim PT Farma Nusantara Lampung, kami dari Apotek Sehat Lampung melihat reputasi PBF Anda sangat baik di Bandar Lampung dan ingin mengajukan kerja sama suplai bulanan.',
        },
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-chat',
        promptTokens: 200,
        completionTokens: 70,
        estimatedCostIdr: 2.1,
      })) as typeof import('../lib/llmRouter.js').generateStructuredJson,
    },
  );

  assert.equal(staged.outreach.approval_status, 'PENDING_APPROVAL');
  assert.equal(staged.outreach.subject, null);
  assert.ok(staged.outreach.draft_message.includes(proposal.file_url));
  assert.equal(events[0]?.type, 'DRAFT_STAGED');

  // Helper checks
  const fallbackLink = buildOfficialProposalLink(
    { id: proposal.id, file_url: 'storage://uploaded-templates/ws/a.pdf' },
    WORKSPACE.id,
    'http://localhost:4000',
  );
  assert.equal(
    fallbackLink,
    `http://localhost:4000/api/proposals/${proposal.id}/file?workspaceId=${WORKSPACE.id}`,
  );
  assert.equal(
    injectDeterministicDocumentLink(`Halo\n\nDokumen kerja sama dapat ditinjau di: ${fallbackLink}`, fallbackLink).split(fallbackLink).length - 1,
    1,
  );

  // Revision limit check (revision_count >= 2 -> 400 MAX_REVISIONS_EXCEEDED)
  await assert.rejects(
    () =>
      reviseOutreachDraft({
        workspace: WORKSPACE,
        channel: 'WHATSAPP',
        companyName: LEAD.company_name,
        city: LEAD.city,
        proposalId: proposal.id,
        proposalFileUrl: proposal.file_url,
        previousDraft: staged.outreach.draft_message,
        previousSubject: null,
        rejectionNote: 'Tolong persingkat lagi.',
        currentRevisionCount: 2,
      }),
    (err: unknown) => {
      assert.ok(err && typeof err === 'object' && 'code' in err && err.code === 'MAX_REVISIONS_EXCEEDED');
      return true;
    },
  );
});
