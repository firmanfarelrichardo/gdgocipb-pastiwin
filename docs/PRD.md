# Product Requirements Document (PRD): TemuinRekan (v1.0)

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk** | **TemuinRekan** — Sistem Operasi Multi-Agen B2B untuk Pencarian, Kualifikasi, dan Penawaran Mitra Bisnis |
| **Versi & Status** | **v1.1 (Competition-Ready & Scope-Locked — Tech League 2026)** — Siap Eksekusi Sprint |
| **Ringkasan Produk** | Aplikasi web berbasis *multi-agent AI* (1 Orchestrator + 3 Core Agent) di atas satu Central CRM yang membantu pelaku bisnis mencari calon mitra B2B secara terarah melalui Google Places API (New), menilai kelayakan mitra berdasarkan **Rubrik Kualifikasi Dinamis** sesuai perintah pengguna, menyiapkan dokumen kerja sama (unggah PDF jadi, pengisian otomatis template `.docx`, atau pembuatan Proposal PDF via AI), dan mengirim penawaran massal secara aman melalui **Batch Human Approval Gate**. |
| **Target Pengguna** | **Pelaku Bisnis B2B di Indonesia** (pemilik usaha seperti Apotek mencari Pabrik Obat/PBF, pemilik F&B mencari *supplier* bahan baku/kemasan, distributor mencari mitra ritel, hingga *Solo Developer* / Agensi Mikro mencari klien UMKM). |
| **Tech Stack Final** | **Frontend:** React 18 (Vite, TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons, `motion`) · **Backend:** Express (Node.js, TypeScript, SSE) · **Database, Auth & Storage:** Supabase (PostgreSQL 7 tabel + RLS, Auth, Storage) · **Data Bisnis:** Google Places API (New) + Fallback *Simulated Directory* · **Dokumen & Validasi:** Zod, `docxtemplater` + `pizzip`, `@react-pdf/renderer`, `pdf-parse` · **Email Opsional (`test_email`):** Resend (fallback otomatis ke Sandbox log jika key kosong) · **AI Engine Default:** DeepSeek API (`deepseek-chat`, `deepseek-reasoner`) + Fallback Gemini API (`gemini-2.5-flash`) · **BYOK Support:** OpenAI, Google Gemini, Anthropic, DeepSeek, OpenRouter. |
| **Fokus Pengembangan** | **Menang Lomba Tech League 2026 (Cabang Software Development — GDGoC IPB University):** Seluruh fitur dirancang untuk memaksimalkan nilai pada rubrik penjurian, *smoke test* mandiri, dan *live demo* Final tanpa hambatan otorisasi. |
| **Tenggat Kunci** | **Preliminary & *Code Freeze*:** 6 Januari 2027 pukul 23.59 WIB · **Tahap Final:** 17 Januari 2027 · **Masa Aktif Aplikasi:** Minimal hingga 19 Januari 2027 pukul 23.59 WIB (target tim: 30 Januari 2027). |

---

## 1. Ketentuan Lomba Tech League 2026 (Acuan Wajib Sistem)

Seluruh keputusan arsitektur dan fitur pada **TemuinRekan** dikunci untuk memenuhi syarat mutlak **Tech League 2026 — Cabang Software Development** (Google Developer Group on Campus IPB University):

1. **Bentuk Produk & Kualitas Teknis:**
   * Wajib berupa aplikasi web (*browser-based*) interaktif utuh yang memiliki antarmuka pengguna dan logika *backend* (bukan sekadar model AI mentah, *command-line prompt*, atau gambar rancangan statis).
   * Pada Tahap Final wajib berjalan sebagai *working software* tanpa *error* fatal.
   * Tidak menggunakan platform *no-code* (seperti Bubble/FlutterFlow) untuk membangun arsitektur inti.
2. **Kriteria Wajib Agen AI (*Agentic AI*):**
   * **Beyond Text Generation:** Agen AI menghasilkan aksi nyata (kueri API Google Places, baca/tulis database CRM, pengisian template `.docx` / render Proposal PDF, dan pemicu pengiriman *Sandbox Webhook*).
   * **Tool Calling & Action Execution:** Alur kerja otonom berbasis pemanggilan fungsi terstruktur (*tool calling*).
   * **Reasoning & Task Decomposition:** Agen memecah 1 perintah bisnis tingkat tinggi menjadi sub-tugas terstruktur sekaligus menyusun rubrik kualifikasi dinamis.
   * **Human-in-the-Loop (HITL):** Batas kendali manusia yang tegas—tidak ada pesan eksternal yang terkirim sebelum disetujui eksplisit oleh pengguna.
3. **Ketentuan Repositori Kode & Aplikasi Berjalan (*Smoke Test*):**
   * Repositori kode (GitHub/GitLab) wajib berstatus **publik (*public repository*)** agar dapat ditinjau dewan juri tanpa kendala otorisasi.
   * Berkas `README.md` wajib memuat **9 bagian lengkap**: (1) *project header*, (2) *key features*, (3) *tech stack*, (4) *system prerequisites*, (5) *environment variables*, (6) *getting started*, (7) *usage example*, (8) *demo credentials*, serta (9) *license & acknowledgments*.
   * Aplikasi wajib sudah di-*deploy* secara *live* dan dapat diuji mandiri oleh juri (*smoke test*) dengan isolasi sesi agar antar-juri tidak saling menimpa data.
