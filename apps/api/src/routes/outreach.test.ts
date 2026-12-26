import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  ApiErrorPayloadSchema,
  ApproveOutreachResponseSchema,
  RejectOutreachResponseSchema,
  WORKSPACE_HEADER,
  detectPhoneType,
  type ApprovalStatus,
  type OutreachQueueItem,
} from '@temuinrekan/shared';
import {
  REGISTERED_TOOL_NAMES,
  assertHardLockCompliance,
} from '../agents/toolRegistry.js';
import { createApp } from '../app.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import {
  createOutreachRouter,
  normalizeWhatsAppPreviewUrl,
  type OutreachRouteDeps,
} from './outreach.js';

const MOCK_WORKSPACE: WorkspaceRecord = {
  id: 'ws_demo_outreach_test',
  user_id: null,
  business_name: 'Apotek Sehat Lampung',
  business_type: 'Apotek & Kesehatan',
  owner_name: 'Budi Santoso',
  contact_info: '0812-3456-7890',
  test_email: 'juri.test@example.com',
  byok_enabled: false,
  byok_provider: null,
  byok_api_key_encrypted: null,
  byok_reasoning_model: null,
  byok_fast_model: null,
  is_demo: true,
};

function createItem(id: string, overrides: Partial<OutreachQueueItem> = {}): OutreachQueueItem {
  return {
    id,
    workspace_id: MOCK_WORKSPACE.id,
    lead_id: '11111111-1111-4111-8111-111111111111',
    proposal_id: '22222222-2222-4222-8222-222222222222',
    channel: 'WHATSAPP',
    subject: null,
    draft_message: 'Halo Tim PT Farma Nusantara, kami ingin menjajaki kerja sama suplai apotek.',
    approval_status: 'PENDING_APPROVAL',
    revision_count: 0,
    rejection_note: null,
    approved_by: null,
    sent_at: null,
    sandbox_payload_json: null,
    created_at: new Date().toISOString(),
    lead: {
      id: '11111111-1111-4111-8111-111111111111',
      company_name: 'PT Farma Nusantara Lampung',
      category: 'Pabrik Farmasi & PBF',
      city: 'Bandar Lampung',
      phone: '0721-555123',
    },
    proposal: {
      id: '22222222-2222-4222-8222-222222222222',
      doc_mode: 'FILLED_DOCX',
      file_url: '/templates/template_kerjasama_apotek.docx',
      file_mime_type:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      file_name: 'template_kerjasama_apotek.docx',
    },
    ...overrides,
  };
}

