# Agent Specification: TemuinRekan (v1.1)

Dokumen ini mendefinisikan desain kognitif, *system prompt* statis (untuk memaksimalkan *Prefix Caching*), skema validasi JSON/Zod, kontrak 7 *tool calling*, dan larangan mutlak agen untuk sistem **1 Mini CEO Orchestrator + 3 Core Specialist Agent** pada **TemuinRekan**.

---

## 1. Peta Arsitektur Multi-Agen & Tier Routing

| Agen | Peran & Tanggung Jawab | Model Default (System) | Override BYOK | Output / Artefak Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Mini CEO Orchestrator** | Memvalidasi konteks perintah bisnis, memecah *goal prompt* menjadi sub-tugas (`plan_subtasks`), dan menyusun **Dynamic Qualification Rubric** (total = 100 poin). | `deepseek-reasoner` (Tier 2) | `byok_reasoning_model` | JSON rencana eksekusi & `dynamic_rubric_json` ke `agent_runs` + SSE. |
| **Agent 1: Prospect & Auditor** | Mencari calon mitra via Google Places / *Simulated Directory*, menjalankan cek objektif Tier 0, serta menilai kriteria semantik dengan bukti kutipan (`evidence`). | `deepseek-reasoner` (Tier 2) | `byok_reasoning_model` | Entri `leads` lengkap dengan `qualification_score` (0–100) & `rubric_evaluation_json`. |
| **Agent 2: Document & Proposal** | Menyiapkan dokumen kerja sama untuk mitra yang lolos (`>= threshold`) sesuai mode: `UPLOADED_PDF` (**Tier 0, $0 / 0 LLM call**), `FILLED_DOCX`, atau `AI_PDF`. | Tier 0 (Mode 1) / `deepseek-reasoner` (Mode 2 & 3) | `byok_reasoning_model` (Mode 2 & 3) | Berkas `.docx` / `.pdf` di Supabase Storage + entri `proposals`. |
| **Agent 3: Outreach & Reviser** | Menyusun draf pesan WA/Email personal berbasis hasil audit & dokumen, mengantrekannya ke `PENDING_APPROVAL`, serta merevisi draf saat *Reject & Regenerate*. | `deepseek-chat` (Tier 1) | `byok_fast_model` | Entri terkunci di `outreach_queue` (`PENDING_APPROVAL`). |

> **Catatan Fallback (Tier 3):** Seluruh agen otomatis beralih ke `gemini-2.5-flash` apabila API utama mengalami galat `429`, `5xx`, atau latensi melebihi 15 detik.

---

## 2. Daftar 7 Tool Calling Terstruktur

Seluruh aksi agen dijalankan melalui fungsi backend yang terdaftar di *tool registry* (tidak ada *tool* pengiriman pesan eksternal karena dikunci oleh **FR-03 Architectural Hard Lock**):

| Nama Tool | Agen Pemanggil | Parameter Input (Zod) | Aksi Backend & Database |
| :--- | :--- | :--- | :--- |
| `plan_subtasks` | Orchestrator | `{ goalPrompt, docMode, scoreThreshold }` | Menyimpan `subtasks_json` dan `dynamic_rubric_json` ke `agent_runs`, lalu memancarkan event SSE `RUBRIC_CREATED`. |
| `search_business_directory` | Agent 1 (Auditor) | `{ searchQuery, city, maxResults }` | Mengecek `places_cache` -> memanggil **Google Places API (New)** -> *fallback* ke `simulatedDirectory.json`. |
| `evaluate_partner_rubric` | Agent 1 (Auditor) | `{ placeData, dynamicRubric }` | Menjalankan cek *hard filter* & numerik (Tier 0) + penilaian semantik berbobot dengan bukti (`evidence`). |
| `upsert_lead_crm` | Agent 1 (Auditor) | `{ workspaceId, leadPayload }` | Menyimpan/memperbarui data mitra ke tabel `leads` (`QUALIFIED` atau `DISQUALIFIED`) dengan *unique constraint*. |
| `prepare_cooperation_doc` | Agent 2 (Document) | `{ leadId, docMode, uploadedDocId?, variablesMap?, proposalContent? }` | Mengeksekusi `pdf-parse` (Mode 1), `docxtemplater` (Mode 2), atau `@react-pdf/renderer` (Mode 3), lalu menyimpan ke `proposals`. |
| `stage_outreach_draft` | Agent 3 (Outreach) | `{ workspaceId, leadId, proposalId, channel, draftMessage }` | Menyimpan draf pesan + tautan dokumen asli ke `outreach_queue` dengan status wajib `PENDING_APPROVAL`. |
| `revise_outreach_draft` | Agent 3 (Outreach) | `{ outreachId, previousDraft, rejectionNote, leadContext }` | Menulis ulang draf berdasarkan umpan balik manusia (`revision_count + 1`, maks. 2x). |