4. **Jadwal & Berkas Pengumpulan Preliminary:**
   * Periode pengerjaan: **7 Desember 2026 s.d. 6 Januari 2027 pukul 23.59 WIB** (sistem Dashboard Peserta mengunci unggahan secara otomatis pada batas waktu tersebut).
   * Kelengkapan wajib di Dashboard Peserta: Tautan Aplikasi Berjalan, Repositori Publik, Proposal Teknis, Poster Karya, dan Video Demonstrasi *end-to-end*.
   * Seluruh kode dikunci (*code freeze*) setelah 6 Januari 2027 pukul 23.59 WIB; versi yang sama digunakan untuk *smoke test*, Babak Final (17 Januari 2027), dan periode *voting* hingga 19 Januari 2027.

---

## 2. Problem Statement & Tujuan Produk

### Problem Statement
Pelaku bisnis di Indonesia—baik pemilik Apotek yang mencari Pabrik Obat/PBF di daerahnya, pemilik Kafe yang mencari pemasok bahan baku lokal, maupun *Solo Developer* yang mencari klien UMKM—menghabiskan banyak waktu mencari kandidat mitra satu per satu di Google Maps, memverifikasi apakah bisnis tersebut masih aktif dan sesuai kriteria, menyesuaikan isi dokumen penawaran/kerja sama untuk tiap perusahaan, lalu mengirim pesan penawaran satu per satu. Di sisi lain, alat *outreach* AI otomatis penuh berisiko mengirim pesan generik ke target yang salah (misalnya toko eceran alih-alih pabrik) dan merusak reputasi bisnis pengirim.

### Tujuan Produk
1. **Otomatisasi Pencarian & Kualifikasi Mitra B2B Lintas Industri:** Mengubah satu perintah bahasa alami menjadi pencarian nyata via Google Places API (New) dan penyaringan berbasis **Rubrik Kualifikasi Dinamis** yang menyesuaikan syarat unik tiap pengguna.
2. **Personalisasi Dokumen Kerja Sama Multi-Mode:** Mendukung unggah dokumen PDF jadi, pengisian otomatis data mitra ke dalam template `.docx` milik pengguna, maupun pembuatan Proposal PDF otomatis dari nol oleh AI.
3. **Pengiriman Massal yang Tetap Aman (*Batch Human-in-the-Loop*):** Memungkinkan pengguna meninjau, mengedit, menolak untuk direvisi, atau menyetujui dan mengirim penawaran ke beberapa calon mitra terpilih sekaligus dengan satu klik setelah verifikasi manusia.
4. **Pengalaman Web App Lengkap yang Ramah Juri:** Menyajikan antarmuka 14 halaman dengan akses fitur setara penuh bagi seluruh pengguna (termasuk **BYOK / *Bring Your Own Key***) tanpa paywall, tier paket, atau hambatan otorisasi melalui *1-Click Judge Login*.

---

## 3. Target Pengguna & User Stories

### Persona Utama (B2B Multi-Skenario)
* **Persona A — Pemilik Bisnis Pencari Pemasok/Mitra (Contoh: Pemilik Apotek di Lampung):** Ingin mencari pabrik obat atau Pedagang Besar Farmasi (PBF) resmi yang masih aktif di wilayah Lampung, sudah memiliki draf surat permohonan kerja sama/template `.docx`, dan ingin mengirim penawaran ke beberapa pabrik terverifikasi sekaligus.
* **Persona B — Penyedia Jasa B2B (*Solo Developer* / Agensi Mikro):** Ingin mencari UMKM (Klinik, F&B, Bengkel, Ritel) yang belum optimal secara digital, mengaudit celahnya, lalu membuatkan Proposal PDF penawaran jasa dari nol oleh AI.

### User Stories (Prioritas Lomba)
* **US-01 (Akses Juri 1-Click & Isolasi Sesi):** Sebagai juri penilai, saya ingin masuk lewat tombol *1-Click Judge Login* agar langsung mendapat `workspace_id` terisolasi berisi data contoh dan akses penuh ke seluruh fitur tanpa registrasi atau batasan paket.
* **US-02 (Pencarian & Rubrik Kualifikasi Dinamis):** Sebagai pengguna B2B, saya ingin mengetikkan target bisnis, wilayah, dan syarat kelayakan di *prompt* (misal: *"Cari pabrik obat/PBF aktif di Lampung, rating >= 4.0, punya kontak kantor"*), agar *Orchestrator* otomatis menyusun rubrik berbobot (100 poin) tanpa saya harus mengatur rumus manual.
* **US-03 (Evaluasi Berbasis Bukti):** Sebagai pengguna, saya ingin setiap calon mitra dinilai berdasarkan data Google Places API (status operasional, kategori, rating, ulasan, kontak) disertai alasan bukti (*evidence*), sehingga saya tahu persis mengapa suatu bisnis lolos atau digugurkan.
* **US-04 (Dokumen Kerja Sama 3 Mode):** Sebagai pengguna, saya ingin memilih salah satu dari 3 mode dokumen: (1) unggah PDF jadi sebagai lampiran, (2) unggah template `.docx` agar AI otomatis mengisi data spesifik tiap mitra, atau (3) minta AI membuatkan Proposal PDF dari nol.
* **US-05 (Batch Approval & Revisi):** Sebagai pemilik bisnis, saya ingin meninjau seluruh draf pesan & dokumen di *Human Approval Gate*, mengedit atau menekan *Reject & Regenerate* jika kurang tepat, lalu mencentang beberapa mitra sekaligus untuk menekan **Approve & Kirim Terpilih**.
* **US-06 (Transparansi Trace & BYOK):** Sebagai juri atau *power user*, saya ingin memantau *Live Execution Trace* (SSE), menguji *Replay Trace*, serta dapat memasukkan API Key & model AI pribadi (BYOK) di halaman pengaturan.

