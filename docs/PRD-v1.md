# Product Requirements Document (PRD): AI Agency OS

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk** | AI Agency OS (MVP v1.0) |
| **Ringkasan Ide** | Sistem operasi berbasis *multi-agent AI* (1 Orchestrator + 3 Core Agent) di atas satu Central CRM yang membantu *solo freelancer* mencari prospek UMKM, mengaudit celah digital, membuat Proposal PDF otomatis, dan menyusun draf *outreach* dengan kendali penuh manusia (*Human Approval Gate*). |
| **Target Pengguna** | **Solo Freelancer Software/Web Developer Indonesia** yang menawarkan jasa digitalisasi ke UMKM lokal. |
| **Masalah Pengguna** | Freelancer menghabiskan terlalu banyak waktu non-billable untuk riset prospek manual, audit digital, dan penulisan proposal/pesan penawaran satu per satu; sementara alat AI *autopilot* penuh berisiko mengirim spam generik dan merusak reputasi profesional. |
| **Target Metrik** | Waktu pengerjaan *end-to-end* (riset hingga draf siap kirim) < 3 menit per *batch* (5 prospek); 0% pengiriman eksternal tanpa persetujuan manusia; tingkat keberhasilan *smoke test* 100%. |
| **Batasan / Catatan Teknis** | Sprint pengerjaan 25 hari (deadline Preliminary: 6 Januari 2027; Final: 17 Januari 2027). Aplikasi web publik dengan *demo credentials*, isolasi sesi multi-juri, integrasi API hemat biaya (DeepSeek V4.1-Flash + Fallback Gemini Flash), dan *Simulated Business Directory* + *Sandbox Inbox*. |
| **Status Dokumen** | Draft v1.0 — Siap Review Tim Produk, Desain & Engineering |

---

## 1. Problem Statement & Tujuan Produk

### Problem Statement
*Solo freelancer* pengembang web/perangkat lunak di Indonesia harus merangkap peran sebagai *sales*, analis bisnis, penulis proposal, sekaligus eksekutor teknis. Proses akuisisi klien UMKM secara manual (mencari bisnis yang butuh digitalisasi, mengecek kekurangan website/media sosial, menyusun proposal harga, hingga menulis pesan WhatsApp/Email) sangat menyita waktu. Di sisi lain, penggunaan *tools* AI *outreach* yang sepenuhnya otonom tanpa validasi manusia menghasilkan pesan kaku seperti spam dan berisiko merusak reputasi *freelancer*.

### Tujuan Produk
1. **Memangkas waktu akuisisi klien** dari hitungan jam menjadi di bawah 3 menit untuk satu *batch* prospek melalui kolaborasi *multi-agent* terstruktur.
2. **Meningkatkan kualitas penawaran (*Value-First Outreach*)** dengan menyertakan hasil audit digital spesifik dan dokumen Proposal PDF siap kirim per prospek.
3. **Menjamin keamanan reputasi melalui *Human-in-the-Loop*** dengan mengunci seluruh aksi pengiriman eksternal di *Human Approval Gate* hingga pengguna memberikan persetujuan eksplisit.
4. **Menjaga efisiensi biaya operasional** agar sesuai dengan daya beli pasar Indonesia melalui arsitektur *Hybrid Model Routing* (DeepSeek Flash + *Context Caching* + *Deterministic Offloading*).

---

## 2. Target Pengguna & User Stories

### Persona Utama
* **Nama Persona:** Andi (Solo Freelancer Web/Software Developer, Indonesia).
* **Konteks Penggunaan:** Bekerja mandiri dari laptop/browser, membidik klien UMKM lokal (klinik, F&B, jasa lokal, ritel) dengan nilai proyek Rp 1,5 juta – Rp 10 juta. Membutuhkan alur kerja cepat dari riset hingga kirim penawaran lewat WhatsApp/Email tanpa berlangganan 4–5 SaaS terpisah.

