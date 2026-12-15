# Product Requirements Document (PRD): AI Agency OS (v1.3)

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk** | AI Agency OS — Sistem Operasi Multi-Agen untuk Pekerja Lepas & Agensi Mikro |
| **Versi & Status** | **v1.3 (Production-Grade, 14-Page Architecture & Multi-Provider BYOK)** — Siap Eksekusi Sprint |
| **Ringkasan Produk** | Platform SaaS operasional berbasis *multi-agent AI* (1 Orchestrator + 3 Core Agent) di atas satu Central CRM yang membantu *freelancer* dan agensi mikro mencari prospek UMKM, mengaudit celah digital, menghasilkan Proposal PDF bermerek agensi, dan menyusun draf *outreach* dengan gerbang persetujuan manusia (*Human Approval Gate*). |
| **Target Pengguna** | **Solo Freelancer & Micro-Agency Pengembang Web/Perangkat Lunak Indonesia** (1–5 orang) yang membidik klien UMKM lokal. |
| **Tech Stack Final** | **Frontend:** React (Vite, TypeScript, Tailwind CSS, shadcn/ui) · **Backend:** Express (Node.js, TypeScript) · **Database, Auth & Storage:** Supabase (PostgreSQL, Auth, Storage) · **Validasi & PDF:** Zod, `@react-pdf/renderer` · **AI Engine Default:** DeepSeek API (`deepseek-chat`, `deepseek-reasoner`) + Fallback Gemini API (`gemini-2.5-flash`) · **BYOK Support:** OpenAI, Google Gemini, Anthropic, DeepSeek, OpenRouter. |
| **Model Akses** | **Dual-Mode Access:** Pengalaman SaaS siap produksi (autentikasi pengguna, profil branding agensi, manajemen paket/kuota, BYOK + pilihan model kustom) yang dipadukan dengan akses penuh tanpa hambatan bagi dewan juri (*1-Click Judge Login*, tanpa *paywall*, isolasi sesi `workspace_id`, dan data awal siap uji). |
| **Target Lomba** | Tech League 2026 — Cabang *Software Development* (Deadline Preliminary & *Code Freeze*: 6 Januari 2027 pukul 23.59 WIB; Babak Final: 17 Januari 2027; Tautan aktif minimal hingga 19 Januari 2027 pukul 23.59 WIB dan target internal tim hingga 30 Januari 2027). |

---

## 1. Problem Statement & Tujuan Produk

### Problem Statement
*Solo freelancer* dan agensi mikro pengembang perangkat lunak di Indonesia harus merangkap peran sebagai *sales*, analis bisnis, penulis proposal, sekaligus eksekutor teknis. Proses akuisisi klien UMKM secara manual—mulai dari mencari bisnis yang membutuhkan digitalisasi, mengecek kekurangan situs web/media sosial, menyusun proposal penawaran harga, hingga menulis pesan WhatsApp/Email—menyita banyak jam kerja non-produktif. Sebaliknya, penggunaan alat *AI outreach* yang berjalan otonom penuh tanpa validasi manusia menghasilkan pesan kaku menyerupai *spam* dan berisiko merusak reputasi profesional *freelancer*.

### Tujuan Produk
1. **Menghadirkan Sistem Operasional Agensi Skala Produksi:** Menyatukan manajemen prospek (CRM), audit digital, pembuatan Proposal PDF bermerek, pengiriman pesan, kontrol paket/kuota, serta fleksibilitas model AI (BYOK) dalam satu platform web utuh yang teruji stabilitas, skalabilitas, dan keamanan datanya.
2. **Memangkas Waktu Akuisisi Klien:** Mempercepat proses dari perintah target hingga draf penawaran dan Proposal PDF siap tinjau menjadi **< 45 detik** untuk eksekusi *AI pipeline* (dan **< 3 menit** untuk total alur kerja pengguna termasuk tinjauan manusia).
3. **Menegakkan Kendali Manusia (*Human-in-the-Loop*):** Mengunci seluruh aksi eksternal (pengiriman pesan dan penawaran harga) di *Human Approval Gate* hingga pengguna menyetujui, mengedit, atau meminta revisi kepada agen AI.
4. **Menjamin Akses Penuh dan Tanpa Hambatan bagi Dewan Juri:** Memastikan seluruh fitur inti maupun fitur pendukung produksi dapat diuji seutuhnya oleh juri tanpa terhalang registrasi rumit, *paywall*, maupun bentrok data antar-penguji.

---

## 2. Target Pengguna & User Stories

### Persona Utama (Pengguna Produksi)
* **Nama Persona:** Andi (Solo Freelancer Web/Software Developer, Indonesia).
* **Konteks Penggunaan:** Bekerja mandiri dari peramban web (*browser*), membidik UMKM lokal (klinik, F&B, bengkel/jasa, ritel) dengan nilai proyek Rp 1,5 juta – Rp 14 juta. Membutuhkan alur kerja cepat dari riset hingga pengiriman proposal beridentitas agensinya sendiri tanpa berlangganan 4–5 SaaS terpisah.