---

## 4. Mekanisme Inti: Rubrik Kualifikasi Dinamis & 3 Mode Dokumen

### A. Dynamic Qualification Rubric (Penilaian Kelayakan Adaptif)
Karena syarat kelayakan antar-industri B2B sangat beragam (contoh: Apotek membutuhkan pabrik yang *sudah mapan dan aktif*, sedangkan *Developer* mencari UMKM yang *belum punya website*), sistem menggunakan pola **Dynamic Qualification Rubric**:

1. **Penyusunan Rubrik Otomatis oleh Orchestrator:** Berdasarkan *goal prompt* pengguna, *Orchestrator Agent* menghasilkan JSON rubrik terstruktur yang terdiri atas:
   * **`hard_filters` (Syarat Mutlak):** Kriteria gugur langsung jika tidak terpenuhi (contoh: `business_status === 'OPERATIONAL'`, wajib berada di wilayah target).
   * **`weighted_criteria` (Kriteria Berbobot, Total = 100 Poin):** 3–5 indikator yang bobotnya dijamin berjumlah 100 oleh validasi backend (contoh skenario Apotek → Pabrik Obat: *Kesesuaian Bidang Pabrik/PBF = 35*, *Status Aktif & Reputasi Ulasan = 25*, *Kelengkapan Kontak Resmi B2B = 25*, *Kedekatan Wilayah Lampung = 15*).
2. **Evaluasi Hibrida (Tier 0 Deterministik + Auditor Agent):**
   * **Tier 0 (Backend, $0):** Mengecek syarat objektif/numerik dari respons Google Places API (status operasional, nilai rating, jumlah ulasan, ketersediaan telepon/situs web).
   * **Auditor Agent (LLM):** Mengevaluasi kriteria semantik (misalnya membedakan *"Pabrik Farmasi / Distributor PBF"* vs *"Apotek Eceran"* dari nama, kategori, dan cuplikan ulasan) dan **wajib menyertakan bukti kutipan (`evidence`)** pada tiap kriteria.
3. **Penjumlahan Skor & Ambang Kelulusan:** Kode backend menjumlahkan seluruh skor kriteria (0–100) secara deterministik agar tidak pernah salah hitung. Ambang kelulusan bawaan adalah **`>= 65`** (*Qualified*), dan pengguna dapat menggeser nilai ambang tersebut (*slider* 50–90) di *Command Center* sesuai tingkat keketatan seleksi yang diinginkan.

### B. Tiga Mode Dokumen Kerja Sama
Pada halaman *Command Center*, pengguna memilih salah satu mode dokumen sebelum menjalankan agen:

| Mode Dokumen | Format Input | Cara Kerja Agen & Backend | Contoh Kasus Penggunaan |
| :--- | :--- | :--- | :--- |
| **Mode 1: Unggah Dokumen Jadi** | `.pdf` (maks. 5 MB) | Backend menyimpan PDF ke Supabase Storage dan mengekstrak teks ringkasannya (`pdf-parse`) agar *Outreach Agent* menulis pesan pengantar yang sesuai isi dokumen, lalu melampirkan tautan PDF tersebut ke semua mitra lolos seleksi. | Pemilik Apotek sudah memiliki berkas Profil Apotek & Surat Permohonan Kerja Sama PDF siap kirim. |
| **Mode 2: Unggah Template `.docx` (AI Auto-Fill)** | `.docx` dengan variabel *placeholder* (misal `{{nama_mitra}}`, `{{alamat_mitra}}`, `{{alasan_kecocokan}}`, `{{tanggal}}`) | Backend mendeteksi seluruh *placeholder* di file `.docx`; **Document Agent** mengisi nilai tiap variabel secara personal sesuai profil masing-masing calon mitra + instruksi *prompt*; backend merender dokumen hasil via `docxtemplater` + `pizzip` tanpa merusak kop surat/format asli. | Pemilik Apotek atau tim *sales* B2B memiliki draf surat/MoU resmi di Word yang ingin diisi otomatis ke 5 pabrik sekaligus. |
| **Mode 3: Generate Proposal PDF via AI** | Tanpa file (otomatis dari *prompt* & profil bisnis) | **Document Agent** memetakan temuan audit dan rekomendasi penawaran/paket harga tervalidasi Zod, lalu backend merender dokumen Proposal PDF bermerek bisnis pengirim melalui `@react-pdf/renderer`. | *Solo Developer* / Agensi Mikro menawarkan jasa digitalisasi ke UMKM. |

---

## 5. Arsitektur Antarmuka (14 Halaman) & Akses Penuh Tanpa Tier Paket