### User Stories (Prioritas MVP)
* **US-01 (Orchestration):** Sebagai *freelancer*, saya ingin mengetikkan satu perintah tujuan bisnis (atau memilih *preset demo*), agar sistem secara otomatis memecah tugas dan menjalankan riset prospek tanpa saya harus mengatur tiap langkah secara manual.
* **US-02 (Audit & Filtering):** Sebagai *freelancer*, saya ingin sistem mengaudit sinyal digital prospek UMKM dan menyaring prospek yang memang membutuhkan jasa saya (`lead_score >= 65`), agar saya tidak membuang waktu dan kuota AI untuk bisnis yang sudah matang secara digital.
* **US-03 (Proposal PDF):** Sebagai *freelancer*, saya ingin sistem otomatis membuatkan Proposal PDF berisi temuan masalah, solusi, dan 3 pilihan paket harga untuk prospek yang lolos seleksi, agar saya tampil profesional di mata klien.
* **US-04 (Human Approval Gate):** Sebagai *freelancer*, saya ingin meninjau, mengedit draf pesan/harga, lalu menekan *Approve & Send* atau *Reject* sebelum pesan dikirim, agar tidak ada pesan salah sasaran atau spam yang terkirim atas nama saya.
* **US-05 (Transparansi & Verifikasi):** Sebagai pengguna (dan juri penilai), saya ingin melihat jejak eksekusi agen (*Live Execution Trace*) serta hasil pesan terkirim di *Sandbox Inbox*, agar saya yakin agen benar-benar bekerja secara terstruktur dan mengeksekusi aksi setelah disetujui.

---

## 3. Cakupan MVP (In-Scope) dan Non-Goals (Out-of-Scope)

### In-Scope (Wajib Selesai dalam Sprint 25 Hari)
* **1 Mini CEO Orchestrator + 3 Core Specialist Agent:** Prospect & Auditor Agent, Solution & Proposal Agent, Outreach Agent.
* **Central CRM (4 Tabel PostgreSQL):** `leads`, `proposals`, `outreach_queue`, dan `agent_runs`.
* **7 Tool Calling Terstruktur:** `plan_subtasks`, `search_business_directory`, `audit_digital_signals`, `upsert_lead_crm`, `generate_solution_proposal`, `render_proposal_pdf`, dan `enqueue_approval_gate`.
* **3 Halaman UI Utama:**
  1. *Command Center* (input prompt, *1-Click Demo Preset*, *Live Execution Trace*, meteran token/biaya).
  2. *Central CRM & Leads* (daftar prospek, skor peluang, status pipeline, preview hasil audit & Proposal PDF).
  3. *Human Approval Gate & Sandbox Inbox* (antrean persetujuan `PENDING_APPROVAL`, editor draf, tombol *Approve & Send* / *Reject*, serta log pengiriman nyata di *Sandbox Inbox*).
* **Simulated Business Directory:** Dataset 30–40 UMKM fiktif realistis lintas niche (mis. Klinik Gigi, Kafe/F&B, Bengkel/Jasa) untuk mencegah pelanggaran privasi data.
* **Isolasi Sesi Demo & Reset Data:** Pemisahan data per `workspace_id` + tombol *Reset Data Dummy* agar aman saat *smoke test* multi-juri.

### Non-Goals (Out-of-Scope untuk MVP)
* Pengiriman langsung ke WhatsApp Business API (BSP) atau SMTP klien sungguhan (diganti *Sandbox Webhook & Inbox*).
* Scraping langsung situs web eksternal atau Google Maps secara *real-time* (rawan blokir/CAPTCHA & isu legalitas data).
* Fitur *multi-seat* / *role-based access control* (RBAC) untuk *micro-agency* (masuk Roadmap Fase 2).
* Integrasi *payment gateway* (Midtrans) dan manajemen langganan berbayar (Pro Solo/Agency Plan) `[TBD: konfirmasi apakah cukup tampilan mockup pricing saja]`.
* Agen tambahan di luar 3 agen inti (mis. *Follow-up Agent*, *Finance/Invoice Agent*, *Branding Agent*).

---

## 4. Functional Requirements & Alur Utama (User Flow)

