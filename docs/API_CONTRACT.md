# API Contract: TemuinRekan (v1.1)

* **Base URL (Lokal):** `http://localhost:4000/api` (kecuali `GET /health` di root server)
* **Format Data:** `application/json` (kecuali upload dokumen menggunakan `multipart/form-data` dan *live trace* menggunakan `text/event-stream`).
* **Autentikasi & Isolasi Sesi:**
  * Endpoint terautentikasi standar wajib menyertakan header `X-Workspace-Id: <workspace_id>` (atau dikirim melalui cookie sesi).
  * Khusus endpoint lintas domain yang dipicu browser native (`GET /api/agents/runs/:id/stream` via `EventSource` dan `GET /api/proposals/:id/file` via `<iframe>`/tautan langsung), server juga menerima query parameter `?workspaceId=<workspace_id>`.
* **Konvensi Penamaan Field:** Parameter *request/query* dan *envelope* respons memakai `camelCase` (`workspaceId`, `runId`, `goalPrompt`, `docMode`), sedangkan kolom entitas database memakai `snake_case` (`company_name`, `draft_message`, `byok_api_key_masked`).

---

## 0. Healthcheck (Publik)

### `GET /health`
Digunakan untuk verifikasi deployment dan uptime monitoring (tanpa autentikasi).
* **Response `200 OK`:**
```json
{
  "status": "ok",
  "service": "temuinrekan-api",
  "timestamp": "2026-12-20T10:00:00Z"
}
```

---

## 1. Standar Kode Galat (Error Responses)

Seluruh respons galat mengikuti format seragam:
```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Kuota harian System AI telah tercapai. Gunakan Replay Trace atau aktifkan BYOK.",
    "action": "OPEN_REPLAY_OR_BYOK"
  }
}
```