Seluruh pengguna dan juri mendapatkan **akses penuh yang sama** ke seluruh fitur tanpa pembagian paket, paywall, maupun simulasi billing. Aplikasi terdiri atas **14 halaman terdedikasi**:

| Halaman & Route | Modul | Tabel / API Utama | Fungsi & Elemen UI Utama |
| :--- | :--- | :--- | :--- |
| **1. Landing Page** (`/`) | Publik & Akses | — | Menampilkan proposisi nilai **TemuinRekan**, contoh kasus B2B (Apotek -> Pabrik Obat & *Developer* -> UMKM), alur 1 Orchestrator + 3 Core Agent, preview *Batch Approval Gate* & 3 Mode Dokumen, serta tombol **Masuk sebagai Juri (1-Click)**. |
| **2. Login & Register** (`/login`) | Publik & Akses | `POST /api/workspace/auth/login`, `POST /api/workspace/judge-login` | Form registrasi/login email & kata sandi (Supabase Auth), informasi akun demo, serta tombol **1-Click Judge / Demo Login** untuk inisialisasi `workspace_id` terisolasi. |
| **3. Business Onboarding** (`/onboarding`) | Publik & Akses | `workspaces`, `PATCH /api/workspace/settings` | Wizard 1 langkah (opsional bagi juri) untuk mengisi nama bisnis/perusahaan pengirim (misal *"Apotek Sehat Lampung"*), bidang usaha, pemilik, dan kontak resmi. |
| **4. Executive Dashboard** (`/dashboard`) | Operasional Inti | `leads`, `proposals`, `outreach_queue`, `agent_runs` | Ringkasan KPI B2B: total calon mitra ditemukan, jumlah mitra lolos kualifikasi, dokumen kerja sama siap kirim, antrean `PENDING_APPROVAL`, mitra `CONTACTED`, serta indikator sumber AI (`System AI` / `BYOK`) & kuota harian. |
| **5. Command Center** (`/command-center`) | Operasional Inti | `POST /api/agents/run`, `GET /api/agents/runs/:id/stream` | Input *goal prompt* bebas, **1-Click Demo Preset** (Preset 1: Apotek cari Pabrik Obat Lampung; Preset 2: Kafe cari Supplier Kopi; Preset 3: *Developer* cari Klinik/UMKM), pemilih **3 Mode Dokumen** (Upload PDF / Upload Template `.docx` / AI Proposal), *slider* ambang skor (default 65), form **Custom Business Input**, serta panel **Live Execution Trace** (SSE) yang menampilkan Rubrik Dinamis secara langsung. |
| **6. Agent Run History** (`/runs`) | Operasional Inti | `agent_runs` | Daftar riwayat seluruh eksekusi agen lengkap dengan status (`COMPLETED`, `PARTIAL_SUCCESS`), sumber data (`GOOGLE_PLACES` / `SIMULATED_FALLBACK`), sumber model (`SYSTEM` / `BYOK`), durasi, dan estimasi biaya Rupiah. |
| **7. Run Trace & Replay Detail** (`/runs/:id`) | Operasional Inti | `agent_runs`, `GET /api/agents/runs/:id/replay` | Inspeksi mendalam satu sesi eksekusi: JSON **Dynamic Qualification Rubric** yang dibuat Orchestrator, rincian *task decomposition*, argumen & hasil setiap *tool call*, serta tombol **Replay Trace** (memutar ulang tanpa memanggil LLM). |
| **8. Central CRM Directory** (`/leads`) | CRM & Mitra | `leads`, `GET /api/leads` | Daftar seluruh calon mitra B2B hasil pencarian, filter 6 status (`NEW`, `QUALIFIED`, `DISQUALIFIED`, `DOC_READY`, `CONTACTED`, `FAILED`), filter rentang skor, sumber data, pencarian nama bisnis/wilayah, serta tombol **Ekspor CSV/JSON** terbuka untuk semua pengguna. |
| **9. Partner Detail & Audit Report** (`/leads/:id`) | CRM & Mitra | `leads`, `proposals`, `outreach_queue` | Halaman detail per calon mitra: data Google Places (status operasional, alamat, rating, ulasan, kontak), rincian penilaian per butir Rubrik Dinamis lengkap dengan **bukti kutipan (`evidence`)**, serta dokumen & draf pesan terkait. |
| **10. Documents & Proposals Library** (`/documents`) | Dokumen B2B | `proposals` | Galeri seluruh dokumen kerja sama (PDF lampiran, hasil pengisian template `.docx` per mitra, maupun Proposal PDF buatan AI) lengkap dengan tombol unduh. |
| **11. Document Previewer** (`/documents/:id`) | Dokumen B2B | `proposals`, `GET /api/proposals/:id/file` | Pratinjau dokumen kerja sama/proposal, rincian variabel template `.docx` yang diisi AI (jika Mode 2) atau pemetaan solusi (jika Mode 3), serta tombol unduh berkas. |
| **12. Batch Human Approval Gate** (`/approvals`) | Persetujuan & Kirim | `outreach_queue`, `PATCH /api/outreach/:id`, `POST /api/outreach/batch-approve`, `/approve`, `/reject` | Antrean draf berstatus `PENDING_APPROVAL` dengan *checkbox* pilih banyak + tombol **Approve & Kirim Terpilih** untuk pengiriman serentak ke beberapa mitra, disertai tampilan *split-screen* untuk meninjau dokumen, mengedit pesan manual, atau menekan **Reject & Regenerate** (maks. 2x revisi). |
| **13. Sandbox Inbox & Delivery Logs** (`/inbox`) | Persetujuan & Kirim | `outreach_queue`, `GET /api/outreach` | Log bukti pengiriman nyata berstatus `SENT` maupun riwayat `REJECTED`, inspeksi payload pengiriman (`sandbox_payload_json`), status pengiriman ke `test_email` pengguna, serta tombol pratinjau **Click-to-WhatsApp (`wa.me`)**. |
| **14. Workspace & BYOK Settings** (`/settings`) | Konfigurasi | `workspaces`, `GET / PATCH /api/workspace/settings`, `POST /api/workspace/settings/test-llm` | Terdiri dari 2 tab internal: **(1) Profil Bisnis** (identitas pengirim & `test_email`) serta **(2) API Key & Custom Model / BYOK** (pilih provider, input API Key terenkripsi AES-256-GCM, pilih model *Reasoning* & *Fast*, tombol **Test Connection**, dan tombol **Kembali ke System AI**). |