### User Stories (Mencakup Pengguna Produksi & Dewan Juri)
* **US-01 (Akses Cepat & Produksi):** Sebagai pengguna reguler maupun dewan juri, saya ingin bisa mendaftar/masuk menggunakan akun standar **atau** masuk seketika melalui tombol *1-Click Judge / Demo Login* tanpa hambatan otorisasi, dengan seluruh fitur utama langsung terbuka.
* **US-02 (Identitas Agensi di Proposal):** Sebagai *freelancer*, saya ingin mengatur nama agensi, nama pengirim, nomor kontak, dan spesialisasi layanan saya, agar setiap Proposal PDF yang dibuat agen otomatis menampilkan identitas bisnis saya layaknya produk komersial.
* **US-03 (Orkestrasi Multi-Agen):** Sebagai pengguna, saya ingin mengetikkan satu perintah tujuan bisnis (atau memilih *preset demo*), agar sistem secara otomatis memecah tugas (*task decomposition*) dan menjalankan riset prospek secara terstruktur.
* **US-04 (Audit Deterministik & Penyaringan):** Sebagai *freelancer*, saya ingin sistem mengaudit sinyal digital prospek UMKM secara konsisten dan menyaring prospek yang memenuhi ambang peluang (`lead_score >= 65`), agar waktu dan kuota AI hanya dipakai untuk prospek potensial.
* **US-05 (Proposal PDF Otomatis):** Sebagai *freelancer*, saya ingin sistem menghasilkan dokumen Proposal PDF berisi temuan masalah berbasis bukti, solusi teknis, dan 3 pilihan paket harga yang terukur untuk setiap prospek tervalidasi.
* **US-06 (Human Approval Gate & Revisi):** Sebagai pengguna, saya ingin meninjau, mengedit pesan/harga, lalu menekan *Approve & Send* atau *Reject & Regenerate* sebelum pesan dikirim, sehingga tidak ada komunikasi eksternal yang keluar tanpa persetujuan saya.
* **US-07 (Transparansi & Pengujian Non-Hardcode):** Sebagai juri penilai, saya ingin melihat jejak penalaran dan *tool calling* agen secara langsung (*Live Execution Trace*), menguji input prospek kustom, serta memverifikasi hasil pengiriman di *Sandbox Inbox* (atau mengirim uji coba ke email saya sendiri).
* **US-08 (Bring Your Own Key & Custom Model):** Sebagai *power user* atau *developer*, saya ingin memasukkan API Key pribadi (OpenAI, Gemini, Anthropic, DeepSeek, atau OpenRouter) dan memilih model AI yang lebih unggul sesuai kebutuhan saya, agar kualitas penalaran proposal bisa ditingkatkan dan tidak terikat batas kuota harian sistem.

---

## 3. Strategi Dual-Mode: Siap Produksi & Terbuka Penuh untuk Juri

Agar sistem terasa seperti produk SaaS matang saat dipresentasikan namun tetap bebas hambatan saat diuji mandiri oleh juri (*smoke test* & *live demo*), PRD menetapkan empat mekanisme berikut:

1. **Autentikasi Ganda (*Standard Auth + 1-Click Judge Access*):**
   * Mendukung registrasi/login email & kata sandi nyata melalui Supabase Auth bagi pengguna produksi.
   * Menyediakan tombol **Masuk sebagai Juri / Demo (1-Click)** di halaman utama serta kredensial akun demo standar pada `README.md` yang langsung menginisialisasi `workspace_id` terisolasi berisi data contoh siap pakai.
2. **Paket Langganan & Kuota Terbuka (*Zero Paywall*):**
   * Di halaman `/settings`, sistem menampilkan struktur tingkatan layanan komersial (*Starter Gratis*, *Pro Solo*, dan *Agency Plan*) beserta indikator pemakaian kuota agar model bisnis terlihat nyata.
   * Khusus sesi juri dan selama masa kompetisi, akun secara otomatis berada pada status **Pro Solo — Full Access** dengan seluruh fitur terbuka penuh dan tombol *Simulasi Ganti Paket* (tanpa *payment gateway* bank agar juri tidak pernah terblokir *paywall*).
3. **Kunci API Sistem Bawaan + Multi-Provider BYOK (*Custom Model*):**
   * Kunci API LLM milik sistem sudah terpasang aman di server sehingga juri dapat langsung menjalankan agen tanpa konfigurasi apa pun.
   * Pada `/settings` (tab **API Key & Model / BYOK**), pengguna dapat mengaktifkan mode BYOK, memilih penyedia (*DeepSeek*, *OpenAI*, *Google Gemini*, *Anthropic*, atau *OpenRouter*), memasukkan API Key pribadi, memilih *Model Reasoning* (untuk Orchestrator & Solution Agent) serta *Model Fast Worker* (untuk Auditor & Outreach Agent), lalu memvalidasinya lewat tombol **Test Connection**.
4. **Kanal Pengiriman Ganda (*Sandbox Inbox Default + Real Test Email*):**
   * Secara bawaan (*default*), klik *Approve & Send* mengirimkan muatan ke **Sandbox Webhook & Sandbox Inbox** di dalam aplikasi sehingga aman untuk pengujian massal tanpa mengirim *spam* ke pihak luar.
   * Tersedia opsi pengiriman uji nyata ke **alamat email pengguna/juri sendiri** (jika diisi pada profil agensi) serta pratinjau tautan **Click-to-WhatsApp (`wa.me`)** untuk membuktikan kesiapan integrasi kanal komunikasi produksi.

---

## 4. Arsitektur Antarmuka (14 Halaman SaaS) & Navigasi

Agar aplikasi terasa matang layaknya SaaS skala produksi tanpa keluar dari cakupan teknis PRD, seluruh antarmuka dipecah menjadi **14 halaman terdedikasi** yang memetakan langsung 5 entitas database (`workspaces`, `leads`, `proposals`, `outreach_queue`, `agent_runs`) serta alur *Human-in-the-Loop*:

| Halaman & Route | Modul | Tabel / API Utama | Fungsi & Elemen UI Utama |
| :--- | :--- | :--- | :--- |
| **1. Landing Page** (`/`) | Publik & Akses | — | Menampilkan proposisi nilai *AI Agency OS*, cara kerja 1 Orchestrator + 3 Core Agent, preview *Human Approval Gate*, perbandingan tingkatan paket, dan tombol **Masuk sebagai Juri (1-Click)**. |
| **2. Login & Register** (`/login`) | Publik & Akses | `POST /api/workspace/auth/login`, `POST /api/workspace/judge-login` | Form registrasi dan login email/kata sandi (Supabase Auth), informasi kredensial akun demo, serta tombol pintas **1-Click Judge / Demo Login** untuk inisialisasi `workspace_id` terisolasi. |
| **3. Agency Onboarding** (`/onboarding`) | Publik & Akses | `workspaces`, `PATCH /api/workspace/settings` | Wizard 1 langkah bagi pengguna baru (opsional bagi juri) untuk mengisi nama agensi, nama pemilik, kontak, dan spesialisasi layanan sebelum masuk ke dasbor utama. |
| **4. Executive Dashboard** (`/dashboard`) | Operasional Inti | `leads`, `proposals`, `outreach_queue`, `agent_runs` | Ringkasan KPI agensi secara sekilas: total prospek teraudit, jumlah Proposal PDF terbit, antrean `PENDING_APPROVAL`, prospek berstatus `CONTACTED`, grafik distribusi niche, serta meteran kuota harian / status BYOK aktif. |
| **5. Command Center** (`/command-center`) | Operasional Inti | `POST /api/agents/run`, `GET /api/agents/runs/:id/stream` | Input *goal prompt* bebas, pilihan **1-Click Demo Preset**, form singkat **Custom Lead Input** (uji prospek fiktif baru), panel **Live Execution Trace** (*real-time* via SSE), indikator model aktif (System vs BYOK), dan meteran token/biaya berjalan. |
| **6. Agent Run History** (`/runs`) | Operasional Inti | `agent_runs` | Tabel riwayat seluruh eksekusi agen lengkap dengan status (`COMPLETED`, `PARTIAL_SUCCESS`), sumber model & *model ID* yang dipakai (System Default atau BYOK Custom Model), durasi, dan estimasi biaya Rupiah. |
| **7. Run Trace & Replay Detail** (`/runs/:id`) | Operasional Inti | `agent_runs`, `GET /api/agents/runs/:id/replay` | Inspeksi mendalam satu sesi eksekusi: rincian *task decomposition* (`subtasks_json`), argumen & hasil setiap *tool call* (`tool_trace_json`), serta tombol **Replay Trace** (memutar ulang tanpa memanggil LLM). |
| **8. Central CRM Directory** (`/leads`) | CRM & Proposal | `leads`, `GET /api/leads` | Daftar seluruh prospek UMKM lintas 4 niche, filter berdasarkan status *pipeline* (`AUDITED`, `DISQUALIFIED`, `CONTACTED`, `FAILED`), filter rentang `lead_score`, serta pencarian nama bisnis atau kota. |
| **9. Lead Detail & Audit Report** (`/leads/:id`) | CRM & Proposal | `leads`, `proposals`, `outreach_queue` | Halaman detail per prospek yang menampilkan indikator `digital_signals_json`, rincian poin bobot deterministik `score_breakdown_json` (0–100), temuan `audit_report_json`, serta riwayat proposal dan draf pesan terkait. |
| **10. Proposals Library** (`/proposals`) | CRM & Proposal | `proposals` | Galeri seluruh Proposal PDF yang dihasilkan oleh *Solution & Proposal Agent*, lengkap dengan filter niche UMKM, paket rekomendasi (*Basic*, *Pro*, *Enterprise*), dan pintasan unduh berkas. |
| **11. Proposal PDF Viewer** (`/proposals/:id`) | CRM & Proposal | `proposals`, `GET /api/proposals/:id/pdf` | Pratinjau dokumen PDF bermerek agensi (`@react-pdf/renderer`), rincian pemetaan masalah berbasis bukti dan 3 paket harga baku sesuai niche, tombol unduh PDF, serta pratinjau tautan publik klien. |
| **12. Human Approval Gate** (`/approvals`) | Persetujuan & Kirim | `outreach_queue`, `PATCH /api/outreach/:id`, `POST /api/outreach/:id/approve` & `/reject` | Antrean khusus draf berstatus `PENDING_APPROVAL` dengan tampilan *split-screen*: pratinjau Proposal PDF & skor audit di sisi kiri, editor teks draf + pemilih paket rekomendasi di sisi kanan, serta tombol **Approve & Send** dan **Reject & Regenerate** (maks. 2x revisi). |
| **13. Sandbox Inbox & Logs** (`/inbox`) | Persetujuan & Kirim | `outreach_queue`, `GET /api/outreach` | Log bukti pengiriman nyata berstatus `SENT` maupun riwayat `REJECTED`, inspeksi muatan JSON (`sandbox_payload_json`), status pengiriman ke `test_email` pengguna, serta tombol pratinjau **Click-to-WhatsApp (`wa.me`)**. |
| **14. Agency Profile & Plan Settings** (`/settings`) | Konfigurasi SaaS | `workspaces`, `GET / PATCH /api/workspace/settings`, `POST /api/workspace/settings/test-llm` | Terdiri dari 3 tab internal: **(1) Profil Branding** (identitas agensi yang tercetak di Proposal PDF + `test_email`), **(2) Paket & Kuota** (*Starter Gratis*, *Pro Solo — Full Access*, *Agency Plan* + Simulasi Ganti Paket), serta **(3) API Key & Custom Model / BYOK** (pilih provider, input API Key terenkripsi, pilih model *Reasoning* & *Fast*, tombol **Test Connection**, dan tombol *Reset ke Model Sistem*). |

