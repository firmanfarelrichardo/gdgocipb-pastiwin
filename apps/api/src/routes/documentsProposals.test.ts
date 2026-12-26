import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  ApiErrorPayloadSchema,
  GenerateProposalsResponseSchema,
  ProposalDetailResponseSchema,
  UploadDocumentResponseSchema,
  WORKSPACE_HEADER,
  type ProposalListItem,
} from '@temuinrekan/shared';
import type { LeadRecord } from '../agents/pipeline.js';
import { createApp } from '../app.js';
import {
  DOCX_MIME_TYPE,
  PDF_MIME_TYPE,
  createSimpleDocxBuffer,
} from '../lib/docProcessor.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import { createDocumentsRouter } from './documents.js';
import { createProposalsRouter } from './proposals.js';

const MOCK_WORKSPACE: WorkspaceRecord = {
  id: 'ws_demo_docs_route',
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
};

async function withServer(
  mountRoutes: (app: ReturnType<typeof createApp>) => void,
  run: (baseUrl: string) => Promise<void>,
) {
  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    disableDefaultRoutes: true,
    mountRoutes,
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address() as AddressInfo;

  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('POST /api/documents/upload validates MIME/size and extracts placeholders on valid .docx', async () => {
  const inserted: unknown[] = [];

  await withServer(
    (app) => {
      app.use(
        '/api/documents',
        createDocumentsRouter({
          lookupWorkspace: async (id) => (id === MOCK_WORKSPACE.id ? MOCK_WORKSPACE : null),
          uploadToStorage: async ({ storagePath }) => `storage://uploaded-templates/${storagePath}`,
          insertUploadedDocument: async (record) => {
            inserted.push(record);
          },
        }),
      );
    },
    async (baseUrl) => {
      // 1. Valid .docx
      const docxBuf = createSimpleDocxBuffer([
        { text: 'Halo {{nama_mitra}} dari {{nama_pengirim}}' },
      ]);
      const validForm = new FormData();
      validForm.append(
        'file',
        new Blob([docxBuf], { type: DOCX_MIME_TYPE }),
        'template_uji.docx',
      );

      const okRes = await fetch(`${baseUrl}/api/documents/upload`, {
        method: 'POST',
        headers: { [WORKSPACE_HEADER]: MOCK_WORKSPACE.id },
        body: validForm,
      });
      assert.equal(okRes.status, 201);
      const okBody = UploadDocumentResponseSchema.parse(await okRes.json());
      assert.equal(okBody.docType, 'FILLED_DOCX');
      assert.deepEqual(okBody.detectedPlaceholders, ['nama_mitra', 'nama_pengirim']);
      assert.equal(inserted.length, 1);

      // 2. Invalid format (.txt) -> 400 VALIDATION_ERROR
      const badForm = new FormData();
      badForm.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
      const badRes = await fetch(`${baseUrl}/api/documents/upload`, {
        method: 'POST',
        headers: { [WORKSPACE_HEADER]: MOCK_WORKSPACE.id },
        body: badForm,
      });
      assert.equal(badRes.status, 400);
      const badBody = ApiErrorPayloadSchema.parse(await badRes.json());
      assert.equal(badBody.error.code, 'VALIDATION_ERROR');

      // 3. Oversized file (> 5 MB) -> 400 VALIDATION_ERROR
      const bigForm = new FormData();
      bigForm.append(
        'file',
        new Blob([new Uint8Array(5 * 1024 * 1024 + 64)], { type: PDF_MIME_TYPE }),
        'oversized.pdf',
      );
      const bigRes = await fetch(`${baseUrl}/api/documents/upload`, {
        method: 'POST',
        headers: { [WORKSPACE_HEADER]: MOCK_WORKSPACE.id },
        body: bigForm,
      });
      assert.equal(bigRes.status, 400);
      const bigBody = ApiErrorPayloadSchema.parse(await bigRes.json());
      assert.equal(bigBody.error.code, 'VALIDATION_ERROR');
    },
  );
});

test('GET /api/proposals, /:id, and /:id/file?workspaceId= support cross-domain signed & bundled delivery', async () => {
  const sampleProposals: ProposalListItem[] = [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      workspace_id: MOCK_WORKSPACE.id,
      lead_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      doc_mode: 'UPLOADED_PDF',
      template_variables_json: null,
      structured_content_json: { extracted_text: 'Ringkasan profil apotek.' },
      file_url: 'storage://uploaded-templates/ws_demo_docs_route/doc_1.pdf',
      file_mime_type: PDF_MIME_TYPE,
      file_name: 'doc_1.pdf',
      created_at: new Date().toISOString(),
      lead: {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        company_name: 'PT Farma Nusantara Lampung',
        category: 'PBF',
        city: 'Bandar Lampung',
      },
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      workspace_id: MOCK_WORKSPACE.id,
      lead_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      doc_mode: 'FILLED_DOCX',
      template_variables_json: { nama_mitra: 'PT Farma Nusantara Lampung' },
      structured_content_json: null,
      file_url: '/templates/template_kerjasama_apotek.docx',
      file_mime_type: DOCX_MIME_TYPE,
      file_name: 'template_kerjasama_apotek.docx',
      created_at: new Date().toISOString(),
      lead: {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        company_name: 'PT Farma Nusantara Lampung',
        category: 'PBF',
        city: 'Bandar Lampung',
      },
    },
  ];

  await withServer(
    (app) => {
      app.use(
        '/api/proposals',
        createProposalsRouter({
          lookupWorkspace: async (id) => (id === MOCK_WORKSPACE.id ? MOCK_WORKSPACE : null),
          listProposals: async (_wsId, docMode) =>
            docMode ? sampleProposals.filter((p) => p.doc_mode === docMode) : sampleProposals,
          getProposalDetail: async (_wsId, proposalId) => {
            const found = sampleProposals.find((p) => p.id === proposalId);
            return found ? { proposal: found, extracted_text: 'Ringkasan profil apotek.' } : null;
          },
          createSignedStorageUrl: async (bucket, storagePath) =>
            `https://signed.supabase.co/${bucket}/${storagePath}?token=abc`,
        }),
      );
    },
    async (baseUrl) => {
      // List filtered
      const listRes = await fetch(`${baseUrl}/api/proposals?docMode=UPLOADED_PDF`, {
        headers: { [WORKSPACE_HEADER]: MOCK_WORKSPACE.id },
      });
      assert.equal(listRes.status, 200);
      const listBody = (await listRes.json()) as ProposalListItem[];
      assert.equal(listBody.length, 1);

      // Detail
      const detailRes = await fetch(
        `${baseUrl}/api/proposals/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa`,
        { headers: { [WORKSPACE_HEADER]: MOCK_WORKSPACE.id } },
      );
      assert.equal(detailRes.status, 200);
      const detailBody = ProposalDetailResponseSchema.parse(await detailRes.json());
      assert.equal(detailBody.extracted_text, 'Ringkasan profil apotek.');

      // /file via ?workspaceId= redirects to signed URL for private storage
      const fileRedirectRes = await fetch(
        `${baseUrl}/api/proposals/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/file?workspaceId=${MOCK_WORKSPACE.id}`,
        { redirect: 'manual' },
      );
      assert.equal(fileRedirectRes.status, 302);
      assert.ok(
        fileRedirectRes.headers
          .get('location')
          ?.startsWith('https://signed.supabase.co/uploaded-templates/'),
      );

      // /file streams bundled template for /templates/...
      const bundledRes = await fetch(
        `${baseUrl}/api/proposals/cccccccc-cccc-4ccc-8ccc-cccccccccccc/file?workspaceId=${MOCK_WORKSPACE.id}`,
      );
      assert.equal(bundledRes.status, 200);
      assert.equal(bundledRes.headers.get('content-type'), DOCX_MIME_TYPE);
      const bytes = await bundledRes.arrayBuffer();
      assert.ok(bytes.byteLength > 500);
    },
  );
});