### Struktur Navigasi & Top Bar Global
* **Sidebar Navigasi Utama (4 Grup):** (1) *Workspace:* Dashboard, Command Center, Agent Run History; (2) *CRM & Dokumen:* Central CRM (Mitra), Documents Library; (3) *Outreach & Kontrol:* Batch Approval Gate (dengan *badge* jumlah `PENDING_APPROVAL`), Sandbox Inbox; (4) *Konfigurasi:* Workspace & BYOK Settings.
* **Top Bar Global Persisten:** Menampilkan indikator `workspace_id` aktif, sumber AI (*System AI* / *BYOK*), dan tombol **Reset Data Demo** 1 klik.

---

## 6. Sumber Data Google Places API (New) & Engineering Guardrails

### Strategi Sumber Data Hibrida (Bebas CAPTCHA & Anti-Gagal Demo)
* **Sumber Utama (*Primary*): Google Places API (New) — Resmi.** Menggunakan kredit gratis 90 hari Google Cloud (`Text Search (New)` & `Place Details`) dengan *field mask* terarah (`displayName`, `formattedAddress`, `businessStatus`, `rating`, `userRatingCount`, `nationalPhoneNumber`, `websiteUri`, `types`, `reviews`). Karena jalur resmi, **0% risiko blokir CAPTCHA**.
* **Caching di Supabase (`places_cache`):** Hasil pencarian kueri yang sama disimpan sementara (TTL 24 jam) agar hemat kuota saat diuji ulang oleh beberapa juri.
* **Fallback Otomatis (*Simulated Business Directory*):** Dataset internal 40 bisnis sintetis realistis (mencakup Pabrik Obat/PBF di Lampung, Supplier F&B, Distributor Kemasan, serta Klinik & UMKM) yang aktif otomatis apabila kredit/kuota Google Places terganggu saat *smoke test*.
* **Kepatuhan Anti-Spam:** Meskipun pencarian memakai data tempat usaha asli dari Google Places API, **pengiriman pesan penawaran selalu dikunci ke Sandbox Inbox** (atau `test_email` milik pengguna/juri sendiri), tidak pernah mengirim *cold blast* otomatis ke bisnis sungguhan.

### Engineering Guardrails Kritis
* **FR-01 (BYOK Override + 4-Tier Hybrid Model Routing):**
  * *BYOK Override:* Jika `byok_enabled = true`, router menggunakan API Key terdekripsi dan model pilihan pengguna (`byok_reasoning_model` & `byok_fast_model`) melalui *Multi-Provider Adapter*.
  * *Tier 0 (Deterministik, $0):* Cek *hard filter* & syarat numerik, penjumlahan total skor rubrik (0–100), validasi JSON (Zod), pengisian `.docx` (`docxtemplater`), render PDF (`@react-pdf/renderer`), dan *state machine* Approval Gate.
  * *Tier 1 (System Fast Worker):* `deepseek-chat` + *Prefix Caching* untuk ekstraksi ringkasan dokumen dan penyusunan draf pesan *outreach*.
  * *Tier 2 (System Reasoning):* `deepseek-reasoner` untuk *Orchestrator* (pembuatan Rubrik Dinamis & dekomposisi tugas) serta *Auditor/Document Agent*.
  * *Tier 3 (Circuit Breaker Fallback):* Pengalihan otomatis ke `gemini-2.5-flash` jika DeepSeek mengalami `429`, `5xx`, atau latensi > 15 detik.
* **FR-02 (Strict Evidence Grounding):** Setiap skor yang diberikan *Auditor Agent* pada butir rubrik wajib menyertakan `evidence` yang merujuk pada data aktual dari Google Places / *Simulated Directory* (dilarang mengarang fakta).
* **FR-03 (Architectural Hard Lock):** Fungsi pengiriman pesan (*Sandbox Webhook* / `test_email`) tidak didaftarkan sebagai *tool* LLM mana pun; hanya dapat dipicu melalui endpoint HTTP terautentikasi oleh klik manusia di `/approvals`.
* **FR-04 (Idempotency pada Single & Batch Approval):** Endpoint `/approve` dan `/batch-approve` wajib memakai *optimistic locking* (`WHERE approval_status = 'PENDING_APPROVAL'`) dalam transaksi database agar klik ganda tidak memicu pengiriman berulang.
* **FR-05 (Isolasi Sesi Multi-Juri):** Seluruh tabel CRM menyaring data berdasarkan `workspace_id` aktif agar pengujian bersamaan oleh beberapa juri tetap terisolasi.