| HTTP Status | `error.code` | Penyebab & Perilaku UI |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Payload tidak lolos validasi Zod atau file upload melebihi 5 MB / format salah. |
| `400` | `MAX_REVISIONS_EXCEEDED` | Percobaan `reject` dengan `regenerate: true` saat `revision_count >= 2`; UI nonaktifkan opsi regenerasi AI. |
| `401` | `UNAUTHORIZED` | Header/query `workspaceId` tidak ada/tidak valid, atau kredensial login salah; UI arahkan ke `/login`. |
| `401` | `BYOK_INVALID_KEY` | API Key BYOK ditolak penyedia eksternal; UI tampilkan tombol **Kembali ke System AI**. |
| `404` | `NOT_FOUND` | Entitas tidak ditemukan pada `workspace_id` aktif. |
| `409` | `ALREADY_PROCESSED` | *Optimistic lock* gagal (draf sudah pernah di-*approve*/*reject* sebelumnya); UI refresh antrean. |
| `429` | `RATE_LIMIT_EXCEEDED` | Batas 10 run/jam/IP atau cap Rp 20.000/hari tercapai; UI tawarkan **Replay Trace** atau BYOK. |

---

## 2. Workspace, Auth & BYOK

### `POST /api/workspace/judge-login`
Inisialisasi `workspace_id` demo terisolasi + *seed* profil bisnis & 3 data contoh awal (akses penuh seragam ke seluruh fitur).
* **Response `200 OK`:**
```json
{
  "workspaceId": "ws_demo_9f8a7b6c",
  "workspace": {
    "business_name": "Apotek Sehat Lampung",
    "byok_enabled": false
  }
}
```

### `POST /api/workspace/auth/register` & `POST /api/workspace/auth/login`
Registrasi atau login akun standar via Supabase Auth dan mengembalikan `workspaceId` milik pengguna (akun demo standar: `juri.demo@temuinrekan.id` / `TechLeague2026!`).
* **Request Body:** `{ "email": "juri.demo@temuinrekan.id", "password": "TechLeague2026!", "business_name": "Apotek Sehat Lampung" }` (`business_name` opsional pada `/register`, diabaikan pada `/login`).
* **Response `200 OK` (login) / `201 Created` (register):**
```json
{
  "workspaceId": "ws_user_4c2a1b9e",
  "workspace": {
    "business_name": "Apotek Sehat Lampung",
    "byok_enabled": false
  }
}
```

### `GET /api/workspace/summary`
Ringkasan KPI untuk halaman `/dashboard` dan badge angka `PENDING_APPROVAL` di Sidebar.
* **Response `200 OK`:**
```json
{
  "counts": {
    "totalLeads": 12,
    "qualifiedLeads": 8,
    "readyProposals": 6,
    "pendingApprovals": 4,
    "contactedLeads": 2
  },
  "aiConfig": {
    "modelSource": "SYSTEM",
    "byokEnabled": false,
    "dailyCostUsedIdr": 430.5,
    "dailyCostCapIdr": 20000
  },
  "recentRuns": []
}
```

### `GET /api/workspace/settings` & `PATCH /api/workspace/settings`
Membaca atau memperbarui profil bisnis, `test_email`, serta konfigurasi BYOK.
* **Request Body (`PATCH`):**
```json
{
  "business_name": "Apotek Sehat Lampung",
  "business_type": "Apotek & Farmasi",
  "owner_name": "Budi Santoso",
  "contact_info": "0812-3456-7890 | halo@apoteksehat.id",
  "test_email": "juri@example.com",
  "byok_enabled": true,
  "byok_provider": "openai",
  "byok_api_key": "sk-proj-xxxxxxxx",
  "byok_reasoning_model": "gpt-4o",
  "byok_fast_model": "gpt-4o-mini"
}
```
* **Response `200 OK`:** Mengembalikan objek `workspace` dengan `byok_api_key_masked: "sk-•••••xxxx"` (tidak pernah mengembalikan kunci asli).

### `POST /api/workspace/settings/test-llm`
Menguji validitas API Key BYOK dan kemampuan output JSON sebelum disimpan.
* **Request Body:** `{ "provider": "openai", "apiKey": "sk-...", "model": "gpt-4o-mini" }`
* **Response `200 OK`:** `{ "valid": true, "latencyMs": 820, "supportsJson": true }`

### `POST /api/workspace/reset`
Menghapus seluruh data transaksi pada `workspace_id` aktif dan mengembalikan data *seed* awal.
* **Response `200 OK`:** `{ "reset": true, "seededLeads": 3 }`

---

## 3. Upload Dokumen (Mode 1 & Mode 2)

### `POST /api/documents/upload`
* **Content-Type:** `multipart/form-data` (`file`: `.pdf` atau `.docx`, maks. 5 MB).
* **Response `201 Created`:**
```json
{
  "uploadedDocId": "doc_88a1b2c3",
  "fileName": "template_kerjasama_apotek.docx",
  "docType": "FILLED_DOCX",
  "detectedPlaceholders": ["nama_mitra", "alamat_mitra", "alasan_kecocokan", "tanggal"],
  "fileUrl": "https://.../uploaded-templates/doc_88a1b2c3.docx"
}
```

---

## 4. Agent Orchestration, SSE Streaming & Replay

### `POST /api/agents/run`
Memicu eksekusi *pipeline* multi-agen secara *asynchronous* (memproses maks. 5 kandidat mitra secara paralel per run, seragam untuk semua pengguna). Untuk mode `UPLOADED_PDF` atau `FILLED_DOCX`, wajib menyertakan `uploadedDocId` **atau** `useDefaultTemplate: true` (menggunakan berkas contoh bawaan).
* **Request Body:**
```json
{
  "goalPrompt": "Cari 5 pabrik obat atau PBF aktif di Lampung, rating minimal 4.0, punya kontak resmi untuk kerjasama suplai apotek",
  "scoreThreshold": 65,
  "docMode": "FILLED_DOCX",
  "uploadedDocId": "doc_88a1b2c3",
  "useDefaultTemplate": false,
  "channel": "WHATSAPP"
}
```
* **Response `202 Accepted`:**
```json
{
  "runId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "RUNNING"
}
```

### `GET /api/agents/runs/:id/stream` (Server-Sent Events)
Mengalirkan progres agen secara *real-time* ke halaman `/command-center` (menerima `?workspaceId=<id>` atau header `X-Workspace-Id`). Tipe *event* resmi: `RUBRIC_CREATED`, `TOOL_CALL`, `LEAD_AUDITED`, `DOC_READY`, `DRAFT_STAGED`, `COMPLETE`, dan `ERROR`. Setiap *event* dikirim dalam format `data: <JSON>\n\n`:

```json
// Event 1: Rubrik Dinamis terbentuk oleh Orchestrator (selaras DynamicRubricSchema)
{
  "type": "RUBRIC_CREATED",
  "timestamp": "2026-12-20T10:00:02Z",
  "agent": "Mini CEO Orchestrator",
  "payload": {
    "hard_filters": [
      { "field": "business_status", "expected": "OPERATIONAL", "reason": "Mitra wajib masih aktif beroperasi." },
      { "field": "min_rating", "expected": "4.0", "reason": "Reputasi minimal rating 4.0." }
    ],
    "weighted_criteria": [
      { "id": "c1", "name": "Kesesuaian Pabrik/PBF", "type": "SEMANTIC_LLM", "description": "Pabrik farmasi atau PBF resmi, bukan apotek eceran", "weight": 35 },
      { "id": "c2", "name": "Reputasi & Rating", "type": "NUMERIC_RULE", "description": "Rating dan jumlah ulasan Google Places", "weight": 25 },
      { "id": "c3", "name": "Kelengkapan Kontak B2B", "type": "NUMERIC_RULE", "description": "Memiliki telepon kantor atau situs resmi", "weight": 25 },
      { "id": "c4", "name": "Wilayah Lampung", "type": "SEMANTIC_LLM", "description": "Berlokasi di wilayah Lampung", "weight": 15 }
    ]
  }
}

// Event 2: Eksekusi Tool Call (selaras 7 tool di AGENT_SPEC.md)
{
  "type": "TOOL_CALL",
  "timestamp": "2026-12-20T10:00:08Z",
  "agent": "Prospect & Auditor Agent",
  "tool": "search_business_directory",
  "status": "done",
  "payload": { "found": 5, "dataSource": "GOOGLE_PLACES" }
}

// Event 3: Selesai
{
  "type": "COMPLETE",
  "timestamp": "2026-12-20T10:00:34Z",
  "payload": {
    "status": "COMPLETED",
    "qualifiedCount": 4,
    "disqualifiedCount": 1,
    "estimatedCostIdr": 215.5
  }
}
```

### `GET /api/agents/runs` & `GET /api/agents/runs/:id/replay`
* `GET /api/agents/runs`: Mengembalikan daftar riwayat eksekusi untuk halaman `/runs`.
* `GET /api/agents/runs/:id/replay`: Mengembalikan `dynamic_rubric_json`, `subtasks_json`, dan `tool_trace_json` lengkap untuk diputar ulang di `/runs/:id` tanpa memanggil LLM.

---

## 5. Central CRM (Leads) & Documents

### `GET /api/leads`
* **Query Params:** `?status=QUALIFIED&minScore=65&maxScore=100&dataSource=GOOGLE_PLACES&search=lampung` (`status` mendukung `NEW`, `QUALIFIED`, `DISQUALIFIED`, `DOC_READY`, `CONTACTED`, `FAILED`).
* **Response `200 OK`:** Array daftar `leads` beserta ringkasan `qualification_score`, `data_source`, `last_run_id`, dan relasi `latestProposal`.

### `GET /api/leads/:id`
Mengembalikan detail lengkap 1 calon mitra: `raw_place_data_json`, `rubric_evaluation_json` (lengkap dengan `evidence` per kriteria), `proposals`, dan `outreach_queue`.

### `POST /api/leads/custom`
Memasukkan 1 profil bisnis fiktif kustom dari form UI lalu langsung menjalankannya melalui Agent 1-3 untuk membuktikan evaluasi non-*hardcode*.
* **Request Body:**
```json
{
  "company_name": "PT Farma Nusantara Lampung",
  "category": "Pabrik Farmasi & PBF",
  "city": "Bandar Lampung",
  "rating": 4.7,
  "reviews_count": 48,
  "phone": "0721-555123",
  "website": "https://farmanusantara.co.id",
  "goalPrompt": "Cari pabrik obat aktif di Lampung untuk suplai apotek",
  "docMode": "AI_PDF",
  "scoreThreshold": 65,
  "channel": "WHATSAPP",
  "uploadedDocId": null
}
```
* **Response `202 Accepted`:** `{ "runId": "...", "leadId": "..." }`

### `GET /api/proposals`, `GET /api/proposals/:id` & `GET /api/proposals/:id/file`
* `GET /api/proposals`: Daftar seluruh dokumen kerja sama untuk halaman `/documents` (mendukung filter `?docMode=AI_PDF`).
* `GET /api/proposals/:id`: Detail metadata 1 dokumen lengkap dengan `template_variables_json` (Mode 2), `structured_content_json` (Mode 3), `file_url`, dan info mitra terkait untuk `/documents/:id`.
* `GET /api/proposals/:id/file`: Menerima `?workspaceId=<id>` (atau header `X-Workspace-Id`) lalu mengalihkan (*redirect*) ke signed/public URL Supabase Storage (atau mengalirkan berkas `.pdf`/`.docx`) agar `<iframe>` preview & tautan langsung dari `wa.me` selalu dapat dibuka.

---

## 6. Batch Human Approval Gate & Sandbox Inbox

### `GET /api/outreach`
* **Query Params:** `?status=PENDING_APPROVAL` (untuk `/approvals`) atau `?status=SENT,REJECTED` (untuk `/inbox`).

### `PATCH /api/outreach/:id`
Menyimpan edit manual isi pesan oleh pengguna sebelum disetujui (hanya diizinkan saat `approval_status = 'PENDING_APPROVAL'`).
* **Request Body:** `{ "draft_message": "Halo Tim PT Farma Nusantara...", "subject": "Penawaran Kerja Sama Suplai Apotek" }` (`subject` opsional, khusus kanal `EMAIL`).
* **Response `200 OK`:** Objek `outreach_queue` terbarui.

### `POST /api/outreach/:id/approve` (Single) & `POST /api/outreach/batch-approve` (Batch)
Menyetujui 1 atau beberapa draf terpilih sekaligus (**FR-03 Hard Lock & FR-04 Optimistic Lock**).
* **Request Body (`batch-approve`):**
```json
{
  "outreachIds": ["uuid-1", "uuid-2", "uuid-3"],
  "sendToTestEmail": true
}
```
* **Response `200 OK`:**
```json
{
  "processedCount": 3,
  "skippedCount": 0,
  "results": [
    {
      "id": "uuid-1",
      "approval_status": "SENT",
      "whatsappPreviewUrl": "https://wa.me/62721555123?text=...",
      "sandboxStatus": "DELIVERED_TO_SANDBOX",
      "testEmailStatus": "SENT_VIA_RESEND"
    }
  ]
}
```
*(Catatan: `whatsappPreviewUrl` bernilai `null` jika mitra tidak memiliki nomor telepon valid; `testEmailStatus` bernilai `"SENT_VIA_RESEND"` | `"SIMULATED_EMAIL_LOGGED"` | `"SKIPPED"`.)*

### `POST /api/outreach/:id/reject`
Menolak draf dengan catatan wajib; jika `regenerate: true`, *Outreach Agent* menulis ulang draf (maks. 2x revisi; percobaan ke-3 dibalas `400 MAX_REVISIONS_EXCEEDED`).
* **Request Body:**
```json
{
  "rejectionNote": "Bahasa terlalu kaku, tolong tekankan bahwa kami butuh suplai rutin bulanan.",
  "regenerate": true
}
```
* **Response `200 OK` (saat `regenerate: true`):** `{ "status": "REGENERATED", "approval_status": "PENDING_APPROVAL", "revision_count": 1, "subject": null, "draft_message": "..." }`
* **Response `200 OK` (saat `regenerate: false`):** `{ "status": "REJECTED", "approval_status": "REJECTED", "revision_count": 0 }`