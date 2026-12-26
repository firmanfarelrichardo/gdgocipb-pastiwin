# PRD 2.0 & Pembagian Tugas Tim (Tasks 2.0): TemuinRekan

> **Status Dokumen:** Draft Final untuk Kesepakatan Tim (Dev 1, Dev 2, Dev 3)  
> **Tanggal Penyusunan:** 26 Desember 2026  
> **Target Code Freeze:** 6 Januari 2027 pukul 23.59 WIB (target unggah 5 berkas Preliminary `<= 18.00 WIB`)  
> **Dokumen Acuan Sebelumnya:** [PRD.md](./PRD.md) (v1.1), [TASKS.md](./TASKS.md) (v1.2), [API_CONTRACT.md](./API_CONTRACT.md) (v1.1), [AGENT_SPEC.md](./AGENT_SPEC.md) (v1.1)

---

## 1. Ringkasan Perubahan v1.1 ke v2.0

Pada v1.1, seluruh alur dijalankan sekali jalan (*one-shot*): dari Command Center langsung menghasilkan audit, dokumen, dan draf outreach sekaligus untuk semua kandidat yang melewati ambang skor. Pada **v2.0**, sistem ditingkatkan menjadi **kolaborasi Human-AI 2 Gerbang (*2-Stage Human-in-the-Loop*)** yang jauh lebih realistis untuk proses bisnis B2B di Indonesia, ditambah **Konteks Bisnis AI terpusat**, **Multi-Kanal WhatsApp + Email + Editor Kontak**, serta **AI WhatsApp Reply Co-Pilot dengan Continuous Persona Learning Loop**.

### Ringkasan 6 Perubahan Utama v2.0

| # | Perubahan | Tujuan Bisnis & Nilai Juri |
| :-: | :--- | :--- |
| **1** | **Onboarding Konteks Bisnis untuk AI** | Saat pertama kali daftar/masuk, sistem menanyakan konteks usaha (produk/jasa, keunggulan, wilayah, kriteria mitra ideal, gaya bahasa) agar seluruh agen AI bekerja berbasis data nyata perusahaan pengguna. |
| **2** | **Alur 2 Gerbang Manusia (*Discovery -> Human Shortlist -> Document Studio -> Batch Approval*)** | Prompt di Command Center hanya menjalankan riset & skor AI; hasilnya ditinjau di halaman riwayat/seleksi agar **manusia memutuskan** mitra mana yang lanjut ke halaman Pembuatan Dokumen (PDF Jadi, Template `.docx` diisi AI berbasis data mitra + konteks usaha user, atau Proposal AI PDF), lalu baru masuk ke Batch Approval Gate. |
| **3** | **Sinkronisasi Penuh Konteks AI di Settings** | Seluruh jawaban onboarding tersimpan di `workspaces` dan dapat diubah kapan saja di menu **Workspace & BYOK (`/settings`)** dan langsung berpengaruh ke eksekusi agen berikutnya. |
| **4** | **Dukungan Pengiriman Multi-Kanal (WhatsApp & Email)** | Pengguna dapat memilih pengiriman via **WhatsApp (`wa.me`)**, **Email (`Resend` / `mailto:`)**, atau **Keduanya**, tanpa melanggar aturan anti-spam *cold blast*. |
| **5** | **Deteksi Telepon Kabel & Editor Kontak Mitra** | Mengantisipasi nomor dari Google Places berupa telepon kabel kantor (`0721-xxxx`) yang tidak memiliki WhatsApp atau mitra tanpa email: sistem memberi penanda otomatis dan menyediakan fitur **edit/tambah nomor WA, email, dan nama PIC** oleh pengguna. |
| **6** | **AI WhatsApp Reply Co-Pilot + Persona Learning Loop** | Membantu pengguna membalas chat pelanggan/mitra di WhatsApp secara akurat berdasarkan data konteks perusahaan & riwayat penawaran, dengan pengaturan persona fleksibel serta mekanisme *feedback loop* (editan/pilihan user menjadi memori gaya AI pada balasan berikutnya). |

---

## 2. Alur Proses Bisnis End-to-End (v2.0)

Seluruh perubahan tetap menggunakan **14 halaman resmi** (tidak menambah halaman di luar kontrak lomba) dengan memperjelas peran tiap halaman:

```text
[1. Daftar / 1-Click Judge Login (/login)]
        |
        v
[2. Onboarding Konteks Bisnis & Gaya AI (/onboarding)]  <--->  [Dapat diubah kapan saja di /settings]
    (Wajib untuk akun baru; opsional & sudah terisi seed untuk Judge Login)
        |
        v
[3. Tahap 1: Pencarian & Audit AI (/command-center)]
    Input: Goal Prompt + Ambang Skor Referensi (tanpa pilih dokumen dulu)
    Agen: Mini CEO Orchestrator -> Agent 1 (Prospect & Auditor) memakai Konteks Bisnis User
        |
        v
[4. GERBANG MANUSIA #1: Seleksi Hasil Riset (/runs/:id & /leads)]
    - Lihat daftar hasil AI, skor 0-100, rincian rubrik + bukti kutipan (evidence)
    - Peringatan otomatis bila kontak berupa telepon kabel (0721-xxxx) / tanpa email
    - Manusia edit kontak WA/Email jika perlu
    - Manusia centang/putuskan: SHORTLISTED (Lanjut Dokumen) atau REJECTED_BY_USER (override skor AI)
        |
        v
[5. Tahap 2: Document Studio (/documents -> Tab "Buat Dokumen")]
    Input: Mitra berstatus SHORTLISTED yang dipilih manusia
    Pilihan 3 Mode Dokumen:
      - Mode 1 (UPLOADED_PDF): Unggah PDF jadi (Tier 0, 0 LLM call)
      - Mode 2 (FILLED_DOCX): Template .docx diisi oleh AI (menggabungkan data riset mitra + konteks usaha user)
      - Mode 3 (AI_PDF): Proposal PDF dibuat AI dari nol (berdasarkan celah audit mitra + konteks usaha user)
    Pilihan Kanal: WhatsApp | Email | Keduanya
    Agen: Agent 2 (Document Agent) -> Agent 3 (Outreach Agent) paralel maks. konkurensi 3
        |
        v
[6. GERBANG MANUSIA #2: Batch Human Approval Gate (/approvals)]
    - Tinjau dokumen & draf pesan, edit manual, atau Reject & Regenerate (maks. 2x)
    - Edit nomor WA / email mitra langsung di panel review bila masih telepon kabel / kosong
    - Centang 1 atau banyak -> klik "Approve & Kirim Terpilih" (Optimistic Lock FR-04)
        |
        v
[7. Sandbox Inbox & AI WhatsApp Chat Co-Pilot (/inbox)]
    - Tab 1 (Terkirim & Ditolak): Bukti Sandbox, tombol langsung "Buka WhatsApp (wa.me)" & "Buka Email (mailto:)" / status Resend
    - Tab 2 (AI Chat Co-Pilot): Terima/paste chat balasan pelanggan -> AI jawab berbasis Konteks Perusahaan + Riwayat + Persona ->
      Manusia edit/refine -> Kirim via wa.me & "Ajarkan Gaya ke AI" -> Looping terus semakin sesuai persona user
```