---

## 7. Struktur Database (PostgreSQL / Supabase — 7 Tabel Inti + RLS)

> **Keamanan Wajib (RLS):** Seluruh 7 tabel di bawah wajib mengaktifkan **Row Level Security (RLS)** dengan kebijakan *default deny-all* bagi role `anon` dan `authenticated`. Frontend dilarang mengakses tabel database secara langsung via PostgREST; seluruh baca/tulis tabel hanya melalui Express backend menggunakan `SUPABASE_SERVICE_ROLE_KEY`.

| Nama Tabel | Kolom Kunci & Metadata | Peran dalam Sistem |
| :--- | :--- | :--- |
| **`workspaces`** | `id`, `user_id`, `business_name`, `business_type`, `owner_name`, `contact_info`, `test_email`, `byok_enabled`, `byok_provider`, `byok_api_key_encrypted`, `byok_reasoning_model`, `byok_fast_model`, `is_demo` | Menyimpan profil bisnis pengirim, konfigurasi BYOK terenkripsi, dan batas isolasi sesi juri (seluruh pengguna mendapat akses fitur setara tanpa tier paket). |
| **`agent_runs`** | `id`, `workspace_id`, `goal_prompt`, `dynamic_rubric_json`, `score_threshold`, `doc_mode`, `subtasks_json`, `tool_trace_json`, `token_usage_json`, `estimated_cost_idr`, `model_source`, `model_used`, `data_source`, `duration_ms`, `status` | Menyimpan Rubrik Dinamis hasil Orchestrator, jejak *tool calling* untuk *Live Trace* & *Replay Trace*, serta metrik biaya/durasi. |
| **`leads`** | `id`, `workspace_id`, `last_run_id`, `place_id`, `company_name`, `category`, `city`, `address`, `contact_info_json`, `raw_place_data_json`, `data_source`, `qualification_score`, `rubric_evaluation_json`, `status`, `is_custom` | Memori utama calon mitra B2B dengan *unique constraint* pada `(workspace_id, company_name, city)`, tautan ke `last_run_id`, dan rincian evaluasi + `evidence` per butir rubrik. |
| **`uploaded_documents`** | `id`, `workspace_id`, `file_name`, `doc_type` (`UPLOADED_PDF` / `FILLED_DOCX`), `storage_path`, `file_url`, `detected_placeholders_json`, `extracted_text`, `created_at` | Menyimpan metadata file `.pdf`/`.docx` yang diunggah pengguna sebelum eksekusi agen agar persisten lintas restart dan terisolasi per `workspace_id`. |
| **`proposals`** | `id`, `workspace_id`, `lead_id`, `doc_mode` (`UPLOADED_PDF` / `FILLED_DOCX` / `AI_PDF`), `template_variables_json`, `structured_content_json`, `file_url`, `file_mime_type`, `created_at` | Menyimpan metadata dokumen kerja sama (PDF lampiran, `.docx` hasil pengisian AI, atau Proposal PDF buatan AI) beserta URL file di Supabase Storage. |
| **`outreach_queue`** | `id`, `workspace_id`, `lead_id`, `proposal_id`, `channel`, `subject`, `draft_message`, `approval_status`, `revision_count` (`0..2`), `rejection_note`, `approved_by`, `sent_at`, `sandbox_payload_json` | Menegakkan *state machine* HITL (`PENDING_APPROVAL` -> `APPROVED` -> `SENT` / `REJECTED`), menyimpan `subject` (kanal `EMAIL`), dan log *Sandbox Inbox*. |
| **`places_cache`** | `query_hash`, `query_text`, `results_json`, `expires_at` | Cache respons Google Places API (New) selama 24 jam untuk menghemat kredit dan mempercepat *smoke test* berulang. |

---

## 8. Daftar Kontrak API Backend (Express REST + SSE)