### Alur Utama (End-to-End User Flow)
1. **Inisialisasi Sesi:** Pengguna masuk melalui *1-Click Demo Login* (sistem otomatis membuat/mengikat `workspace_id` unik).
2. **Input Perintah:** Pengguna memilih *preset* atau mengetik *goal prompt* di *Command Center* (contoh: *"Cari 5 klinik gigi di Bandung yang belum punya website booking online, buatkan proposal & draf WA"*).
3. **Dekomposisi (Orchestrator):** Mini CEO Orchestrator memanggil `plan_subtasks` dan menyimpan rencana ke `agent_runs`. Progres mulai di-stream ke *Live Execution Trace*.
4. **Discovery & Audit (Agent 1):** Prospect & Auditor Agent memanggil `search_business_directory` dan `audit_digital_signals`. Backend (Tier 0 Deterministik) menghitung `lead_score` (0–100). Prospek dengan skor `< 65` otomatis ditandai `DISQUALIFIED`; skor `>= 65` masuk `AUDITED` di tabel `leads`.
5. **Solusi & Proposal PDF (Agent 2):** Khusus prospek `AUDITED`, Solution Agent memanggil `generate_solution_proposal` (menghasilkan masalah, solusi, 3 tier harga) lalu `render_proposal_pdf` (Tier 0 Deterministik) untuk menghasilkan file PDF nyata dan menyimpannya ke `proposals`.
6. **Penyusunan Draf (Agent 3):** Outreach Agent membuat draf pesan WhatsApp/Email berbahasa Indonesia natural (maks. 80 kata untuk WA), menyuntikkan tautan PDF asli dari DB, lalu memanggil `enqueue_approval_gate` ke `outreach_queue` dengan status terkunci `PENDING_APPROVAL`.
7. **Human Approval Gate:** Pengguna membuka halaman *Approval Gate*, meninjau Proposal PDF & draf pesan, melakukan edit jika perlu, lalu memilih:
   * **Approve & Send:** Backend memicu pengiriman ke *Sandbox Webhook*, mengubah status ke `APPROVED` &rarr; `SENT`, memperbarui `leads.status = 'CONTACTED'`, dan menampilkan pesan di tab *Sandbox Inbox*.
   * **Reject:** Mengubah status ke `REJECTED` dengan catatan wajib (`rejection_note`).

### Functional Requirements Kritis (Engineering Guardrails)
* **FR-01 (4-Tier Hybrid Routing):**
  * *Tier 0 (Deterministik, $0):* Perhitungan `lead_score`, validasi JSON (Zod/Pydantic), render PDF, injeksi link PDF, dan *state machine* Approval Gate.
  * *Tier 1 (Fast Worker):* `deepseek-flash` (Non-Thinking) + *Prefix Caching* untuk audit narasi & draf *outreach*.
  * *Tier 2 (Reasoning):* `deepseek-flash` (Thinking) untuk Orchestrator & pemetaan paket harga Solution Agent.
  * *Tier 3 (Fallback):* Auto-switch ke `Gemini 2.5 Flash-Lite` / `Gemini 3.8 Flash` jika DeepSeek mengalami `429`, `5xx`, atau *timeout* > 15 detik.
* **FR-02 (Strict Evidence Grounding):** Setiap masalah di `problems_json` wajib merujuk pada data aktual di `digital_signals_json`. Rentang harga dikunci oleh konfigurasi sistem `[TBD: tentukan rentang harga pasti per niche bersama tim]`.
* **FR-03 (Architectural Hard Lock):** Tool pengiriman *Sandbox Webhook* tidak boleh didaftarkan ke dalam daftar *tools* milik LLM Agent mana pun; hanya dapat dipicu melalui endpoint HTTP terautentikasi oleh aksi klik manusia.
* **FR-04 (Idempotency):** Aksi *Approve & Send* wajib menggunakan *optimistic locking* (`WHERE approval_status = 'PENDING_APPROVAL'`) untuk mencegah pengiriman ganda akibat *double-click*.

---