---

## 3. Spesifikasi Detail Tiap Fitur Baru

### Fitur 1 & 3: Onboarding Konteks Bisnis & Sinkronisasi Settings
* **Pertanyaan Konteks di `/onboarding` (6 poin ringkas, rapi dalam 1 halaman terstruktur):**
  1. **Identitas & Kontak Utama:** Nama Bisnis, Bidang Usaha, Nama Pemilik/PIC, Kontak Resmi, Email Uji (`test_email`).
  2. **Peran Bisnis (`business_role`):** `BUYER` (mencari pemasok/vendor), `SELLER` (menawarkan jasa/produk ke klien), atau `BOTH`.
  3. **Ringkasan Usaha & Produk/Jasa (`business_summary`):** Deskripsi 2–4 kalimat tentang usaha pengguna.
  4. **Keunggulan Utama (`value_proposition`):** Alasan kuat mengapa mitra layak bekerja sama (mis. volume pembelian rutin, izin legal lengkap, SLA pengerjaan cepat).
  5. **Wilayah Operasi & Target Geografis (`operating_region`):** Contoh: *"Bandar Lampung dan seluruh Provinsi Lampung"*.
  6. **Kriteria Mitra Ideal & Rentang Anggaran/Order (`ideal_partner_criteria`, `budget_or_order_range`)** serta **Gaya Bahasa Bawaan (`communication_tone`):** `FORMAL` | `PROFESIONAL_HANGAT` | `RINGKAS_LANGSUNG`.
* **Aturan Akses:**
  * User yang mendaftar lewat **Daftar Baru** (`/login`) otomatis diarahkan ke `/onboarding` terlebih dahulu.
  * Juri lewat **Masuk sebagai Juri (1-Click)** langsung masuk `/dashboard` dengan `business_context_json` terisi profil lengkap *Apotek Sehat Lampung* (tetap bisa membuka `/onboarding` atau `/settings` kapan saja).
* **Sinkronisasi di `/settings` (3 Tab Internal):**
  1. **Tab Profil & Konteks AI:** Mengedit seluruh jawaban onboarding + tambah/ubah **Fakta & FAQ Perusahaan (`knowledge_facts`)** untuk referensi AI.
  2. **Tab Persona & Memori Chat AI:** Mengatur aturan gaya bahasa WhatsApp, pantangan negosiasi (*guardrails*), tujuan default balasan, serta melihat/menghapus **Memori Contoh Gaya (`chat_persona_examples`)** yang dipelajari dari hasil looping chat user.
  3. **Tab API Key & BYOK:** Konfigurasi BYOK AES-256-GCM + Test Connection (tetap seperti v1.1).

---

### Fitur 2: Pemisahan Alur 2-Stage HITL (*Discovery -> Shortlist -> Document Studio*)
* **Tahap 1 — Command Center (`/command-center`):**
  * Menghapus pemilih dokumen & kanal dari form Command Center agar user fokus merumuskan target pencarian bisnis.
  * `POST /api/agents/run` hanya membutuhkan `{ goalPrompt, scoreThreshold }` dan menjalankan **Orchestrator + Agent 1 (Prospect & Auditor)** dengan menyuntikkan `business_context_json` milik workspace.
  * Setelah SSE mengirim `COMPLETE`, muncul tombol besar **Tinjau & Pilih Mitra (N Kandidat)** menuju `/runs/:id` (atau `/leads?runId=...`).
* **Gerbang Manusia #1 — Seleksi Mitra (`/runs/:id` & `/leads`):**
  * Menampilkan kartu/tabel hasil pencarian AI: Nama Bisnis, Kategori, Kota, **Skor AI (0–100)**, Rekomendasi AI (`Lolos Skor` / `Di Bawah Ambang`), ringkasan kutipan `evidence`, dan status kontak (WA Ready / Telepon Kabel / Tanpa Nomor).
  * Setiap kandidat punya tombol keputusan manusia:
    * **Pilih ke Tahap Dokumen** → ubah status menjadi `SHORTLISTED`.
    * **Abaikan / Tolak** → ubah status menjadi `REJECTED_BY_USER`.
  * Mendukung **batch select** (*"Pilih Semua yang Lolos Skor AI"*, atau centang manual termasuk override mitra skor rendah).
  * Floating bar bawah/atas: **"Lanjut ke Pembuatan Dokumen (N Mitra Dipilih)"** menuju `/documents?tab=create`.
* **Tahap 2 — Document Studio (`/documents`):**
  * Memuat 2 tab: **Buat Dokumen (`SHORTLISTED`)** dan **Arsip Dokumen Siap**.
  * Pada tab **Buat Dokumen**:
    1. Daftar mitra berstatus `SHORTLISTED` (bisa dicentang semua atau sebagian, misalnya 2 mitra pakai `.docx` dan 1 mitra lain pakai `AI Proposal PDF`).
    2. Pemilih **3 Mode Dokumen** (`<DocumentModePicker />`):
       * **PDF Jadi (`UPLOADED_PDF`):** Lampirkan PDF siap kirim (Tier 0, 0 LLM call).
       * **Template `.docx` Diisi oleh AI (`FILLED_DOCX`):** Unggah template `.docx` ber-placeholder `{{...}}` (atau pakai template bawaan). **Document Agent (AI)** mengisi setiap variabel secara dinamis berdasarkan **data hasil riset perusahaan target** + **`business_context_json` perusahaan user** (bukan teks statis). UI menampilkan penjelasan transparan sumber data AI.
       * **Proposal AI PDF (`AI_PDF`):** AI membuat Proposal PDF lengkap (temuan audit, solusi, 3 paket harga) dari gabungan data mitra + konteks perusahaan user.
    3. Pemilih **Kanal Penawaran**: `WhatsApp`, `Email`, atau `WhatsApp + Email`.
    4. Tombol **Buat Dokumen & Susun Draf Penawaran** (`POST /api/proposals/generate`) → setelah selesai menampilkan ringkasan hasil + tombol **Buka Batch Approval Gate (`/approvals`)**.