| Method & Endpoint | Fungsi Utama | Catatan Guardrail |
| :--- | :--- | :--- |
| `GET /health` | Healthcheck status server API untuk monitoring & *smoke test*. | Publik, tanpa autentikasi. |
| `POST /api/workspace/judge-login` | Inisialisasi `workspace_id` demo terisolasi + *seed* profil & data contoh. | *1-Click Judge Login* tanpa registrasi. |
| `POST /api/workspace/auth/register` & `/login` | Registrasi dan login akun standar via Supabase Auth. | Kredensial demo dicantumkan di `README.md`. |
| `GET /api/workspace/summary` | Ringkasan KPI untuk halaman `/dashboard` dan badge `PENDING_APPROVAL`. | Terisolasi berdasarkan `workspace_id`. |
| `GET / PATCH /api/workspace/settings` | Membaca & mengubah profil bisnis, `test_email`, serta konfigurasi BYOK. | API Key BYOK dienkripsi AES-256-GCM; hanya `byok_api_key_masked` yang dikembalikan ke UI. |
| `POST /api/workspace/settings/test-llm` | Menguji validitas API Key BYOK dan dukungan output JSON pada model pilihan. | Wajib lolos tes sebelum `byok_enabled` aktif. |
| `POST /api/workspace/reset` | Mereset data transaksi pada `workspace_id` aktif ke kondisi awal. | Terhubung ke tombol *Reset Data Demo* di *top bar*. |
| `POST /api/documents/upload` | Mengunggah dokumen jadi (`.pdf`) atau template (`.docx`), lalu mendeteksi daftar `{{placeholder}}` secara otomatis. | Validasi tipe MIME, ukuran maks. 5 MB, simpan metadata di `uploaded_documents`. |
| `POST /api/agents/run` | Memicu eksekusi *pipeline* secara *async* (`goalPrompt`, `scoreThreshold`, `docMode`, `uploadedDocId` atau `useDefaultTemplate`, `channel`); langsung mengembalikan `runId`. | Cek *rate limit* IP & kuota harian; balas `429` dengan opsi *Replay Trace* atau BYOK jika habis. |
| `GET /api/agents/runs` | Daftar riwayat seluruh eksekusi agen untuk `/runs`. | Terisolasi per `workspace_id`. |
| `GET /api/agents/runs/:id/stream` | Aliran **Server-Sent Events (SSE)** untuk *Live Execution Trace* (termasuk Rubrik Dinamis). | Mendukung `?workspaceId=` untuk *EventSource* lintas domain + header `X-Accel-Buffering: no`. |
| `GET /api/agents/runs/:id/replay` | Memutar ulang `tool_trace_json` dari `agent_runs` tanpa memanggil LLM. | Cadangan aman untuk pengunjung publik QR Poster. |
| `GET /api/leads`, `GET /api/leads/:id`, `POST /api/leads/custom` | Mengambil daftar/detail mitra CRM & memasukkan 1 bisnis fiktif kustom untuk diuji langsung oleh Agent 1-3. | Bukti saat *live demo* bahwa evaluasi rubrik tidak di-*hardcode*. |
| `GET /api/proposals`, `GET /api/proposals/:id`, `GET /api/proposals/:id/file` | Daftar/detail metadata dokumen & unduh/preview berkas (`.pdf`/`.docx`) dari Supabase Storage. | Mendukung `?workspaceId=` atau signed/public Storage URL agar `<iframe>` & link `wa.me` selalu terbuka. |
| `GET /api/outreach` & `PATCH /api/outreach/:id` | Mengambil antrean *Approval Gate* / *Sandbox Inbox* dan menyimpan edit manual pesan (`draft_message` & `subject`). | Edit hanya diizinkan saat `approval_status = 'PENDING_APPROVAL'`. |
| `POST /api/outreach/:id/approve` & `POST /api/outreach/batch-approve` | Menyetujui 1 atau beberapa draf terpilih sekaligus, memicu *Sandbox Webhook* (+ Resend opsional ke `test_email`), dan memperbarui status ke `SENT` & `CONTACTED`. | **FR-03 & FR-04:** Hanya via HTTP oleh manusia dengan *optimistic locking*. |
| `POST /api/outreach/:id/reject` | Menolak draf dengan `rejectionNote` wajib; jika `regenerate: true`, *Outreach Agent* merevisi draf (maks. 2x, error `400 MAX_REVISIONS_EXCEEDED` bila terlampaui). | Membuktikan *feedback loop* kolaborasi manusia-AI. |

---

## 9. Non-Functional Requirements, Edge Cases & Checklist Kemenangan

### Non-Functional Requirements (NFR)
* **Performa:** Eksekusi *AI pipeline* 1 *batch* (5 calon mitra paralel dengan `Promise.allSettled`, maks. konkurensi 3) selesai dalam **< 45 detik**; total alur kerja pengguna termasuk tinjauan & *batch approve* **< 3 menit**.
* **Keamanan & Kuota:** API Key sistem & Google Places disimpan di *environment variables* server; API Key BYOK dienkripsi **AES-256-GCM**. *Rate limit* **10 *run*/jam per IP** dan batas biaya sistem **Rp 20.000/hari** (sesi BYOK bebas kuota harian sistem).
* **Reliabilitas:** *Self-healing JSON* via Zod (maks. 2x *auto-retry*), *Circuit Breaker* otomatis ke `gemini-2.5-flash` (> 15 detik), serta *fallback* otomatis dari Google Places ke *Simulated Directory*.

### Penanganan *Edge Cases* Wajib
* **0 Bisnis Ditemukan di Google Places:** Orchestrator menyelesaikan *run* dengan ramah dan menyarankan perluasan kata kunci/wilayah (atau mencoba *preset* demo).
* **Semua Bisnis Gugur (`< threshold`):** UI tetap menampilkan daftar bisnis beserta alasan keguguran dari Rubrik Dinamis, plus opsi menggeser *slider* ambang skor.
* **Template `.docx` Tanpa `{{placeholder}}`:** Sistem memberi notifikasi jelas dan menawarkan opsi memperlakukannya sebagai lampiran standar (Mode 1) atau mengunduh contoh template `.docx` siap pakai.
* ***Partial Failure* pada Eksekusi Paralel:** Jika 1 dari 5 mitra gagal diproses, mitra tersebut ditandai `FAILED` sementara 4 lainnya tetap masuk *Batch Approval Gate* (`PARTIAL_SUCCESS`).
* **Galat API Key BYOK (`401`/`429`):** Menampilkan pesan galat spesifik dan tombol 1 klik **Kembali ke System AI** tanpa kehilangan data CRM.