test('POST /api/proposals/generate builds Phase 2 docs + multi-channel outreach drafts and validates mode rules', async () => {
  const lead1: LeadRecord = {
    id: '11111111-1111-4111-8111-111111111111',
    workspace_id: MOCK_WORKSPACE.id,
    last_run_id: null,
    place_id: 'place_1',
    company_name: 'PT Farma Nusantara Lampung',
    category: 'PBF',
    city: 'Bandar Lampung',
    address: 'Jl. Soekarno Hatta No. 88',
    contact_info_json: { phone: '0721-555123', whatsapp_number: '0812-1111-2222' },
    raw_place_data_json: {},
    data_source: 'SIMULATED_DIRECTORY',
    qualification_score: 88,
    rubric_evaluation_json: {
      executive_summary: 'Distributor resmi aktif dan bereputasi baik.',
      recommended_angle: 'Tawarkan kontrak pengadaan rutin apotek.',
    },
    status: 'SHORTLISTED',
    is_custom: false,
  };
  const lead2: LeadRecord = {
    ...lead1,
    id: '22222222-2222-4222-8222-222222222222',
    company_name: 'PT Sinar Pharma Mandiri',
    qualification_score: 79,
  };

  const docReadyIds: string[] = [];
  const generatedChannels: Array<{ leadId: string; channel: string }> = [];

  await withServer(
    (app) => {
      app.use(
        '/api/proposals',
        createProposalsRouter({
          lookupWorkspace: async (id) => (id === MOCK_WORKSPACE.id ? MOCK_WORKSPACE : null),
          getLeadsByIds: async (_wsId, ids) =>
            [lead1, lead2].filter((lead) => ids.includes(lead.id)),
          markLeadDocReady: async (_wsId, leadId) => {
            docReadyIds.push(leadId);
          },
          runDocumentAgentFn: async (params) => ({
            proposal: {
              id: `prop-${params.lead.id.slice(0, 8)}`,
              workspace_id: params.workspace.id,
              lead_id: params.lead.id,
              doc_mode: params.docMode,
              template_variables_json: { nama_mitra: params.lead.company_name },
              structured_content_json: null,
              file_url: '/templates/template_kerjasama_apotek.docx',
              file_mime_type: DOCX_MIME_TYPE,
            },
            usage: { promptTokens: 50, completionTokens: 20, estimatedCostIdr: 0.5 },
          }),
          runOutreachAgentFn: async (params) => {
            generatedChannels.push({ leadId: params.lead.id, channel: params.channel });
            return {
              outreach: {
                id: `out-${params.lead.id.slice(0, 4)}-${params.channel}`,
                workspace_id: params.workspace.id,
                lead_id: params.lead.id,
                proposal_id: params.proposal.id,
                channel: params.channel,
                subject: params.channel === 'EMAIL' ? 'Penawaran B2B' : null,
                draft_message: 'Halo mitra, berikut dokumen kerja sama resmi kami.',
                approval_status: 'PENDING_APPROVAL',
                revision_count: 0,
                rejection_note: null,
                approved_by: null,
                sent_at: null,
                sandbox_payload_json: null,
              },
              usage: { promptTokens: 40, completionTokens: 15, estimatedCostIdr: 0.4 },
            };
          },
        }),
      );
    },
    async (baseUrl) => {
      // 1. Missing uploadedDocId & useDefaultTemplate: false for FILLED_DOCX -> 400 VALIDATION_ERROR
      const badRes = await fetch(`${baseUrl}/api/proposals/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
        },
        body: JSON.stringify({
          leadIds: [lead1.id],
          docMode: 'FILLED_DOCX',
          useDefaultTemplate: false,
          channels: ['WHATSAPP'],
        }),
      });
      assert.equal(badRes.status, 400);
      assert.equal(ApiErrorPayloadSchema.parse(await badRes.json()).error.code, 'VALIDATION_ERROR');

      // 2. Multi-channel generation for 2 shortlisted leads + 1 missing lead -> partial resilience
      const okRes = await fetch(`${baseUrl}/api/proposals/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
        },
        body: JSON.stringify({
          leadIds: [lead1.id, lead2.id, '33333333-3333-4333-8333-333333333333'],
          docMode: 'FILLED_DOCX',
          useDefaultTemplate: true,
          channels: ['WHATSAPP', 'EMAIL'],
        }),
      });
      assert.equal(okRes.status, 200);
      const parsed = GenerateProposalsResponseSchema.parse(await okRes.json());
      assert.equal(parsed.generatedCount, 2);
      assert.equal(parsed.failedCount, 1);
      assert.equal(parsed.stagedOutreachCount, 4);
      assert.equal(docReadyIds.length, 2);
      assert.equal(generatedChannels.length, 4);
    },
  );
});