function createInMemoryOutreachDeps(
  initialItems: OutreachQueueItem[],
  overrides: Partial<OutreachRouteDeps> = {},
) {
  const store = new Map(initialItems.map((item) => [item.id, structuredClone(item)]));
  const contactedLeads = new Set<string>();
  const sentEmails: Array<{ to: string; subject: string }> = [];

  const deps: Partial<OutreachRouteDeps> = {
    lookupWorkspace: async (id) => (id === MOCK_WORKSPACE.id ? MOCK_WORKSPACE : null),
    resendApiKey: undefined,
    sendResendEmail: async (input) => {
      sentEmails.push({ to: input.to, subject: input.subject });
    },
    listOutreach: async (_wsId, statuses?: ApprovalStatus[]) =>
      Array.from(store.values()).filter((item) =>
        statuses ? statuses.includes(item.approval_status) : true,
      ),
    getOutreachById: async (_wsId, id) => {
      const found = store.get(id);
      return found ? structuredClone(found) : null;
    },
    updatePendingDraft: async (_wsId, id, patch) => {
      const current = store.get(id);
      if (!current || current.approval_status !== 'PENDING_APPROVAL') return null;
      const next: OutreachQueueItem = {
        ...current,
        draft_message: patch.draft_message,
        subject: patch.subject !== undefined ? patch.subject : current.subject,
      };
      store.set(id, next);
      return structuredClone(next);
    },
    updateLeadContact: async (_wsId, leadId, patch) => {
      let matched = false;
      for (const item of store.values()) {
        if (item.lead_id === leadId && item.lead) {
          matched = true;
          const officePhone =
            patch.office_phone !== undefined
              ? patch.office_phone
              : item.lead.office_phone ?? item.lead.phone ?? null;
          const whatsappNumber =
            patch.whatsapp_number !== undefined
              ? patch.whatsapp_number
              : item.lead.whatsapp_number ?? null;
          const email = patch.email !== undefined ? patch.email : item.lead.email ?? null;
          const picName = patch.pic_name !== undefined ? patch.pic_name : item.lead.pic_name ?? null;
          item.lead = {
            ...item.lead,
            office_phone: officePhone,
            whatsapp_number: whatsappNumber,
            email,
            pic_name: picName,
            phone_type: detectPhoneType(whatsappNumber ?? item.lead.phone ?? officePhone),
          };
        }
      }
      return matched;
    },
    // Atomic claim simulating PostgreSQL conditional UPDATE ... WHERE approval_status = 'PENDING_APPROVAL'
    claimPendingForApproval: async (_wsId, id) => {
      const current = store.get(id);
      if (!current || current.approval_status !== 'PENDING_APPROVAL') {
        return null;
      }
      current.approval_status = 'APPROVED';
      store.set(id, current);
      return structuredClone(current);
    },
    finalizeSentOutreach: async ({ outreachId, leadId, approvedBy, sentAt, sandboxPayload }) => {
      const current = store.get(outreachId);
      if (!current) return;
      current.approval_status = 'SENT';
      current.approved_by = approvedBy;
      current.sent_at = sentAt;
      current.sandbox_payload_json = sandboxPayload;
      contactedLeads.add(leadId);
    },
    applyRevisionResult: async ({
      outreachId,
      subject,
      draftMessage,
      rejectionNote,
      nextRevisionCount,
    }) => {
      const current = store.get(outreachId);
      if (!current || current.approval_status !== 'PENDING_APPROVAL') return false;
      current.subject = subject;
      current.draft_message = draftMessage;
      current.rejection_note = rejectionNote;
      current.revision_count = nextRevisionCount;
      return true;
    },
    markRejected: async ({ outreachId, rejectionNote }) => {
      const current = store.get(outreachId);
      if (!current || current.approval_status !== 'PENDING_APPROVAL') return false;
      current.approval_status = 'REJECTED';
      current.rejection_note = rejectionNote;
      return true;
    },
    reviseDraft: async (params) => ({
      subject: params.channel === 'EMAIL' ? 'Subjek Revisi AI' : null,
      draftMessage: `Revisi AI berdasarkan catatan: ${params.rejectionNote}`,
      usage: { promptTokens: 100, completionTokens: 40, estimatedCostIdr: 1.2 },
    }),
    ...overrides,
  };

  return { deps, store, contactedLeads, sentEmails };
}

async function withOutreachServer(
  deps: Partial<OutreachRouteDeps>,
  run: (baseUrl: string) => Promise<void>,
) {
  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    disableDefaultRoutes: true,
    mountRoutes: (routerApp) => {
      routerApp.use('/api/outreach', createOutreachRouter(deps));
    },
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

test('FR-03 Hard Lock: toolRegistry contains exactly 7 non-sending tools and normalizeWhatsAppPreviewUrl handles phone edge cases', () => {
  assert.doesNotThrow(() => assertHardLockCompliance());
  assert.equal(REGISTERED_TOOL_NAMES.length, 7);

  assert.equal(
    normalizeWhatsAppPreviewUrl('0721-555123', 'Halo mitra'),
    'https://wa.me/62721555123?text=Halo%20mitra',
  );
  assert.equal(
    normalizeWhatsAppPreviewUrl('+62 812-3456-7890', 'Tes'),
    'https://wa.me/6281234567890?text=Tes',
  );
  assert.equal(normalizeWhatsAppPreviewUrl(null, 'Halo'), null);
  assert.equal(normalizeWhatsAppPreviewUrl('123', 'Halo'), null);
});

test('FR-04 Optimistic Locking: parallel double-click approve processes exactly once and returns 409 on duplicate', async () => {
  const item = createItem('10000000-0000-4000-8000-000000000001');
  const { deps, contactedLeads, sentEmails } = createInMemoryOutreachDeps([item], {
    resendApiKey: 're_test_key',
  });

  await withOutreachServer(deps, async (baseUrl) => {
    const [res1, res2] = await Promise.all([
      fetch(`${baseUrl}/api/outreach/${item.id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
        },
        body: JSON.stringify({ sendToTestEmail: true }),
      }),
      fetch(`${baseUrl}/api/outreach/${item.id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
        },
        body: JSON.stringify({ sendToTestEmail: true }),
      }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const okRes = res1.status === 200 ? res1 : res2;
    const conflictRes = res1.status === 409 ? res1 : res2;

    const okBody = ApproveOutreachResponseSchema.parse(await okRes.json());
    assert.equal(okBody.processedCount, 1);
    assert.equal(okBody.results[0]?.testEmailStatus, 'SENT_VIA_RESEND');
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0]?.to, MOCK_WORKSPACE.test_email);
    assert.equal(contactedLeads.has(item.lead_id), true);

    const conflictBody = ApiErrorPayloadSchema.parse(await conflictRes.json());
    assert.equal(conflictBody.error.code, 'ALREADY_PROCESSED');
  });
});

test('Batch approve handles Resend fallback SIMULATED_EMAIL_LOGGED, null phone, and skips processed items', async () => {
  const item1 = createItem('20000000-0000-4000-8000-000000000001', {
    lead: {
      id: '11111111-1111-4111-8111-111111111111',
      company_name: 'PT Tanpa Telepon',
      category: 'PBF',
      city: 'Lampung',
      phone: null,
    },
  });
  const item2 = createItem('20000000-0000-4000-8000-000000000002', {
    approval_status: 'SENT',
  });

  const { deps } = createInMemoryOutreachDeps([item1, item2], {
    resendApiKey: undefined, // Force fallback to SIMULATED_EMAIL_LOGGED
  });

  await withOutreachServer(deps, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/outreach/batch-approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
      },
      body: JSON.stringify({
        outreachIds: [item1.id, item2.id],
        sendToTestEmail: true,
      }),
    });

    assert.equal(res.status, 200);
    const body = ApproveOutreachResponseSchema.parse(await res.json());
    assert.equal(body.processedCount, 1);
    assert.equal(body.skippedCount, 1);
    assert.equal(body.results[0]?.whatsappPreviewUrl, null);
    assert.equal(body.results[0]?.testEmailStatus, 'SIMULATED_EMAIL_LOGGED');
  });
});