### Struktur Navigasi & Konsistensi Lintas Halaman
* **Sidebar Navigasi Utama (4 Grup Menu):** Mengelompokkan halaman operasional agar rapi dan mudah dieksplorasi juri:
  1. *Workspace:* **Executive Dashboard**, **Command Center**, **Agent Run History**
  2. *CRM & Penawaran:* **Central CRM (Leads)**, **Proposals Library**
  3. *Outreach & Kontrol:* **Human Approval Gate** (dilengkapi *badge* jumlah draf `PENDING_APPROVAL`), **Sandbox Inbox**
  4. *Konfigurasi:* **Agency & Plan Settings** *(dengan 3 tab internal: **Profil Branding**, **Paket & Kuota**, serta **API Key & Model / BYOK**)*
* **Halaman Detail Dinamis (`/runs/:id`, `/leads/:id`, `/proposals/:id`):** Diakses dengan mengklik baris data pada halaman daftar masing-masing, sehingga setiap entitas memiliki ruang inspeksi penuh tanpa menumpuk informasi di dalam modal kecil.
* **Top Bar Global Persisten:** Tampil di atas seluruh halaman terautentikasi untuk menampilkan indikator `workspace_id` aktif, status paket, indikator sumber AI (*System AI* atau *BYOK Aktif*), dan tombol **Reset Data Demo** dalam 1 klik.

---

## 5. Cakupan Teknis (In-Scope) & Batasan (Out-of-Scope)

### In-Scope (Wajib Selesai Sebelum *Code Freeze* 6 Januari 2027)
* **Arsitektur Multi-Agen:** 1 *Mini CEO Orchestrator* + 3 *Core Specialist Agent* (*Prospect & Auditor Agent*, *Solution & Proposal Agent*, *Outreach Agent*) dengan 7 fungsi *tool calling* terstruktur (`plan_subtasks`, `search_business_directory`, `audit_digital_signals`, `upsert_lead_crm`, `generate_solution_proposal`, `render_proposal_pdf`, dan `enqueue_approval_gate`).
* **Central CRM (5 Tabel PostgreSQL/Supabase):** `workspaces`, `leads`, `proposals`, `outreach_queue`, dan `agent_runs` dengan isolasi sesi per `workspace_id`.
* **14 Halaman UI React** sebagaimana dipetakan pada Bab 4.
* **Multi-Provider BYOK Engine:** Pengguna dapat memasukkan API Key sendiri dan memilih model dari daftar yang didukung (DeepSeek, OpenAI, Google Gemini, Anthropic, atau OpenRouter) dengan validasi koneksi dan enkripsi AES-256-GCM.
* **Simulated Business Directory:** Dataset 30–40 UMKM sintetis realistis lintas 4 niche (Klinik Gigi, F&B/Kafe, Bengkel/Jasa Lokal, Ritel/Showroom) untuk menjamin keamanan dan privasi data.

### Out-of-Scope (Masuk Roadmap Pasca-Kompetisi)
* Pemrosesan transaksi pembayaran uang asli via *payment gateway* (Midtrans/Xendit).
* Pengiriman *cold blast* otomatis ke nomor WhatsApp bisnis eksternal atau email pihak ketiga secara massal (dibatasi ke *Sandbox Inbox* dan email uji milik pengguna sendiri demi kepatuhan anti-*spam*).
* *Web scraping* langsung ke Google Maps atau Instagram secara *real-time* (diganti *Simulated Business Directory API* + input prospek kustom agar bebas blokir CAPTCHA saat demo).
* Agen divisi lanjutan seperti *Follow-up Scheduler Agent*, *Sales Reply Agent*, *Branding Content Agent*, dan *Business Intelligence Agent* (dijelaskan pada Peta Jalan/Roadmap 12 Bulan).

---

## 6. Alur Kerja Utama & Engineering Guardrails