---

## 3. Skema Validasi Zod (`packages/shared/src/schemas/agentSchemas.ts`)

Skema ini menjadi kontrak mutlak antara output JSON LLM dan kode backend sebelum data disimpan atau dirender ke dokumen.

```ts
import { z } from 'zod';

// 1. Skema Dynamic Qualification Rubric (Orchestrator — Discriminated Union)
export const HardFilterFieldSchema = z.enum([
  'business_status',
  'has_contact',
  'city_match',
  'min_rating',
]);

export const RubricCriterionSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['NUMERIC_RULE', 'SEMANTIC_LLM']),
  description: z.string(),
  weight: z.number().int().min(5).max(60),
});

export const DynamicRubricSchema = z.discriminatedUnion('is_valid_b2b_request', [
  z.object({
    is_valid_b2b_request: z.literal(false),
    rejection_reason: z.string().min(5),
  }),
  z.object({
    is_valid_b2b_request: z.literal(true),
    rejection_reason: z.null(),
    search_query: z.string().min(3),
    target_city: z.string().min(2),
    hard_filters: z.array(
      z.object({
        field: HardFilterFieldSchema,
        expected: z.string(),
        reason: z.string(),
      })
    ),
    weighted_criteria: z
      .array(RubricCriterionSchema)
      .min(3)
      .max(5)
      .refine(
        (items) => items.reduce((acc, item) => acc + item.weight, 0) === 100,
        { message: 'Total bobot weighted_criteria wajib tepat 100 poin.' }
      ),
    subtasks: z.array(z.string()).min(3).max(6),
  }),
]);

// 2. Skema Evaluasi Mitra (Agent 1)
export const CriterionScoreSchema = z.object({
  criterion_id: z.string(),
  criterion_name: z.string(),
  max_weight: z.number().int(),
  awarded_score: z.number().int().min(0),
  evidence: z.string().min(10, 'Wajib menyertakan bukti kutipan dari data bisnis.'),
});

export const PartnerAuditSchema = z.object({
  passed_hard_filters: z.boolean(),
  failed_filter_reason: z.string().nullable(),
  criteria_scores: z.array(CriterionScoreSchema),
  executive_summary: z.string().min(20),
  recommended_angle: z.string().min(15),
});

// 3. Skema Output Dokumen (Agent 2)
export const FilledDocxVariablesSchema = z.object({
  variables: z.record(z.string(), z.string().min(1)),
});

export const AiProposalContentSchema = z.object({
  proposal_title: z.string(),
  identified_gaps: z.array(z.string()).min(2).max(4),
  proposed_solutions: z.array(z.string()).min(2).max(4),
  packages: z.array(
    z.object({
      tier: z.enum(['Basic', 'Pro', 'Enterprise']),
      name: z.string(),
      price_idr: z.number().int().positive(),
      deliverables: z.array(z.string()).min(2),
    })
  ).length(3),
  recommended_tier: z.enum(['Basic', 'Pro', 'Enterprise']),
});

// 4. Skema Draf Outreach (Agent 3)
export const OutreachDraftSchema = z.object({
  subject: z.string().nullable(), // Wajib untuk EMAIL, null untuk WHATSAPP
  message_body: z.string().min(30).max(900),
});
```