## 5. Non-Functional Requirements (NFR)

### Performa
* **Waktu Respons End-to-End:** Pemrosesan 1 *batch* demo (5 prospek) selesai dalam **< 45 detik** menggunakan eksekusi paralel (`Promise.allSettled`, maks. konkurensi 3).
* **Streaming UI:** Progres tiap agen wajib dikirim secara *real-time* via *Server-Sent Events (SSE)* atau *polling* ringan (< 1 detik) agar tidak terkena *serverless timeout* dan pengguna tidak melihat layar beku.
* **Efisiensi Biaya:** Estimasi biaya API tidak melebihi **Rp 500 per siklus** (10 prospek) pada tarif Peak WIB DeepSeek dengan target *cache hit rate* >= 60%.

### Keamanan & Kepatuhan
* **Proteksi Kunci API:** Seluruh API key LLM dan kredensial DB wajib disimpan di *environment variables* server (tidak pernah di-commit ke repositori publik GitHub).
* **Rate Limiting & Token Cap:** Maksimal 10 *agent run* per jam per IP + batas kuota token harian global `[TBD: tentukan batas token harian untuk masa penjurian]` agar saldo API aman dari serangan *bot*.
* **Privasi Data:** 100% data prospek menggunakan data sintetis/dummy.

### Reliabilitas
* **Self-Healing JSON:** Validasi ketat output LLM dengan Zod/Pydantic; jika format rusak, lakukan *auto-retry* maksimal 2 kali dengan menyertakan pesan error validasi.
* **Ketersediaan Demo:** Sistem dan tautan *deployment* wajib aktif 99% minimal hingga **30 Januari 2027** (Awarding Tech League 2026).

---

## 6. Metrik Keberhasilan & Risiko/Asumsi Utama

### Metrik Keberhasilan (Success Metrics)
| Kategori | Metrik | Target MVP |
| :--- | :--- | :--- |
| **Efisiensi Tugas** | Waktu dari input *prompt* hingga draf & PDF siap tinjau (5 prospek) | < 45 detik |
| **Kualitas & Otonomi** | Persentase *valid JSON tool calls* tanpa *crash* | >= 98% |
| **Keamanan HITL** | Pengiriman pesan eksternal tanpa klik *Approve* manusia | 0% (Mutlak) |
| **Efisiensi Biaya** | Biaya token rata-rata per 10 prospek (skenario Peak WIB) | <= Rp 450 |
| **Kesiapan Lomba** | Tingkat kelulusan *smoke test* mandiri multi-juri (isolasi sesi) | 100% |

### Risiko & Asumsi Utama
1. **Risiko: Tarif Peak 2x DeepSeek pada Jam Kerja WIB (08.00–11.00 & 13.00–17.00 WIB).**
   * *Mitigasi:* Kalkulasi unit ekonomi menggunakan tarif Peak, maksimalkan *Prefix Caching* (system prompt statis di awal), dan pindahkan *scoring* + render PDF ke Tier 0 ($0).
2. **Risiko: Latensi atau Downtime API DeepSeek saat Live Demo Final.**
   * *Mitigasi:* Implementasi *Circuit Breaker* otomatis ke Gemini Flash jika respons > 15 detik, serta menyiapkan video demonstrasi cadangan sesuai aturan lomba.
3. **Risiko: Crash Render PDF (OOM) di Hosting Gratis.**
   * *Mitigasi:* Hindari Headless Chrome/Puppeteer; gunakan library ringan (`@react-pdf/renderer` / `pdf-lib` di Node.js atau `ReportLab`/`WeasyPrint` di Python) `[TBD: putuskan stack backend final Node.js vs FastAPI]`.
4. **Asumsi Utama:** Pengguna (*solo freelancer*) lebih memilih menyetujui 5 penawaran berkualitas tinggi dengan Proposal PDF daripada mengirim 100 pesan generik otomatis. `[TBD: lakukan wawancara singkat ke 3–5 freelancer lokal untuk validasi asumsi ini sebelum penulisan Proposal Teknis]`.