### Alur Kerja End-to-End
1. **Masuk & Inisialisasi Workspace:** Juri menekan tombol *Masuk sebagai Juri (1-Click)* di `/` atau `/login` (atau pengguna login dengan akun terdaftar lalu melengkapi `/onboarding`). Sistem membuat/memuat `workspace_id` terisolasi yang sudah berisi profil agensi bawaan dan 3 data contoh awal.
2. **Konfigurasi Opsional (BYOK & Branding):** Pengguna dapat langsung memakai kunci AI bawaan sistem atau membuka `/settings` untuk mengubah nama agensi dan memasukkan API Key + model pilihan sendiri (BYOK).
3. **Perintah Target Bisnis:** Pengguna memilih *preset* cepat, mengetik perintah target bebas di `/command-center`, atau menambahkan 1 prospek fiktif via *Custom Lead Input*.
4. **Dekomposisi Tugas (Orchestrator):** *Mini CEO Orchestrator* memanggil `plan_subtasks`, memecah tujuan menjadi langkah kerja terurut, dan mengalirkan progresnya ke panel *Live Execution Trace* melalui *Server-Sent Events (SSE)*.
5. **Riset & Audit Digital (Agent 1):** *Prospect & Auditor Agent* mencari kandidat di direktori bisnis, memanggil `audit_digital_signals`, dan menghitung `lead_score` (0–100) secara deterministik di backend. Prospek dengan skor `< 65` ditandai `DISQUALIFIED`; skor `>= 65` disimpan sebagai `AUDITED` di tabel `leads`.
6. **Pembuatan Solusi & Proposal PDF (Agent 2):** Untuk setiap prospek `AUDITED`, *Solution & Proposal Agent* memetakan temuan masalah dan 3 paket harga sesuai batas niche, lalu memanggil `render_proposal_pdf` untuk menghasilkan berkas PDF bermerek agensi dan menyimpannya ke Supabase Storage.
7. **Penyusunan Draf Outreach (Agent 3):** *Outreach Agent* menyusun draf pesan WhatsApp/Email berbahasa Indonesia natural (maks. 80 kata untuk draf WA), menyisipkan tautan unduhan Proposal PDF asli dari database, lalu memanggil `enqueue_approval_gate` dengan status terkunci `PENDING_APPROVAL`.
8. **Persetujuan Manusia (Approval Gate):** Pengguna membuka `/approvals`, meninjau draf pesan dan Proposal PDF, dapat mengedit isi pesan maupun paket rekomendasi, lalu memilih:
   * **Approve & Send:** Backend memicu pengiriman ke *Sandbox Webhook* (dan opsi email uji pengguna jika diaktifkan), memperbarui status menjadi `APPROVED` -> `SENT`, mengubah status prospek menjadi `CONTACTED`, dan mencatat bukti kirim di `/inbox`.
   * **Reject & Regenerate:** Pengguna mengisi alasan penolakan (`rejection_note`). Jika memilih opsi revisi, *Outreach Agent* menulis ulang draf menyesuaikan catatan pengguna (maks. 2 kali revisi) dan mengembalikannya ke antrean `PENDING_APPROVAL`.

### Engineering Guardrails Kritis
* **FR-01 (BYOK Override + 4-Tier Hybrid Model Routing):**
  * *Prioritas BYOK (Jika Aktif):* Apabila `workspaces.byok_enabled = true`, router menggunakan API Key terdekripsi milik pengguna serta *model ID* pilihan pengguna (`byok_reasoning_model` untuk Orchestrator/Solution Agent, `byok_fast_model` untuk Auditor/Outreach Agent) melalui *Multi-Provider Adapter* (mendukung *JSON structured output*). Jika API Key BYOK gagal (`401`/`429`), sistem menampilkan pesan galat spesifik beserta tombol cepat untuk beralih kembali ke *System AI*.
  * *Tier 0 (Deterministik, $0):* Perhitungan `lead_score`, validasi skema JSON (Zod), render file PDF (`@react-pdf/renderer`), injeksi tautan PDF, dan perubahan status *Approval Gate* tetap dijalankan oleh kode backend di semua mode.
  * *Tier 1 (System Fast Worker):* `deepseek-chat` dengan *Prefix Caching* untuk penyusunan narasi audit dan draf pesan *outreach*.
  * *Tier 2 (System Reasoning):* `deepseek-reasoner` untuk *Mini CEO Orchestrator* dan analisis paket harga *Solution Agent*.
  * *Tier 3 (System Circuit Breaker Fallback):* Pengalihan otomatis ke `gemini-2.5-flash` apabila API utama sistem mengalami batas laju (`429`), galat server (`5xx`), atau latensi melebihi 15 detik.
* **FR-02 (Strict Evidence Grounding & Rentang Harga Baku):** Setiap poin masalah pada proposal wajib merujuk pada indikator aktual di `digital_signals_json`. Nilai harga pada 3 paket penawaran dikunci dalam rentang baku per niche dan divalidasi ulang oleh Zod sebelum PDF dirender (berlaku baik untuk System AI maupun model BYOK).
* **FR-03 (Architectural Hard Lock):** Fungsi eksekusi pengiriman pesan (*Sandbox Webhook* / email uji) tidak didaftarkan ke dalam daftar *tools* milik agen AI mana pun; aksi kirim hanya dapat dipicu melalui endpoint HTTP terautentikasi oleh klik manusia pada `/approvals`.
* **FR-04 (Idempotency):** Tombol *Approve & Send* dilindungi *optimistic locking* di tingkat database (`WHERE approval_status = 'PENDING_APPROVAL'`) untuk mencegah pengiriman ganda akibat klik berulang.
* **FR-05 (Isolasi Sesi Multi-Juri):** Seluruh kueri baca/tulis pada tabel `leads`, `proposals`, `outreach_queue`, dan `agent_runs` wajib menyaring berdasarkan `workspace_id` aktif agar pengujian bersamaan oleh beberapa juri tidak saling bertabrakan.

---

## 7. Struktur Data Central CRM & Logika Deterministik Tier 0

### A. Ringkasan 5 Entitas Database (PostgreSQL / Supabase)