---

### Fitur 4 & 5: Multi-Kanal (WhatsApp + Email) & Editor Kontak Mitra
* **Deteksi Tipe Telepon Otomatis (`detectPhoneType`):**
  * `MOBILE_WA`: nomor Indonesia berawalan `08...`, `628...`, atau `+628...` (9–15 digit) → badge **Siap WhatsApp**.
  * `LANDLINE`: nomor berawalan kode area kantor seperti `021`, `022`, `024`, `031`, `061`, `0721`, dll. → badge peringatan **Telepon Kabel Kantor (Bukan WA)** + tombol cepat **Ubah ke Nomor WA**.
  * `MISSING`: tidak ada nomor → badge **Belum Ada Nomor**.
* **Struktur `leads.contact_info_json` (Backward-Compatible):**
  ```json
  {
    "phone": "0721-555123",
    "office_phone": "0721-555123",
    "whatsapp_number": "0812-9988-7766",
    "email": "pengadaan@farmanusantara.co.id",
    "website": "https://farmanusantara.co.id",
    "pic_name": "Ibu Rina (Manajer Pengadaan)"
  }
  ```
  *(Nomor kantor asli dari Google Places tetap dipertahankan pada `office_phone` agar jejak bukti audit tidak hilang.)*
* **Editor Kontak Cepat (`PATCH /api/leads/:id/contact`):**
  * Dapat diakses di `/leads/:id`, modal cepat di `/runs/:id` (Gerbang #1), dan langsung di panel kanan `/approvals` (Gerbang #2) sebelum klik Approve.
* **Mekanisme Pengiriman Multi-Kanal yang Aman & Nyata:**
  * **WhatsApp:** Prioritas memakai `whatsapp_number` (fallback ke `phone` bila mobile). Menghasilkan `whatsappPreviewUrl` (`https://wa.me/628...?text=...`) berisi pesan + tautan dokumen. Bila nomor masih `LANDLINE` atau kosong, UI memberi peringatan jelas dan menawarkan tombol **Isi Nomor WA** sebelum kirim.
  * **Email:** Mendukung 2 jalur sekaligus:
    1. **Tombol `mailto:` (`mailto:<email>?subject=...&body=...`):** Membuka Gmail/email client pengguna dengan alamat, subjek, dan isi + link dokumen terisi otomatis (selalu berfungsi tanpa perlu SMTP/API berbayar).
    2. **Resend API (Opsional):** Jika `RESEND_API_KEY` diisi dan user mencentang kirim via Resend, kirim email ke `workspace.test_email` (uji juri) atau alamat `lead.contact_info_json.email` yang **diinput manual oleh user** (tetap patuh larangan anti-spam *cold blast* ke data mentah Google Places; fallback otomatis ke `SIMULATED_EMAIL_LOGGED` bila key kosong).
  * **Multi-Kanal (`BOTH`):** Saat user memilih *WhatsApp + Email* di Document Studio, sistem membuat 2 entri draf terpisah di `outreach_queue` (1 gaya ringkas WhatsApp <= 80 kata, 1 gaya formal Email <= 160 kata dengan subjek) agar masing-masing dapat ditinjau & disetujui secara rapi.

---

### Fitur 6: AI WhatsApp Reply Co-Pilot & Continuous Persona Learning Loop
* **Mengapa Mekanisme Co-Pilot + Persona Loop adalah yang Terbaik (vs Bot WA Otomatis/Baileys)?**
  1. **100% Aman & Sesuai Aturan Lomba:** Tanpa risiko akun WhatsApp diblokir, tanpa melanggar larangan integrasi Baileys/WA Business API di `PRD.md`, dan tetap **Human-in-the-Loop** (FR-03 Hard Lock).
  2. **Langsung Bisa Diuji Juri dalam 1 Menit:** Juri tidak perlu scan QR WhatsApp pribadi; cukup masuk `/inbox` → tab **AI Chat Co-Pilot**, paste chat pelanggan atau klik **Simulasi Balasan Pelanggan**.
* **Arsitektur Agent 4 (`chatCopilotAgent.ts`) — Grounded & Terus Belajar:**
  Setiap kali menyusun balasan (`POST /api/chat/threads/:leadId/reply-draft`), Agent 4 menerima **4 lapis konteks**:
  1. **Data Perusahaan User (`workspaces.business_context_json` + `knowledge_facts`):** Produk/jasa, harga, termin, izin, keunggulan — **Aturan Mutlak:** AI dilarang mengarang harga/kebijakan di luar data ini; jika pelanggan bertanya hal yang tidak ada di data, AI menyarankan kalimat konfirmasi sopan (*"Baik, saya cek dulu dengan tim terkait..."*) dan menandai `missing_info_warning` untuk user.
  2. **Konteks Mitra & Riwayat Penawaran:** Data `leads`, isi `proposals` yang pernah dikirim, dan pesan `outreach_queue` sebelumnya.
  3. **Pengaturan Persona Chat (`workspaces.chat_persona_config_json`):**
     * `tone`: `FORMAL` | `RAMAH_PROFESIONAL` | `SANTAI_RINGKAS`
     * `response_length`: `SINGKAT` (maks 50 kata) | `SEDANG` (maks 100 kata) | `DETAIL` (maks 160 kata)
     * `default_goal`: `JADWALKAN_MEETING` | `JAWAB_PERTANYAAN` | `TUTUP_DEAL` | `FOLLOW_UP`
     * `custom_instructions`: instruksi bebas user (mis. *"Panggil dengan 'Kak' atau 'Bapak/Ibu', jangan terlalu kaku"*)
     * `forbidden_rules`: pantangan (mis. *"Jangan beri diskon di atas 5% tanpa persetujuan pemilik"*)
  4. **Memori Pembelajaran Persona (`chat_persona_examples`, maks. 8 contoh aktif terbaru):**
     * Menyimpan pasangan `(pesan pelanggan -> draf awal AI -> balasan final hasil edit user + catatan gaya)`.
     * Disuntikkan sebagai *few-shot style examples* pada prompt Agent 4 sehingga **semakin sering user mengoreksi/memilih gaya balasannya, output AI pada iterasi berikutnya semakin konsisten meniru gaya asli user**.
* **Alur Interaksi di UI (`/inbox` → Tab "AI Chat Co-Pilot"):**
  1. **Panel Kiri:** Daftar percakapan per mitra (otomatis terisi dari mitra `CONTACTED` + tombol **+ Chat Pelanggan Baru** untuk pelanggan di luar hasil riset) + indikator pengaturan persona aktif & jumlah contoh gaya tersimpan.
  2. **Panel Tengah (Thread & Input Pesan Pelanggan):**
     * Menampilkan riwayat chat `INBOUND` (pelanggan) dan `OUTBOUND` (balasan kita).
     * Kotak input **"Tempel / Ketik Pesan Masuk dari WhatsApp Pelanggan"** + 3 tombol cepat *Simulasi Chat Pelanggan* (contoh: tanya harga/MOQ, minta jadwal meeting, tanya legalitas/termin) untuk memudahkan demo juri.
     * Klik **Buatkan Balasan AI** → muncul draf balasan AI + badge **Sumber Fakta** (*"Mengacu pada: Profil Usaha, Paket Pro Proposal"*) + peringatan jika ada pertanyaan di luar data perusahaan.
  3. **Panel Kanan / Bar Aksi Looping Persona:**
     * **Quick Refiner 1-Klik:** *Lebih Singkat*, *Lebih Ramah*, *Lebih Tegas*, atau tulis instruksi revisi bebas (looping cepat tanpa batas kaku).
     * **Editor Teks Balasan:** User bebas mengedit kata-kata balasan AI.
     * Checkbox **"Ajarkan perubahan ini ke Persona AI"** (aktif otomatis saat user mengedit draf AI).
     * Tombol aksi final: **Simpan & Buka WhatsApp (`wa.me`)** atau **Simpan & Salin Teks** → menyimpan pesan `OUTBOUND` ke `chat_messages`, dan bila user mengedit/mencentang *Ajarkan ke AI*, otomatis menyimpan contoh baru ke `chat_persona_examples` (plus meringkas 1 kalimat `learned_style_note`).

---

## 4. Perubahan Skema Database (Migrasi SQL v2.0)

Tambahan bersifat *additive* (tidak merusak data v1.1). Semua tabel baru wajib **RLS ON *deny-all*** + `GRANT service_role`:

```sql
-- 1. Tambah Konteks Bisnis AI & Konfigurasi Persona Chat di workspaces
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS business_context_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS chat_persona_config_json JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Perluas status leads untuk Gerbang Manusia #1 (SHORTLISTED & REJECTED_BY_USER)
ALTER TABLE leads DROP CONSTRAINT IF EXISTS leads_status_check;
ALTER TABLE leads ADD CONSTRAINT leads_status_check
  CHECK (status IN (
    'NEW', 'QUALIFIED', 'SHORTLISTED', 'REJECTED_BY_USER',
    'DISQUALIFIED', 'DOC_READY', 'CONTACTED', 'FAILED'
  ));

-- 3. Tabel Chat Messages (Riwayat Thread WhatsApp Co-Pilot per Mitra/Pelanggan)
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
  customer_label TEXT NOT NULL,
  customer_whatsapp TEXT,
  direction TEXT NOT NULL CHECK (direction IN ('INBOUND', 'OUTBOUND')),
  message_text TEXT NOT NULL,
  ai_suggested_text TEXT,
  was_edited_by_user BOOLEAN NOT NULL DEFAULT FALSE,
  grounding_sources_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Tabel Memori Persona Chat AI (Continuous Learning Loop dari Koreksi User)
CREATE TABLE IF NOT EXISTS chat_persona_examples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_message TEXT NOT NULL,
  ai_draft TEXT,
  user_final_reply TEXT NOT NULL,
  learned_style_note TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_ws_lead ON chat_messages (workspace_id, lead_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_chat_persona_ws_active ON chat_persona_examples (workspace_id, is_active, created_at DESC);

ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_persona_examples ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE chat_messages, chat_persona_examples FROM anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE chat_messages, chat_persona_examples TO service_role;
```

---

## 5. Kontrak API Baru & Perubahan Endpoint (v2.0)

| Endpoint | Method | Penanggung Jawab | Ringkasan Kontrak |
| :--- | :---: | :---: | :--- |
| `/api/workspace/settings` | `GET` / `PATCH` | **Dev 3** | Tambah field `business_context_json` dan `chat_persona_config_json` pada respons & payload update. |
| `/api/workspace/summary` | `GET` | **Dev 3** | Tambah metrik `counts.shortlistedLeads` untuk dashboard & navigasi Document Studio. |
| `/api/agents/run` | `POST` | **Dev 2** | Mode default **Phase 1 Discovery & Audit Only** (`{ goalPrompt, scoreThreshold }`); `docMode` & `channel` menjadi opsional untuk backward-compatibility. |
| `/api/leads/:id/selection` | `PATCH` | **Dev 2** | Keputusan Gerbang Manusia #1 pada 1 mitra: `{ decision: 'SHORTLISTED' | 'REJECTED_BY_USER' | 'QUALIFIED' }`. |
| `/api/leads/batch-select` | `POST` | **Dev 2** | Keputusan massal Gerbang Manusia #1: `{ leadIds: string[], decision: 'SHORTLISTED' | 'REJECTED_BY_USER' }`. |
| `/api/leads/:id/contact` | `PATCH` | **Dev 2** | Edit/tambah kontak mitra: `{ whatsapp_number?, email?, pic_name?, office_phone? }` dengan validasi & info `phoneType`. |
| `/api/proposals/generate` | `POST` | **Dev 3** | **Phase 2 Document & Outreach Studio:** `{ leadIds, docMode, uploadedDocId?, useDefaultTemplate?, channels: ('WHATSAPP' | 'EMAIL')[] }` -> menjalankan Agent 2 & Agent 3 secara paralel -> status lead `DOC_READY`, draf masuk `outreach_queue` (`PENDING_APPROVAL`). |
| `/api/outreach/:id/approve` & `/batch-approve` | `POST` | **Dev 3** | Tambah `emailTargetMode: 'TEST_EMAIL' | 'LEAD_EMAIL' | 'SKIP'`, kembalikan `whatsappPreviewUrl`, `mailtoUrl`, `phoneType`, dan `testEmailStatus`. |
| `/api/chat/threads` | `GET` / `POST` | **Dev 1** | Daftar thread chat mitra/pelanggan + buat thread pelanggan baru. |
| `/api/chat/threads/:threadId/messages` | `GET` | **Dev 1** | Ambil riwayat chat `INBOUND`/`OUTBOUND` 1 thread. |
| `/api/chat/threads/:threadId/reply-draft` | `POST` | **Dev 1** | Input `{ incomingMessage, refineInstruction?, toneOverride?, saveIncoming? }` -> Agent 4 menyusun balasan berbasis konteks usaha + riwayat + `chat_persona_examples` -> kembalikan `{ suggestedReply, groundingSources, missingInfoWarning, whatsappPreviewUrl }`. |
| `/api/chat/threads/:threadId/send` | `POST` | **Dev 1** | Input `{ incomingMessage?, aiSuggestedText?, finalReply, teachPersona: boolean, styleNote? }` -> simpan pesan `OUTBOUND`, bila `teachPersona` true simpan ke `chat_persona_examples`, kembalikan `whatsappPreviewUrl`. |
| `/api/chat/persona-examples` | `GET` / `DELETE /:id` | **Dev 1** *(UI Settings oleh Dev 3)* | Melihat daftar contoh gaya yang dipelajari AI dan menghapus contoh yang tidak lagi relevan dari `/settings`. |

---

## 6. Pembagian Tugas Detail per Developer (Dev 1, Dev 2, Dev 3)

Seluruh pekerjaan dibagi merata mengikuti kepemilikan file v1 agar **minim konflik merge** dan bisa berjalan paralel sejak hari pertama.

### Matriks Keseimbangan Beban v2.0

| Dimensi | Dev 1 (Firman Farel Richardo) | Dev 2 | Dev 3 (Fayiz Akbar) |
| :--- | :--- | :--- | :--- |
| **Fokus Utama v2.0** | **AI WhatsApp Chat Co-Pilot, Persona Learning Loop & Dashboard KPI** | **Command Center Phase 1, Gerbang Manusia #1 (Seleksi) & Editor Kontak** | **Konteks Bisnis AI, Onboarding, Settings Persona, Helper Prompt, Document Studio & Multi-Kanal Approval** |
| **Shared Schemas** | `chatCopilotSchemas.ts` (`ChatThread`, `ChatMessage`, `ChatReplyDraft`, `PersonaExample`) | `leadSelectionContactSchemas.ts` + helper `detectPhoneType` | `businessContextSchemas.ts` (`BusinessContext`, `ChatPersonaConfig`) + `docGenerateSchemas.ts` |
| **Backend & AI** | `chatCopilotAgent.ts` (Agent 4), `routes/chat.ts` (6 endpoint), `toolRegistry.ts` (tool ke-8 `draft_chat_reply`), pasang `/api/chat` di `app.ts` | Refactor `pipeline.ts` (Phase 1), `orchestrator.ts` & `auditorAgent.ts` (pakai konteks), `routes/leads.ts` (3 endpoint baru) | `supabase/schema.sql` & `seed.ts` v2, `buildBusinessContextBlock()`, update `workspace.ts`, `routes/proposals.ts` (`/generate`), `routes/outreach.ts` (WA+Email+`mailto:`), update `documentAgent.ts` & `outreachAgent.ts` |
| **Frontend UI** | `ChatCopilotPanel.tsx` & Tab **AI Chat Co-Pilot** di `/inbox`, KPI `shortlistedLeads` di `/dashboard` | `/command-center` (fokus Phase 1), `/runs/:id` & `/leads` (Gerbang #1 batch select), `/leads/:id` + modal Editor Kontak & badge Telepon Kabel | `/onboarding` (wizard konteks AI), `/settings` (3 tab: Profil+Konteks, Persona+Memori Chat, BYOK), `/documents` (Tab Buat Dokumen `SHORTLISTED` + Arsip), `/approvals` (inline edit kontak + multi-kanal WA/Email + aksi pasca-approve) |
| **Estimasi Bobot** | **~13 poin** | **~13 poin** | **~14 poin** |

---

### A. Tugas Detail Dev 1 (Firman Farel Richardo): AI WhatsApp Chat Co-Pilot & Persona Learning Loop (2 Branch)

* [ ] **V2-D1-01 (`feat/v2-d1-ai-chat-copilot-api`) — Agent 4, Tool ke-8 & API Chat + Memori Persona:**
  * Buat `packages/shared/src/schemas/chatCopilotSchemas.ts`: `ChatThreadSchema`, `ChatMessageSchema`, `ChatReplyDraftRequestSchema`, `ChatReplyDraftResponseSchema` (`suggestedReply`, `groundingSources`, `missingInfoWarning`, `whatsappPreviewUrl`), `ChatSendRequestSchema`, dan `ChatPersonaExampleSchema`.
  * Perbarui `apps/api/src/agents/toolRegistry.ts`: daftarkan tool ke-8 yang aman **`draft_chat_reply`** (hanya menyusun draf balasan, tetap **0 tool pengiriman eksternal** per FR-03 Hard Lock; update assertion `TOOL_DEFINITIONS.length === 8` bersama Dev 2).
  * Buat `apps/api/src/agents/chatCopilotAgent.ts` (**Agent 4: Chat & Negotiation Co-Pilot**):
    * Static prefix-cached system prompt khusus balas chat WhatsApp B2B berbasis 4 sumber data nyata: `buildBusinessContextBlock(workspace)` (dari Dev 3), data `leads`/`proposals`/`outreach_queue` terkait, `chat_persona_config_json`, dan maks. 8 contoh aktif terbaru dari `chat_persona_examples` (sebagai *few-shot style memory*).
    * Aturan anti-halusinasi: wajib mengembalikan `grounding_sources` dan `missing_info_warning` apabila pelanggan menanyakan fakta yang tidak tersedia di data perusahaan.
  * Buat `apps/api/src/routes/chat.ts` dan pasang di `apps/api/src/app.ts` (`/api/chat`):
    * `GET /api/chat/threads` & `POST /api/chat/threads` (daftar thread dari mitra `CONTACTED` + buat thread pelanggan baru).
    * `GET /api/chat/threads/:threadId/messages` (riwayat `INBOUND`/`OUTBOUND`).
    * `POST /api/chat/threads/:threadId/reply-draft` (generate & refine balasan via Agent 4).
    * `POST /api/chat/threads/:threadId/send` (simpan pesan `OUTBOUND`; bila `teachPersona: true` simpan pasangan contoh ke `chat_persona_examples` untuk *continuous looping*, kembalikan `whatsappPreviewUrl`).
    * `GET /api/chat/persona-examples` & `DELETE /api/chat/persona-examples/:id` (dipakai juga oleh Dev 3 di `/settings` Tab Persona & Memori Chat).
  * *DoD:* Unit & integration test `chatCopilotAgent.test.ts` & `chat.test.ts` lulus; terbukti contoh gaya dari chat ke-1 otomatis disuntikkan ke prompt Agent 4 pada chat ke-2.

* [ ] **V2-D1-02 (`feat/v2-d1-chat-copilot-ui-dashboard`) — UI AI Chat Co-Pilot di `/inbox` & KPI Dashboard:**
  * Buat komponen terisolasi `apps/web/src/components/domain/ChatCopilotPanel.tsx` dan pasang sebagai tab utama **AI Chat Co-Pilot** di `apps/web/src/pages/InboxPage.tsx` (berdampingan dengan tab *Terkirim* & *Ditolak*):
    * Panel kiri: daftar mitra/pelanggan + tombol **+ Chat Pelanggan Baru** + ringkasan persona aktif & jumlah contoh gaya tersimpan (link cepat ke `/settings`).
    * Panel utama: riwayat chat `INBOUND`/`OUTBOUND`, kotak input **"Tempel / Ketik Pesan Masuk dari WhatsApp Pelanggan"**, 3 tombol **Simulasi Chat Pelanggan** untuk demo juri, tombol **Buatkan Balasan AI**, lencana **Sumber Fakta** + banner peringatan `missing_info_warning`.
    * Panel aksi looping: tombol *Quick Refiner* 1-klik (*Lebih Singkat*, *Lebih Ramah*, *Lebih Tegas*, instruksi bebas), editor teks balasan, checkbox **"Ajarkan gaya ini ke Persona AI"** (otomatis aktif saat user mengedit draf AI), serta tombol **Simpan & Buka WhatsApp (`wa.me`)** dan **Simpan & Salin Teks**.
  * Perbarui `apps/web/src/pages/DashboardPage.tsx`: tambahkan kartu/shortcut KPI `shortlistedLeads` (mitra pilihan manusia yang menunggu pembuatan dokumen di `/documents`).
  * *DoD:* Alur looping chat (pesan pelanggan -> balasan AI -> edit -> Ajarkan ke AI -> pesan pelanggan ke-2 mengikuti gaya baru -> buka `wa.me`) berjalan mulus di desktop & mobile tanpa error konsol.

---

### B. Tugas Detail Dev 2: Command Center Phase 1, Gerbang Manusia #1 & Editor Kontak (2 Branch)

* [ ] **V2-D2-01 (`feat/v2-d2-discovery-phase1-selection-api`) — Pipeline Phase 1 & API Seleksi/Kontak:**
  * Tambah helper bersama `detectPhoneType(phone)` di `packages/shared/src/constants.ts` untuk membedakan `MOBILE_WA`, `LANDLINE` (`021`/`0721`/dll.), dan `MISSING`, serta tambah `SHORTLISTED` & `REJECTED_BY_USER` di `LeadStatusSchema`.
  * Suntikkan `buildBusinessContextBlock(workspace)` (dari Dev 3) ke `apps/api/src/agents/orchestrator.ts` dan `apps/api/src/agents/auditorAgent.ts`.
  * Refactor `apps/api/src/agents/pipeline.ts` (`runAgentPipeline` & `runCustomLeadPipeline`):
    * Secara default berhenti setelah **Agent 1 (Prospect & Auditor)** menyimpan seluruh kandidat ke `leads` (`QUALIFIED` / `DISQUALIFIED`), tanpa langsung memanggil Document/Outreach Agent.
    * Emit event `COMPLETE` dengan `awaitingHumanSelection: true`, `qualifiedCount`, `disqualifiedCount`.
  * Tambah 3 endpoint di `apps/api/src/routes/leads.ts`:
    * `PATCH /api/leads/:id/selection` (`SHORTLISTED` | `REJECTED_BY_USER` | `QUALIFIED`).
    * `POST /api/leads/batch-select` (seleksi banyak sekaligus).
    * `PATCH /api/leads/:id/contact` (edit `whatsapp_number`, `email`, `pic_name`, tetap jaga `office_phone` asli).
  * *DoD:* Unit test `pipeline.test.ts` & `leads.test.ts` lulus; Phase 1 selesai < 20 detik dan tidak membuat proposal sebelum dipilih manusia.

* [ ] **V2-D2-02 (`feat/v2-d2-command-center-shortlist-ui`) — UI Command Center Phase 1, Gerbang #1 & Editor Kontak:**
  * Sederhanakan `apps/web/src/pages/CommandCenterPage.tsx`: fokus pada input Prompt, 3 Demo Preset, slider ambang skor referensi, modal Bisnis Kustom, dan Live Execution Trace. Tambahkan tombol CTA jelas setelah selesai: **"Tinjau & Pilih Mitra Hasil AI"** → `/runs/:id`.
  * Upgrade `apps/web/src/pages/RunDetailPage.tsx` & `apps/web/src/pages/LeadsDirectoryPage.tsx` sebagai **Gerbang Manusia #1**:
    * Tampilkan hasil kandidat per run lengkap dengan skor, bukti kutipan `evidence`, badge tipe nomor (`Siap WhatsApp` / `Telepon Kabel` / `Tanpa Nomor`), checkbox multi-pilih, dan tombol **Pilih ke Dokumen** / **Tolak** (manusia dapat override skor AI).
    * Tambah tombol cepat **Edit Kontak** (modal edit WA/Email/PIC) langsung dari baris mitra dan dari `LeadDetailPage.tsx`.
    * Tambah floating action bar **"Lanjut ke Pembuatan Dokumen (N Mitra)"** menuju `/documents?tab=create`.
  * *DoD:* Alur Prompt -> Trace -> Pilih Mitra manual -> Edit nomor telepon kabel ke WA -> Klik Lanjut ke Dokumen berjalan mulus di desktop & mobile.

---

### C. Tugas Detail Dev 3 (Fayiz Akbar): Konteks Bisnis AI, Onboarding, Settings Persona, Document Studio & Multi-Kanal Approval (3 Branch)

* [ ] **V2-D3-01 (`feat/v2-d3-context-onboarding-settings`) — Migrasi DB v2, Konteks AI, Helper Prompt, Onboarding & Settings 3 Tab:**
  * Perbarui `supabase/schema.sql`, `supabase/seed.ts`, dan `apps/api/src/lib/workspaceSeed.ts`:
    * Jalankan migrasi v2 (tambah `business_context_json` & `chat_persona_config_json` di `workspaces`, status `SHORTLISTED`/`REJECTED_BY_USER` di `leads`, serta 2 tabel baru `chat_messages` & `chat_persona_examples` + RLS *deny-all* + grant `service_role`).
    * Perbarui seed default agar mengisi profil konteks *Apotek Sehat Lampung* secara lengkap, 1 mitra `SHORTLISTED`, 1 `DOC_READY`, 1 `CONTACTED`, plus 1 contoh riwayat chat & 1 contoh memori persona.
  * Buat `packages/shared/src/schemas/businessContextSchemas.ts` (`BusinessContextSchema`, `ChatPersonaConfigSchema`) dan helper bersama `apps/api/src/lib/businessContextPrompt.ts` (`buildBusinessContextBlock(workspace)` untuk dipakai Dev 1, Dev 2, dan Dev 3).
  * Perbarui `apps/api/src/middleware/workspace.ts` & `apps/api/src/routes/workspace.ts`: dukung `business_context_json` & `chat_persona_config_json` di `GET/PATCH /settings`, seed konteks di `judge-login`, dan `counts.shortlistedLeads` di `GET /summary`.
  * Perbarui UI:
    * `apps/web/src/pages/LoginPage.tsx`: arahkan akun hasil **Daftar Baru** ke `/onboarding` (1-Click Judge Login tetap ke `/dashboard`).
    * `apps/web/src/pages/OnboardingPage.tsx`: wizard 6 pertanyaan konteks bisnis AI + gaya bahasa + fakta/FAQ perusahaan (tetap ada tombol **Lewati**).
    * `apps/web/src/pages/SettingsPage.tsx`: 3 tab terstruktur — **(1) Profil & Konteks AI** (edit semua jawaban onboarding + daftar Fakta/FAQ), **(2) Persona & Memori Chat AI** (atur gaya/panjang/tujuan/pantangan WA AI + daftar `chat_persona_examples` dari API `GET/DELETE /api/chat/persona-examples` milik Dev 1), dan **(3) API Key & BYOK**.
  * *DoD:* Unit test `workspace.test.ts` lulus; alur daftar -> isi onboarding -> ubah di `/settings` tersimpan dan `buildBusinessContextBlock()` siap dipakai Dev 1 & Dev 2.

* [ ] **V2-D3-02 (`feat/v2-d3-doc-studio-multichannel-api`) — Document Studio Phase 2 API & Multi-Kanal WA+Email Approval:**
  * Perbarui `apps/api/src/agents/documentAgent.ts` & `apps/api/src/agents/outreachAgent.ts` agar menyuntikkan `buildBusinessContextBlock(workspace)` sehingga Mode 2 (`.docx` AI auto-fill), Mode 3 (`AI_PDF`), dan pesan outreach menggabungkan data riset mitra target + konteks perusahaan user.
  * Tambah endpoint `POST /api/proposals/generate` di `apps/api/src/routes/proposals.ts`: menerima `{ leadIds, docMode, uploadedDocId?, useDefaultTemplate?, channels: ('WHATSAPP' | 'EMAIL')[] }`, menjalankan `runDocumentAgent` + `runOutreachAgent` paralel maks. konkurensi 3, update status lead ke `DOC_READY`, dan mengantrekan draf ke `outreach_queue` (`PENDING_APPROVAL`).
  * Perbarui `apps/api/src/routes/outreach.ts`:
    * Prioritaskan `contact_info_json.whatsapp_number` untuk `wa.me`, kembalikan `phoneType` (`MOBILE_WA` | `LANDLINE` | `MISSING`) dan `mailtoUrl` (`mailto:...`).
    * Dukung `emailTargetMode: 'TEST_EMAIL' | 'LEAD_EMAIL' | 'SKIP'` (Resend ke `workspace.test_email` atau email manual yang diinput user, fallback aman `SIMULATED_EMAIL_LOGGED`, tetap FR-04 Optimistic Locking).
  * *DoD:* Test integrasi `proposals/generate` (3 mode x multi-kanal) & `outreach` (WA + Email + `mailto:` + `409`) lulus 100%.

* [ ] **V2-D3-03 (`feat/v2-d3-doc-studio-approval-ui`) — UI Document Studio (`/documents`) & Upgrade Approval Gate (`/approvals`):**
  * Upgrade `apps/web/src/pages/DocumentsLibraryPage.tsx` (`/documents`) dengan 2 tab:
    1. **Buat Dokumen (`SHORTLISTED`):** daftar mitra pilihan manusia dengan checkbox, `<DocumentModePicker />` (perjelas bahwa Mode 2 `.docx` diisi otomatis oleh AI dari data riset mitra + konteks usaha user), pilihan kanal (`WhatsApp` / `Email` / `Keduanya`), dan tombol **Generate Dokumen & Draf Penawaran** -> arahkan ke `/approvals`.
    2. **Arsip Dokumen:** galeri dokumen siap kirim + pratinjau `/documents/:id`.
  * Upgrade `apps/web/src/pages/ApprovalsPage.tsx` (`/approvals`):
    * Tampilkan badge tipe kontak (`Siap WA` / `Telepon Kabel` / `Tanpa Email`) + **Inline Edit Kontak** (ubah nomor WA & email mitra langsung di panel review sebelum Approve).
    * Tambah pilihan pengiriman email (`Test Email` / `Email Mitra Manual` / `Lewati`) dan tampilkan dialog/kartu hasil sesudah Approve berisi tombol langsung **Buka WhatsApp (`wa.me`)** & **Buka Email (`mailto:`)**.
  * *DoD:* Alur `SHORTLISTED` -> pilih mode dokumen + kanal -> generate -> edit telepon kabel ke WA di `/approvals` -> Approve -> langsung bisa buka WA / Email.

---

## 7. Kontrak Interface Antar-Developer v2.0 (Dikunci Sebelum Mulai)

```ts
// 1. Dev 3 -> Dev 1 & Dev 2 (apps/api/src/lib/businessContextPrompt.ts)
export function buildBusinessContextBlock(workspace: WorkspaceRecord): string;

// 2. Dev 2 -> Dev 1 & Dev 3 (packages/shared/src/constants.ts)
export type PhoneType = 'MOBILE_WA' | 'LANDLINE' | 'MISSING';
export function detectPhoneType(phone: string | null | undefined): PhoneType;

// 3. Dev 2 -> Dev 3 (Status Database leads)
// Mitra yang dipilih manusia pada Gerbang #1 berstatus 'SHORTLISTED'.
// Document Studio (/documents) mengambil daftar calon dokumen via GET /api/leads?status=SHORTLISTED.

// 4. Dev 1 -> Dev 3 (Pengaturan Memori Persona di /settings Tab 2)
// GET /api/chat/persona-examples -> ChatPersonaExample[]
// DELETE /api/chat/persona-examples/:id -> { deleted: true }
```

---

## 8. Jadwal Eksekusi Realistis (26 Des 2026 - 6 Jan 2027)

| Tanggal | Fokus Tim | Output / Exit Criteria |
| :--- | :--- | :--- |
| **26 Des (Hari Ini)** | **Kickoff & Fondasi v2** | Tim sepakat atas `TASKS_2.0.md`; **Dev 3** jalankan migrasi SQL v2 + mulai `V2-D3-01` (prioritas merge `buildBusinessContextBlock` & schema lebih awal); **Dev 1** mulai `V2-D1-01` (Agent 4 & `/api/chat`); **Dev 2** mulai `V2-D2-01` (Phase 1 & seleksi/kontak). |
| **27-28 Des** | **Backend & Onboarding Selesai** | Merge PR `V2-D3-01`, `V2-D2-01`, `V2-D1-01`, dan `V2-D3-02` ke `develop`. Seluruh API v2.0 (Konteks AI, Phase 1 -> Shortlist, Phase 2 Generate, Multi-kanal WA+Email, dan Agent 4 Chat Co-Pilot) aktif. |
| **29-30 Des** | **Integrasi UI Lengkap** | Merge PR `V2-D2-02` (Gerbang #1 & Editor Kontak), `V2-D3-03` (Document Studio & Approval Multi-Kanal), dan `V2-D1-02` (UI AI Chat Co-Pilot di `/inbox` & KPI Dashboard). |
| **31 Des** | **Feature Freeze v2.0 + Deploy** | Seluruh alur v2.0 teruji E2E; **Dev 1** deploy backend (Railway/Cloud Run), **Dev 3** deploy frontend (Vercel). |
| **1-2 Jan** | **QA E2E & Prompt Tuning** | Uji 3 skenario B2B + 2 gerbang manusia + edit telepon kabel ke WA + email `mailto:`/Resend + looping persona AI Chat Co-Pilot + isolasi 3 juri incognito. |
| **3-5 Jan** | **Berkas Lomba Preliminary** | Finalisasi `README.md` (9 bagian), Proposal Teknis (Dev 1 + Dev 2), Poster Karya + QR (Dev 3), Video Demo end-to-end (Dev 2 + Dev 3), dan *smoke test* silang di URL produksi. |
| **6 Jan** | **Submission & Code Freeze** | Unggah 5 berkas di Dashboard Peserta **`<= 18.00 WIB`**, verifikasi incognito, lalu **Code Freeze 23.59 WIB**. |

---

## 9. Daftar Guardrail yang Tetap Wajib Dipatuhi (Anti-Diskualifikasi)

1. **Tetap 14 Route Utama:** Tidak menambah route halaman liar — gunakan `/runs/:id` & `/leads` (Gerbang #1), `/documents` (Document Studio), `/approvals` (Gerbang #2), `/inbox` (Tab Terkirim/Ditolak + Tab AI Chat Co-Pilot), dan `/settings` (Tab Profil+Konteks + Tab Persona Chat + Tab BYOK).
2. **FR-03 Architectural Hard Lock Tetap Utuh:** `toolRegistry.ts` berisi tepat 8 tool non-pengiriman (7 tool v1 + `draft_chat_reply`). AI tidak pernah bisa mengirim WhatsApp atau Email otomatis tanpa klik manusia.
3. **Anti-Spam Email & WhatsApp:** Tidak menggunakan Baileys/WA Unofficial Bot dan tidak mengirim *cold-email blast* ke email hasil scraping; pengiriman Resend hanya ke `test_email` atau email yang diinput manual eksplisit oleh user, ditambah tombol `wa.me` & `mailto:`.
4. **Keamanan Data:** Semua tabel baru (`chat_messages`, `chat_persona_examples`) wajib **RLS ON *deny-all***, tidak ada `.env` di Git, dan `BYOK` tetap terenkripsi AES-256-GCM.
5. **1-Click Judge Login Tidak Boleh Terhambat:** Juri tetap bisa langsung masuk 1 klik dengan data konteks usaha & contoh chat siap pakai tanpa wajib mengisi form onboarding.