### Checklist Akhir Sebelum *Code Freeze* (6 Januari 2027, 23.59 WIB)
* [ ] Seluruh 14 halaman berfungsi tanpa *error* konsol, mengikuti [Design.md](./Design.md) (Single Light Theme), dan responsif (`375px` s.d. `1440px`).
* [ ] 3 *Preset Demo* (termasuk skenario **Apotek -> Pabrik Obat Lampung** dan **Developer -> UMKM**) berjalan tuntas dari *prompt* -> Rubrik Dinamis -> Dokumen -> *Batch Approval* -> *Sandbox Inbox*.
* [ ] BYOK (*Test Connection*), RLS Supabase, Ekspor CRM, dan *Reset Data Demo* lulus uji mandiri.
* [ ] Repositori GitHub berstatus **publik** dengan `README.md` memuat lengkap **9 bagian wajib** termasuk *demo credentials* dan berkas `LICENSE` (MIT).
* [ ] Aplikasi ter-*deploy* stabil (React di Vercel, Express di Railway/Cloud Run) dan video demonstrasi *end-to-end* + Proposal Teknis + Poster siap diunggah ke Dashboard Peserta.

---

## 10. Batasan Scope & Daftar Larangan Mutlak (Out of Scope / Non-Goals)

Bagian ini mengikat **seluruh developer dan AI coding agent**. Fitur atau teknologi di bawah ini **DILARANG** dikerjakan agar tim fokus menyelesaikan 100% syarat lomba sebelum *code freeze* (6 Januari 2027 pukul 23.59 WIB):

1. **DILARANG Integrasi Pengiriman Eksternal ke Bisnis Sungguhan:**
   * Tidak ada WhatsApp Business API, Baileys, Twilio, atau *cold-email blast* ke kontak bisnis hasil Google Places API.
   * Pengiriman pesan hanya dicatat di **Sandbox Inbox** (`sandbox_payload_json`), tombol pratinjau `wa.me`, dan email opsional via **Resend** khusus ke `workspace.test_email` milik pengguna/juri sendiri (otomatis fallback ke log Sandbox jika `RESEND_API_KEY` kosong).
2. **DILARANG Sistem Paket/Tier, Paywall, Billing & Payment Gateway:**
   * Tidak ada pembagian paket (`STARTER`/`PRO`/`BUSINESS`), paywall fitur, simulasi *checkout* pembayaran, Midtrans, Xendit, Stripe, webhook transaksi bank, invoice pajak, maupun *subscription billing*. Seluruh pengguna mendapat akses penuh yang sama ke semua fitur.
3. **DILARANG Web Scraping / Headless Browser:**
   * Tidak ada Puppeteer, Playwright, Cheerio, Selenium, Apify, atau *scraping* Google Maps/situs bisnis. Seluruh pencarian bisnis hanya lewat **Google Places API (New)** resmi + `places_cache` + `simulatedDirectory.json`.
4. **DILARANG Menambah Halaman / Fitur di Luar 14 Route:**
   * Tidak ada manajemen tim / RBAC / multi-user invite, OAuth Google/GitHub login, alur *forgot-password* atau *email verification*, CRM Kanban *drag-and-drop*, kalender / *automated follow-up sequence*, *email open tracking*, editor WYSIWYG `.docx`/PDF di browser, konversi `.docx` ke PDF memakai LibreOffice server-side, halaman analitik/grafik berat, maupun pengalih multi-bahasa (i18n). Antarmuka menggunakan Bahasa Indonesia.
5. **DILARANG Dark Mode / Theme Switcher:**
   * Sesuai [Design.md](./Design.md), aplikasi dikunci pada **Single Light Theme** (*Editorial Calm Precision* berbasis `#F5F9F4` & `#2E7D5B`). Tidak ada toggle tema gelap.
6. **DILARANG Over-Engineering Infrastruktur:**
   * Tidak ada Redis, BullMQ, RabbitMQ, Kafka, WebSocket, GraphQL, tRPC, Prisma/Drizzle ORM, Docker/Kubernetes, atau pemecahan ke microservices. Gunakan monorepo Express + `@supabase/supabase-js` + SSE + `Promise.allSettled`.
7. **DILARANG Pelanggaran Keamanan, Konten & Lomba:**
   * Dilarang mendaftarkan fungsi pengiriman pesan eksternal ke *tool registry* LLM (**FR-03**).
   * Dilarang mengakses tabel Supabase langsung dari frontend via PostgREST (RLS *deny-all* wajib aktif).
   * Dilarang mencantumkan statistik palsu, testimoni fiktif, atau klaim kepatuhan tanpa bukti di Landing Page maupun UI.
   * Dilarang meng-commit berkas `.env`, API key, `SUPABASE_SERVICE_ROLE_KEY`, atau folder scratch `.agents/` ke repositori publik.
   * Dilarang mengubah kode produksi setelah **Code Freeze (6 Januari 2027 pukul 23.59 WIB)**.