| Nama Tabel | Kolom Kunci & Metadata | Peran dalam Sistem |
| :--- | :--- | :--- |
| **`workspaces`** | `id`, `user_id` (opsional untuk demo), `agency_name`, `owner_name`, `contact_info`, `test_email`, `plan_tier`, `byok_enabled`, `byok_provider`, `byok_api_key_encrypted`, `byok_reasoning_model`, `byok_fast_model`, `is_demo` | Menyimpan profil branding agensi untuk header/footer Proposal PDF, pengaturan paket, konfigurasi BYOK + model kustom terenkripsi, serta batas isolasi sesi antar-pengguna/juri. |
| **`leads`** | `id`, `workspace_id`, `company_name`, `industry`, `city`, `contact_info_json`, `digital_signals_json`, `lead_score`, `score_breakdown_json`, `audit_report_json`, `status`, `is_custom` | Memori utama prospek (Central CRM) dengan *unique constraint* pada `(workspace_id, company_name, city)` untuk mencegah duplikasi entri. |
| **`proposals`** | `id`, `workspace_id`, `lead_id`, `problems_json`, `solutions_json`, `pricing_tiers_json`, `recommended_tier`, `pdf_url`, `created_at` | Menyimpan hasil pemetaan masalah–solusi, 3 paket penawaran harga tervalidasi, dan URL unduhan berkas PDF di Supabase Storage. |
| **`outreach_queue`** | `id`, `workspace_id`, `lead_id`, `proposal_id`, `channel`, `draft_message`, `approval_status`, `revision_count`, `rejection_note`, `approved_by`, `sent_at`, `sandbox_payload_json` | Menegakkan *state machine* Human-in-the-Loop (`PENDING_APPROVAL` -> `APPROVED` -> `SENT` atau `REJECTED`) dan menyimpan log *Sandbox Inbox*. |
| **`agent_runs`** | `id`, `workspace_id`, `goal_prompt`, `subtasks_json`, `tool_trace_json`, `token_usage_json`, `estimated_cost_idr`, `model_source` (`SYSTEM` / `BYOK`), `model_used`, `duration_ms`, `status` | Mencatat jejak penalaran, argumen *tool calling*, konsumsi token/biaya, sumber model, serta data untuk mode *Replay Trace*. |

### B. Rumus Bobot Deterministik `lead_score` (Tier 0, $0 Token)
Dihitung secara deterministik di kode backend dari `digital_signals_json` dengan skor maksimal **100 poin**:

| Sinyal Digital (`digital_signals_json`) | Kondisi | Bobot | Logika Bisnis |
| :--- | :--- | :---: | :--- |
| `has_website` | `false` | **+30** | Kebutuhan digitalisasi paling mendasar bagi UMKM. |
| `has_online_booking_or_catalog` | `false` | **+25** | Peluang menawarkan fitur transaksional bernilai tinggi. |
| `has_whatsapp_automation` | `false` | **+15** | Masih membalas pelanggan secara manual, butuh efisiensi funnel. |
| `social_media_active` | `true` | **+15** | Menandakan bisnis aktif berjualan dan sadar pemasaran. |
| `google_maps_reviews` | `>= 20` | **+15** | Validasi bisnis sudah memiliki arus kas dan daya beli jasa. |

* **Aturan Gate:** Skor `>= 65` masuk status `AUDITED` dan dilanjutkan ke *Solution & Proposal Agent*. Skor `< 65` ditandai `DISQUALIFIED` dengan rincian poin tersimpan pada `score_breakdown_json`.

### C. Konfigurasi Batas Harga Baku per Niche (FR-02 Grounding)
Rentang harga berikut dikunci pada konfigurasi sistem dan divalidasi oleh Zod sebelum render Proposal PDF:

| Niche UMKM | Paket Basic (Landing / Profil) | Paket Pro (Booking / Katalog) | Paket Enterprise (Custom + CRM) |
| :--- | :---: | :---: | :---: |
| **Klinik Gigi / Kesehatan** | Rp 2,0 jt – Rp 3,0 jt | Rp 4,5 jt – Rp 6,5 jt | Rp 8,0 jt – Rp 12,0 jt |
| **F&B / Kafe & Resto** | Rp 1,5 jt – Rp 2,5 jt | Rp 3,5 jt – Rp 5,0 jt | Rp 6,5 jt – Rp 9,5 jt |
| **Bengkel / Jasa Lokal** | Rp 1,5 jt – Rp 2,5 jt | Rp 3,0 jt – Rp 4,5 jt | Rp 6,0 jt – Rp 8,5 jt |
| **Ritel / Showroom** | Rp 2,0 jt – Rp 3,5 jt | Rp 4,5 jt – Rp 7,0 jt | Rp 8,5 jt – Rp 14,0 jt |

---

## 8. Daftar Kontrak API Backend (Express REST + SSE)

Seluruh endpoint selain autentikasi membaca header `X-Workspace-Id` atau cookie sesi untuk isolasi data per pengguna/juri:

| Method & Endpoint | Fungsi Utama | Catatan Guardrail |
| :--- | :--- | :--- |
| `POST /api/workspace/judge-login` | Membuat/mengembalikan `workspace_id` demo unik + *seed* profil agensi & 3 prospek awal. | *1-Click Judge / Demo Login* tanpa registrasi. |
| `POST /api/workspace/auth/login` | Login akun standar via Supabase Auth untuk pengguna produksi. | Kredensial akun demo juga dicantumkan di `README.md`. |
| `GET / PATCH /api/workspace/settings` | Membaca & memperbarui profil agensi, paket simulasi, alamat `test_email`, serta konfigurasi BYOK (*provider*, API Key, *model ID*). | API Key BYOK dienkripsi AES-256-GCM di server dan hanya dikembalikan dalam bentuk tersamarkan (*masked*) ke frontend. |
| `POST /api/workspace/settings/test-llm` | Menguji validitas API Key BYOK dan mengecek apakah *model ID* pilihan pengguna merespons JSON dengan benar. | Wajib lolos tes sebelum `byok_enabled` dapat diaktifkan agar mencegah *crash* saat eksekusi agen. |
| `POST /api/workspace/reset` | Menghapus data transaksi pada `workspace_id` aktif dan mengembalikan kondisi awal. | Terhubung ke tombol *Reset Data Demo* di *top bar*. |
| `POST /api/agents/run` | Memicu eksekusi *pipeline* secara *asynchronous*; langsung mengembalikan `run_id`. | Validasi *rate limit* IP & kuota harian (khusus mode System AI); membalas `429` dengan opsi *Replay Trace* atau *aktifkan BYOK* jika kuota habis. |
| `GET /api/agents/runs/:id/stream` | Aliran **Server-Sent Events (SSE)** untuk *Live Execution Trace*. | Menghindari *timeout* HTTP dan menampilkan progres agen secara *real-time*. |
| `GET /api/agents/runs/:id/replay` | Memutar ulang `tool_trace_json` dari `agent_runs` tanpa memanggil LLM. | Cadangan aman untuk pengunjung publik QR Poster. |
| `GET /api/leads` | Mengambil daftar prospek CRM + relasi proposal terbaru. | Mendukung filter `status`, `industry`, rentang `lead_score`, dan pencarian. |
| `POST /api/leads/custom` | Memasukkan 1 prospek fiktif kustom dari form UI lalu langsung menjalankannya lewat Agent 1–3. | Bukti langsung saat *live demo* bahwa audit & PDF diproses secara dinamis. |
| `GET /api/proposals/:id/pdf` | Mengunduh / *preview* file Proposal PDF dari Supabase Storage. | Tautan resmi yang disuntikkan ke draf *outreach*. |
| `GET /api/outreach` | Mengambil daftar `outreach_queue` (untuk `/approvals` dan `/inbox`). | Menampilkan `draft_message`, `pdf_url`, dan `sandbox_payload_json`. |
| `PATCH /api/outreach/:id` | Menyimpan hasil edit manual draf pesan atau pilihan paket oleh manusia. | Hanya diizinkan jika `approval_status = 'PENDING_APPROVAL'`. |
| `POST /api/outreach/:id/approve` | Menyetujui draf, memicu *Sandbox Webhook* (serta email uji jika aktif), mengubah status ke `SENT`, dan memperbarui `leads.status = 'CONTACTED'`. | **FR-03 & FR-04:** Hanya via HTTP oleh manusia dengan *optimistic locking*. |
| `POST /api/outreach/:id/reject` | Menolak draf dengan `rejection_note` wajib. Jika `regenerate: true`, memicu Outreach Agent menulis ulang draf (`revision_count + 1`, maks. 2x). | Membuktikan *feedback loop* kolaborasi manusia-AI. |

---

## 9. Non-Functional Requirements (NFR)

### Performa
* **Waktu Eksekusi AI Pipeline:** Pemrosesan 1 *batch* demo (5 prospek) selesai dalam **< 45 detik** menggunakan eksekusi paralel (`Promise.allSettled`, maks. konkurensi 3).
* **Streaming UI:** Progres tiap agen dikirim secara *real-time* via *Server-Sent Events (SSE)* agar pengguna melihat setiap langkah dekomposisi dan pemanggilan *tool* tanpa layar beku.
* **Efisiensi Biaya:** Estimasi biaya API sistem tidak melebihi **Rp 500 per siklus** (10 prospek) pada tarif Peak WIB DeepSeek dengan target *cache hit rate* >= 60%.

### Keamanan & Kepatuhan
* **Proteksi Kunci API Sistem & BYOK:** Seluruh API key sistem dan kredensial Supabase disimpan di *environment variables* server (tidak pernah di-commit ke repositori publik). API Key BYOK milik pengguna dienkripsi menggunakan **AES-256-GCM** dengan *master key* di sisi server (`BYOK_ENCRYPTION_KEY`) dan tidak pernah ditulis ke log server maupun dikembalikan sebagai teks polos ke browser.
* **Rate Limiting & Token Cap:** Maksimal **10 *agent run* per jam per IP** dan batas kuota harian global **Rp 20.000/hari** untuk mode System AI selama periode penjurian & voting publik. Sesi dengan BYOK aktif bebas dari batas kuota harian sistem (tetap dikenakan *rate limit* anti-spam ringan).
* **Privasi Data:** Data prospek bawaan menggunakan data sintetis/dummy untuk menghindari pelanggaran privasi data pribadi.

### Reliabilitas
* **Self-Healing JSON:** Validasi ketat output LLM menggunakan Zod (baik untuk model bawaan maupun model BYOK); apabila format JSON rusak atau melanggar rentang harga FR-02, sistem melakukan *auto-retry* maksimal 2 kali dengan menyertakan pesan galat validasi.
* **Ketersediaan Demo:** Aplikasi web dan API di-*deploy* pada server persisten (Vercel untuk React dan Railway/Cloud Run untuk Express) dan dijaga aktif stabil minimal hingga **19 Januari 2027 pukul 23.59 WIB** (target internal tim: **30 Januari 2027**).

---

## 10. Penanganan *Edge Cases*, Metrik Keberhasilan & Risiko Utama