test('PATCH edits pending draft and POST /reject supports regenerate up to 2x then returns 400 MAX_REVISIONS_EXCEEDED', async () => {
  const item = createItem('30000000-0000-4000-8000-000000000001', {
    channel: 'EMAIL',
    subject: 'Penawaran Awal',
  });
  const { deps } = createInMemoryOutreachDeps([item]);

  await withOutreachServer(deps, async (baseUrl) => {
    // Manual edit
    const patchRes = await fetch(`${baseUrl}/api/outreach/${item.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
      },
      body: JSON.stringify({
        subject: 'Penawaran Suplai Bulanan',
        draft_message: 'Halo tim mitra, ini pesan hasil edit manual manusia.',
      }),
    });
    assert.equal(patchRes.status, 200);
    const patched = (await patchRes.json()) as OutreachQueueItem;
    assert.equal(patched.subject, 'Penawaran Suplai Bulanan');

    // Regenerate #1
    const rev1 = await fetch(`${baseUrl}/api/outreach/${item.id}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
      },
      body: JSON.stringify({ rejectionNote: 'Tolong dibuat lebih ringkas.', regenerate: true }),
    });
    assert.equal(rev1.status, 200);
    const rev1Body = RejectOutreachResponseSchema.parse(await rev1.json());
    assert.equal(rev1Body.status, 'REGENERATED');
    assert.equal(rev1Body.revision_count, 1);

    // Regenerate #2
    const rev2 = await fetch(`${baseUrl}/api/outreach/${item.id}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
      },
      body: JSON.stringify({ rejectionNote: 'Tambahkan estimasi pengiriman.', regenerate: true }),
    });
    assert.equal(rev2.status, 200);
    const rev2Body = RejectOutreachResponseSchema.parse(await rev2.json());
    assert.equal(rev2Body.revision_count, 2);

    // Regenerate #3 -> 400 MAX_REVISIONS_EXCEEDED
    const rev3 = await fetch(`${baseUrl}/api/outreach/${item.id}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
      },
      body: JSON.stringify({ rejectionNote: 'Coba revisi ketiga.', regenerate: true }),
    });
    assert.equal(rev3.status, 400);
    const rev3Body = ApiErrorPayloadSchema.parse(await rev3.json());
    assert.equal(rev3Body.error.code, 'MAX_REVISIONS_EXCEEDED');

    // Final reject without regenerate -> REJECTED
    const finalRej = await fetch(`${baseUrl}/api/outreach/${item.id}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
      },
      body: JSON.stringify({ rejectionNote: 'Tidak cocok dengan jadwal kami.', regenerate: false }),
    });
    assert.equal(finalRej.status, 200);
    const finalBody = RejectOutreachResponseSchema.parse(await finalRej.json());
    assert.equal(finalBody.status, 'REJECTED');
    assert.equal(finalBody.approval_status, 'REJECTED');
  });
});

test('PATCH /:id/contact upgrades landline to WA + email, and approve supports LEAD_EMAIL & mailtoUrl', async () => {
  const item = createItem('40000000-0000-4000-8000-000000000001', {
    channel: 'EMAIL',
    subject: 'Penawaran Kerja Sama Suplai Obat',
    lead: {
      id: '11111111-1111-4111-8111-111111111111',
      company_name: 'PT Sinar Pharma Mandiri',
      category: 'PBF',
      city: 'Bandar Lampung',
      phone: '0721-482100',
      office_phone: '0721-482100',
      whatsapp_number: null,
      email: null,
      phone_type: 'LANDLINE',
    },
  });

  const landlineOnly = createItem('40000000-0000-4000-8000-000000000002', {
    lead_id: '99999999-9999-4999-8999-999999999999',
    lead: {
      id: '99999999-9999-4999-8999-999999999999',
      company_name: 'CV Telepon Kabel Saja',
      category: 'PBF',
      city: 'Bandar Lampung',
      phone: '0721-555999',
      office_phone: '0721-555999',
      whatsapp_number: null,
      email: null,
      phone_type: 'LANDLINE',
    },
  });

  const { deps, sentEmails } = createInMemoryOutreachDeps([item, landlineOnly], {
    resendApiKey: 're_test_key',
  });

  await withOutreachServer(deps, async (baseUrl) => {
    // 1. Landline-only item approves cleanly without broken wa.me link and reports phoneType LANDLINE
    const landlineApprove = await fetch(`${baseUrl}/api/outreach/${landlineOnly.id}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
      },
      body: JSON.stringify({ emailTargetMode: 'SKIP' }),
    });
    assert.equal(landlineApprove.status, 200);
    const landlineBody = ApproveOutreachResponseSchema.parse(await landlineApprove.json());
    assert.equal(landlineBody.results[0]?.whatsappPreviewUrl, null);
    assert.equal(landlineBody.results[0]?.phoneType, 'LANDLINE');
    assert.equal(landlineBody.results[0]?.mailtoUrl, null);

    // 2. Edit contact inline: add mobile WA + manual lead email + PIC name
    const contactRes = await fetch(`${baseUrl}/api/outreach/${item.id}/contact`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
      },
      body: JSON.stringify({
        whatsapp_number: '0812-8899-0011',
        email: 'pengadaan@sinarpharma.co.id',
        pic_name: 'Ibu Rina',
      }),
    });
    assert.equal(contactRes.status, 200);
    const updatedItem = (await contactRes.json()) as OutreachQueueItem;
    assert.equal(updatedItem.lead?.whatsapp_number, '0812-8899-0011');
    assert.equal(updatedItem.lead?.office_phone, '0721-482100');
    assert.equal(updatedItem.lead?.email, 'pengadaan@sinarpharma.co.id');
    assert.equal(updatedItem.lead?.phone_type, 'MOBILE_WA');

    // 3. Approve with emailTargetMode: 'LEAD_EMAIL' -> sends to manual email & returns wa.me + mailto:
    const approveRes = await fetch(`${baseUrl}/api/outreach/${item.id}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: MOCK_WORKSPACE.id,
      },
      body: JSON.stringify({ emailTargetMode: 'LEAD_EMAIL' }),
    });
    assert.equal(approveRes.status, 200);
    const approveBody = ApproveOutreachResponseSchema.parse(await approveRes.json());
    assert.equal(approveBody.results[0]?.phoneType, 'MOBILE_WA');
    assert.ok(
      approveBody.results[0]?.whatsappPreviewUrl?.startsWith('https://wa.me/6281288990011?text='),
    );
    assert.ok(
      approveBody.results[0]?.mailtoUrl?.startsWith('mailto:pengadaan@sinarpharma.co.id?subject='),
    );
    assert.ok(
      approveBody.results[0]?.gmailComposeUrl?.startsWith(
        'https://mail.google.com/mail/?view=cm&fs=1&to=pengadaan%40sinarpharma.co.id',
      ),
    );
    assert.equal(approveBody.results[0]?.testEmailStatus, 'SENT_VIA_RESEND');
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0]?.to, 'pengadaan@sinarpharma.co.id');
  });
});