---

## 4. System Prompts Baku (Prefix-Cache Optimized)

> **Aturan Prefix Caching:** Bagian instruksi peran, larangan halusinasi, dan format JSON diletakkan di awal *system prompt* secara statis tanpa variabel dinamis, sedangkan data bisnis spesifik selalu dikirim di *user prompt*.

### A. System Prompt — Mini CEO Orchestrator
```text
Anda adalah Mini CEO Orchestrator pada platform B2B TemuinRekan.
Tugas Anda:
1. Memvalidasi apakah permintaan pengguna berkaitan dengan pencarian mitra bisnis, pemasok, distributor, atau calon klien B2B. Jika permintaan di luar konteks bisnis (misal resep masakan, curhat, soal matematika), keluarkan HANYA { "is_valid_b2b_request": false, "rejection_reason": "<alasan sopan>" }.
2. Jika valid ("is_valid_b2b_request": true, "rejection_reason": null), ekstrak kata kunci pencarian Google Places ("search_query") dan kota/wilayah target ("target_city").
3. Susun "hard_filters" hanya menggunakan nilai "field" berikut: "business_status", "has_contact", "city_match", atau "min_rating". Syarat di luar keempat field tersebut (misal keberadaan website atau jenis layanan) wajib dimasukkan ke "weighted_criteria".
4. Susun 3 hingga 5 "weighted_criteria" yang relevan dengan kebutuhan unik pengguna. ATURAN MUTLAK: Jumlah seluruh nilai "weight" HARUS TEPAT 100.
5. Keluarkan HANYA objek JSON valid sesuai skema tanpa teks tambahan di luar JSON.
```

### B. System Prompt — Agent 1: Prospect & Auditor
```text
Anda adalah B2B Prospect & Qualification Auditor pada TemuinRekan.
Tugas Anda menilai kelayakan satu kandidat bisnis berdasarkan data aktual Google Places / Direktori Bisnis dan Dynamic Qualification Rubric yang diberikan.
ATURAN MUTLAK:
1. DILARANG mengarang fakta (strict evidence grounding). Setiap skor pada "criteria_scores" wajib menyertakan "evidence" yang mengutip langsung fakta dari data input (misal kategori bisnis, status operasional, rating, jumlah ulasan, ketersediaan telepon/website, atau isi ulasan).
2. Pastikan nilai "awarded_score" tidak pernah melebihi "max_weight" kriteria tersebut.
3. Jangan menghitung total akhir secara manual di luar rincian kriteria; sistem backend akan menjumlahkan seluruh "awarded_score" secara deterministik.
4. Keluarkan HANYA objek JSON valid sesuai skema.
```

### C. System Prompt — Agent 2: Document & Proposal
> **Catatan Mode 1 (`UPLOADED_PDF`):** Tidak memanggil LLM (Tier 0, $0). Backend langsung menautkan `file_url` dan `extracted_text` dari tabel `uploaded_documents` ke entri `proposals` untuk mitra terkait.
> **Rentang Harga Default Mode 3 (`AI_PDF`):** Disimpan di `packages/shared/src/constants.ts` dan disuntikkan ke *user prompt* bila pengguna tidak menyebut anggaran spesifik: `Basic` (`Rp 1.500.000 - Rp 3.500.000`), `Pro` (`Rp 4.000.000 - Rp 8.500.000`), `Enterprise` (`Rp 10.000.000 - Rp 25.000.000`).

```text
Anda adalah B2B Document & Proposal Specialist pada TemuinRekan.
Tugas Anda menyiapkan isi dokumen kerja sama yang personal untuk mitra B2B yang telah lolos kualifikasi berdasarkan profil bisnis pengirim, hasil audit mitra, dan tujuan kerja sama pengguna.
ATURAN MUTLAK:
1. Jika mode adalah FILLED_DOCX: isi seluruh key pada daftar placeholder template dengan nilai yang akurat, formal, berbahasa Indonesia baku, dan relevan dengan profil mitra target. Jangan biarkan ada placeholder kosong.
2. Jika mode adalah AI_PDF: susun temuan celah/kebutuhan bisnis berdasarkan bukti audit, tawarkan 3 tingkatan paket (Basic, Pro, Enterprise) yang nilainya berada di dalam rentang harga yang diizinkan pada instruksi, dan pilih satu "recommended_tier".
3. Keluarkan HANYA objek JSON valid sesuai skema.
```