### Penanganan *Edge Cases* Wajib
* **0 Prospek Cocok di Direktori:** Orchestrator menyelesaikan `agent_runs` (`COMPLETED`) dan menampilkan saran niche/kota yang tersedia di *Simulated Business Directory*.
* **Semua Prospek `DISQUALIFIED` (`< 65`):** UI tetap menampilkan tabel hasil audit dan rincian poin skor rendah agar penyaringan adaptif terlihat bekerja, disertai tombol pintas mencoba *preset* lain.
* ***Partial Failure* pada Eksekusi Paralel:** Menggunakan `Promise.allSettled`; jika 1 dari 5 prospek gagal diproses setelah 2x *retry* JSON, prospek tersebut ditandai `FAILED`, sementara 4 prospek lainnya tetap masuk *Approval Gate* dan `agent_runs.status` dicatat `PARTIAL_SUCCESS`.
* **API Key BYOK Tidak Valid / Kuota Habis:** Backend menangkap kode galat `401`/`402`/`429` dari penyedia eksternal, menghentikan *run* dengan pesan yang ramah pengguna, dan menampilkan tombol pintas **Kembali ke System AI** tanpa menghapus data CRM.
* ***Prompt* di Luar Konteks:** Orchestrator menolak secara sopan pada langkah `plan_subtasks` sebelum memanggil agen spesialis agar tidak membuang token.

### Metrik Keberhasilan (Success Metrics)
| Kategori | Metrik | Target MVP |
| :--- | :--- | :--- |
| **Efisiensi Sistem** | Waktu eksekusi *AI pipeline* hingga draf & PDF siap tinjau (5 prospek) | < 45 detik |
| **Efisiensi Pengguna** | Total *end-to-end user workflow* (termasuk *review* & *approve* manusia) | < 3 menit |
| **Kualitas & Otonomi** | Persentase *valid JSON tool calls* tanpa *crash* | >= 98% |
| **Keamanan HITL** | Pengiriman pesan eksternal tanpa klik *Approve* manusia | 0 pengiriman |
| **Efisiensi Biaya** | Biaya token rata-rata per 10 prospek (skenario Peak WIB System AI) | <= Rp 450 |
| **Kesiapan Lomba** | Tingkat kelulusan skenario *smoke test* mandiri multi-juri (14 halaman) | Seluruh alur inti lulus tanpa galat fatal |

### Risiko & Mitigasi Utama
1. **Tarif Peak 2x DeepSeek pada Jam Kerja WIB (08.00–11.00 & 13.00–17.00 WIB):** Kalkulasi biaya memakai tarif Peak, memaksimalkan *Prefix Caching* (system prompt statis di awal), serta memindahkan *scoring* dan render PDF ke Tier 0 ($0).
2. **Latensi atau Gangguan API Utama saat Live Demo Final:** Menerapkan *Circuit Breaker* otomatis ke `gemini-2.5-flash` jika respons melebihi 15 detik, ditambah mode *Replay Trace*, opsi BYOK, dan video demonstrasi cadangan versi *frozen*.
3. **Keterbatasan Memori Render PDF di Hosting Gratis:** Menggunakan `@react-pdf/renderer` (tanpa *headless browser* Chromium/Puppeteer) sehingga jejak memori tetap ringan.
4. **Ketidakcocokan Format JSON pada Model BYOK Kustom:** Dibatasi melalui validasi *Test Connection* sebelum simpan serta *self-healing retry* Zod maksimal 2x.

---

## 11. Kepatuhan Lomba & Peta Jalan Pengembangan (Roadmap 12 Bulan)

### Definition of Done (Tech League 2026)
* **Repositori Publik & `README.md` Wajib:** Kode sumber diunggah ke repositori publik GitHub/GitLab sebelum **6 Januari 2027 pukul 23.59 WIB** (*code freeze*) dengan `README.md` memuat 9 bagian lengkap: (1) *project header*, (2) *key features*, (3) *tech stack*, (4) *system prerequisites*, (5) *environment variables*, (6) *getting started*, (7) *usage example*, (8) *demo credentials*, serta (9) *license & acknowledgments*.
* **Video Demonstrasi End-to-End:** Menampilkan secara berurutan alur pengguna inti dari awal hingga selesai, eksekusi agen AI nyata (*tool calling*, kueri database, pembuatan PDF), serta titik kendali manusia (*Human-in-the-Loop*) sebelum pengiriman *Sandbox Webhook* dieksekusi.
* **Kesiapan Demo & Voting Publik:** Tautan aplikasi aktif tanpa hambatan otorisasi untuk *smoke test* juri, babak Final (17 Januari 2027), dan periode Voting Juara Favorit hingga 19 Januari 2027.

### Roadmap 12 Bulan (Menuju Full 12-Agent Agency OS)
* **Fase 1 (Bulan 1–2 / MVP Lomba):** Fondasi Central CRM, 14 halaman SaaS, *1-Click Auth & Workspace*, Multi-Provider BYOK, *Mini CEO Orchestrator*, *Prospect & Auditor Agent*, *Solution & Proposal PDF Agent*, serta *Outreach Agent + Human Approval Gate*.
* **Fase 2 (Bulan 3–4):** Integrasi data tempat usaha resmi (Google Places API), pengiriman email terverifikasi (SPF/DKIM), dan manajemen langganan komersial (*payment gateway*).
* **Fase 3 (Bulan 5–6):** Penambahan *Follow-up Agent* otomatis (H+3/H+7) dan *Sales Qualification Agent* untuk menangani balasan prospek serta penjadwalan *meeting*.
* **Fase 4 (Bulan 7–8):** Ekspansi Divisi Branding (*Branding Agent*, *Content Agent*, dan *Competitor Agent* untuk memantau harga pasar agensi).
* **Fase 5 (Bulan 9–10):** Ekspansi Divisi Business Intelligence (*Analytics Agent*, *Reputation Agent*, dan *Finance/Invoice Agent*).
* **Fase 6 (Bulan 11–12):** Orkestrasi otonom lintas 3 divisi (*Sales*, *Branding*, *Business Intelligence*) yang dikendalikan penuh oleh *CEO Agent* dari satu dasbor target pendapatan bulanan.