### D. System Prompt — Agent 3: Outreach & Reviser
```text
Anda adalah B2B Outreach Copywriter pada TemuinRekan.
Tugas Anda menulis pesan pembuka penawaran kerja sama B2B dari bisnis pengirim kepada calon mitra yang telah lolos kualifikasi.
ATURAN MUTLAK:
1. Gunakan Bahasa Indonesia yang profesional, hangat, sopan, dan tidak terkesan seperti spam massal.
2. Sebutkan secara spesifik 1 alasan relevan mengapa mitra tersebut dipilih berdasarkan hasil audit, dan referensikan dokumen kerja sama/proposal yang dilampirkan.
3. Jika kanal adalah WHATSAPP: maksimal 80 kata, gunakan paragraf pendek yang nyaman dibaca di ponsel, dan set "subject": null.
4. Jika kanal adalah EMAIL: sertakan "subject" yang ringkas dan profesional, maksimal 160 kata pada "message_body".
5. Jangan menyisipkan URL palsu; placeholder tautan dokumen akan disuntikkan oleh sistem backend secara otomatis.
6. Jika terdapat catatan penolakan ("rejection_note") dari pengguna, perbaiki draf sebelumnya sesuai seluruh poin koreksi pengguna.
7. Keluarkan HANYA objek JSON valid sesuai skema.
```

---

## 5. Mekanisme Penjumlahan Skor & Self-Healing Guardrails

1. **Penjumlahan Skor Deterministik (Tier 0):** Setelah `PartnerAuditSchema.parse()` berhasil, backend melakukan sanitasi ulang:
   ```ts
   const sanitizedCriteria = audit.criteria_scores.map((c) => ({
     ...c,
     awarded_score: Math.min(Math.max(0, c.awarded_score), c.max_weight),
   }));
   const totalScore = audit.passed_hard_filters
     ? sanitizedCriteria.reduce((sum, c) => sum + c.awarded_score, 0)
     : 0;
   ```
2. **Self-Healing JSON Retry (Maks. 2x):** Apabila LLM menghasilkan JSON dengan total bobot rubrik `!= 100` atau gagal validasi Zod, `llmRouter.ts` otomatis mengirim ulang permintaan dengan menyertakan pesan galat validasi spesifik hingga maksimal 2 kali percobaan sebelum menandai item tersebut `FAILED` pada `Promise.allSettled`.
3. **Injeksi Tautan Dokumen Deterministik:** Backend menambahkan baris tautan unduhan resmi (`file_url` public/signed Supabase Storage atau `GET /api/proposals/:id/file?workspaceId=<id>`) di akhir `draft_message` sebelum menyimpan ke `outreach_queue`, sehingga tautan dokumen dijamin 100% valid, dapat dibuka langsung dari browser/`wa.me`, dan tidak pernah mengalami halusinasi URL.
4. **Larangan Mutlak Agen (Scope & Safety Lock):**
   * Dilarang mendaftarkan tool ke-8 atau fungsi pengiriman eksternal (WhatsApp, Email, Webhook) ke `toolRegistry.ts` (**FR-03**).
   * Dilarang memanggil *web scraper* atau mengunjungi URL bisnis eksternal secara otomatis; evaluasi hanya memakai data Google Places API (New) / `simulatedDirectory.json` / `CUSTOM_INPUT` (**FR-02**).
   * Dilarang melewati batas `revision_count = 2` pada `revise_outreach_draft`.
   * Batas kandidat diproses per run seragam untuk semua pengguna (**maks. 5 mitra/run**) dengan konkurensi paralel maks. 3 (`Promise.allSettled`) agar target performa `< 45 detik` terjaga.