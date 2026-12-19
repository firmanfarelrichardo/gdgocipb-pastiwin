# TemuinRekan — Sistem Operasi Multi-Agen B2B

> **Platform kolaborasi *Human-AI* berbasis *multi-agent* untuk pencarian, kualifikasi dinamis, personalisasi dokumen kerja sama, dan penawaran mitra B2B secara aman dengan *Batch Human Approval Gate*.**

[![Tech League 2026](https://img.shields.io/badge/Tech%20League%202026-Software%20Development-1D4ED8)](https://gdgocipb.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-047857.svg)](#9-license--acknowledgments)

- **Live Demo Aplikasi:** `[ISI_URL_VERCEL_FRONTEND]`
- **API Healthcheck:** `[ISI_URL_BACKEND_EXPRESS]/health`
- **Video Demonstrasi:** `[ISI_LINK_VIDEO_DEMO]`
- **Tim Pengembang:** `[NAMA_TIM]` — `[ASAL_INSTITUSI]`

---

## 1. Project Header & Ringkasan

**TemuinRekan** dikembangkan untuk menjawab tema **Tech League 2026: *Agentic Era: Human-AI Collaboration in the Digital Economy***. Aplikasi ini membantu pelaku bisnis B2B di Indonesia—mulai dari pemilik Apotek yang mencari Pabrik Obat/PBF di wilayahnya, pemilik F&B yang mencari *supplier* bahan baku, hingga *Solo Developer* yang mencari klien UMKM—untuk mengotomatisasi riset dan penawaran mitra tanpa kehilangan kendali manusia.

Alih-alih menggunakan satu *chatbot* pasif atau mesin *spam* otonom penuh, TemuinRekan menjalankan arsitektur **1 Mini CEO Orchestrator + 3 Core Specialist Agent** di atas satu **Central CRM**, di mana seluruh aksi pengiriman eksternal dikunci secara arsitektur hingga disetujui manusia (*Human-in-the-Loop*).

---

## 2. Key Features

- **1 Orchestrator + 3 Core Agent (*Tool Calling* Nyata):**
  - *Mini CEO Orchestrator:* Memecah perintah bisnis menjadi sub-tugas terstruktur dan menyusun **Dynamic Qualification Rubric** (total 100 poin + *hard filters*) sesuai syarat unik pengguna.
  - *Prospect & Auditor Agent:* Mengambil data bisnis resmi via **Google Places API (New)** (dengan *fallback* otomatis ke *Simulated Business Directory*) dan menilai kelayakan tiap kandidat disertai bukti kutipan (*evidence*).
  - *Document & Proposal Agent:* Menyiapkan dokumen kerja sama dalam **3 Mode**: (1) Unggah PDF jadi, (2) Unggah template `.docx` yang variabelnya (`{{nama_mitra}}`, dll.) diisi otomatis oleh AI per mitra, atau (3) Generate Proposal PDF bermerek bisnis dari nol.
  - *Outreach Agent:* Menyusun draf pesan penawaran personal dan memasukkannya ke antrean persetujuan.
- **Batch Human Approval Gate (*Architectural Hard Lock*):** Tidak ada pesan yang dapat dikirim oleh LLM secara sepihak. Pengguna dapat meninjau dokumen, mengedit pesan, menekan **Reject & Regenerate** (*feedback loop* revisi maks. 2x), atau mencentang beberapa mitra sekaligus untuk menekan **Approve & Kirim Terpilih** menuju *Sandbox Inbox*.
- **Live Execution Trace (SSE) & Replay Trace:** Menampilkan proses berpikir agen, rubrik dinamis, dan *payload* JSON *tool calling* secara *real-time*, dilengkapi mode *Replay Trace* tanpa memanggil LLM.
- **Multi-Provider BYOK (*Bring Your Own Key*) & Akses Penuh Seragam:** Mendukung kunci API bawaan sistem sekaligus opsi memasukkan API Key & model pilihan sendiri (OpenAI, Gemini, Anthropic, DeepSeek, OpenRouter) terenkripsi AES-256-GCM. Seluruh pengguna dan juri mendapat akses penuh yang sama ke semua fitur tanpa tier paket atau paywall.
- **Isolasi Sesi Multi-Juri:** Setiap sesi demo memiliki `workspace_id` terpisah lengkap dengan tombol **Reset Data Demo** 1 klik.

---

## 3. Tech Stack

| Lapisan | Teknologi & Library Utama |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons, `motion` |
| **Backend** | Node.js, Express, TypeScript, Server-Sent Events (SSE), Zod, Resend (opsional `test_email`) |
| **Database, Auth & Storage** | Supabase (PostgreSQL 7 tabel + RLS *deny-all*, Supabase Auth, Supabase Storage) |
| **AI & Multi-Provider Routing** | DeepSeek API (`deepseek-chat`, `deepseek-reasoner`), Fallback Google Gemini API (`gemini-2.5-flash`), Multi-Provider BYOK Adapter |
| **Data Bisnis B2B** | Google Places API (New) + *Caching* PostgreSQL + *Simulated Directory Fallback* |
| **Pemrosesan Dokumen** | `docxtemplater`, `pizzip` (Auto-fill `.docx`), `@react-pdf/renderer` (Proposal PDF), `pdf-parse` |
| **Deployment** | Vercel (Frontend React), Railway / Google Cloud Run (Backend Express) |

---

## 4. System Prerequisites

Pastikan perangkat lokal Anda telah terpasang:
- **Node.js** `>= 20.x`
- **npm** `>= 10.x` (atau **pnpm** `>= 9.x`)
- **Git**
- Akun **Supabase** (untuk PostgreSQL, Auth, dan Storage bucket)
- API Key **DeepSeek** dan/atau **Google Gemini** (serta **Google Places API (New)** opsional; sistem otomatis menggunakan *Simulated Directory* jika kunci Google Places tidak diisi)

---

## 5. Environment Variables

Buat berkas `.env` pada folder `apps/api` dan `apps/web` mengacu pada `.env.example` masing-masing. **Jangan pernah mengunggah berkas `.env` ke repositori publik.**

### Backend (`apps/api/.env`)
```env
PORT=4000
FRONTEND_ORIGIN=http://localhost:5173

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# AI Engine Default & Fallback
DEEPSEEK_API_KEY=your_deepseek_api_key
GEMINI_API_KEY=your_gemini_api_key

# Google Places API (New) - Opsional (otomatis fallback ke Simulated Directory jika kosong)
GOOGLE_PLACES_API_KEY=your_google_places_api_key

# Keamanan BYOK & Kuota
BYOK_ENCRYPTION_KEY=32_byte_hex_secret_key_for_aes_256_gcm
DAILY_COST_CAP_IDR=20000

# Email Uji Opsional (test_email via Resend - otomatis fallback ke Sandbox log jika kosong)
RESEND_API_KEY=
RESEND_FROM_EMAIL=TemuinRekan Sandbox <onboarding@resend.dev>
```

### Frontend (`apps/web/.env`)
```env
VITE_API_URL=http://localhost:4000
# Hanya untuk Supabase Auth jika diperlukan; seluruh akses tabel DB lewat Express API (RLS deny-all)
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

---

## 6. Getting Started

Ikuti langkah berikut untuk menjalankan proyek secara lokal:

```bash
# 1. Clone repositori
git clone https://github.com/[USERNAME_GITHUB]/temuinrekan.git
cd temuinrekan

# 2. Install seluruh dependensi monorepo
npm install

# 3. Salin file environment dan lengkapi nilainya
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# 4. Jalankan migrasi skema database pada Supabase SQL Editor
# (Salin dan jalankan skrip SQL dari docs/TECH_SPEC.md / supabase/schema.sql untuk membuat 7 tabel inti + RLS)

# 5. Jalankan backend dan frontend secara bersamaan
npm run dev
```

Setelah berjalan:
- Frontend dapat diakses di `http://localhost:5173`
- Backend API berjalan di `http://localhost:4000`

---

## 7. Usage Example

Berikut alur pengujian *end-to-end* untuk dua skenario B2B utama:

### Skenario A: Pemilik Apotek Mencari Pabrik Obat / PBF di Lampung
1. Masuk menggunakan tombol **Masuk sebagai Juri (1-Click)** di halaman utama.
2. Buka menu **Command Center** (`/command-center`), lalu pilih **Preset 1 (Apotek → Pabrik Obat Lampung)** atau ketik *prompt* bebas:
   > *"Cari 5 pabrik obat atau distributor PBF resmi yang masih aktif beroperasi di Lampung dengan rating minimal 4.0 dan memiliki kontak kantor untuk kerja sama suplai apotek."*
3. Pilih **Mode 2 (Unggah Template `.docx`)** dan unggah contoh template surat kerja sama (atau gunakan template bawaan), lalu klik **Jalankan Agen**.
4. Amati **Live Execution Trace** saat Orchestrator membentuk **Dynamic Qualification Rubric** (total 100 poin), mengaudit tiap bisnis, dan mengisi variabel template `.docx` untuk mitra yang lolos (`>= 65`).
5. Buka **Batch Human Approval Gate** (`/approvals`), tinjau dokumen dan draf pesan, centang mitra yang diinginkan, lalu klik **Approve & Kirim Terpilih**.
6. Verifikasi bukti pengiriman nyata pada halaman **Sandbox Inbox** (`/inbox`).

### Skenario B: *Solo Developer* Mencari Klien UMKM (Mode Generate Proposal PDF)
1. Di **Command Center**, pilih **Preset 3 (*Developer* → Klinik/UMKM)** dan pilih **Mode 3 (Generate Proposal PDF via AI)**.
2. Amati perubahan rubrik dinamis yang otomatis menyesuaikan kebutuhan digitalisasi UMKM, unduh Proposal PDF di **Documents Library** (`/documents`), lalu uji fitur **Reject & Regenerate** di `/approvals` untuk melihat agen merevisi draf berdasarkan catatan manusia.

---

## 8. Demo Credentials

Aplikasi dirancang agar dewan juri dapat langsung melakukan *smoke test* tanpa hambatan otorisasi:

- **Akses Tercepat (Direkomendasikan):** Klik tombol **Masuk sebagai Juri (1-Click)** pada halaman `/` atau `/login`. Sistem otomatis membuat `workspace_id` terisolasi berisi data contoh siap pakai.
- **Akun Demo Standar (Jika ingin menguji form login):**
  - **Email:** `juri.demo@temuinrekan.id`
  - **Password:** `TechLeague2026!`
- **Uji BYOK & Pengaturan Bisnis:** Buka menu **Workspace & BYOK Settings** (`/settings`) untuk mengatur profil bisnis, mengisi `test_email`, atau menguji API Key pribadi melalui tombol **Test Connection**.
- **Reset Data:** Klik tombol **Reset Data Demo** pada *Top Bar* kapan saja untuk mengembalikan kondisi awal *workspace* Anda.

---

## 9. License & Acknowledgments

### License
Proyek ini dilisensikan di bawah **MIT License** — lihat berkas [LICENSE](./LICENSE) untuk rincian lengkap.

### Acknowledgments & Open-Source Libraries
- Dikembangkan oleh tim **`[NAMA_TIM]`** untuk kompetisi **Tech League 2026 — Cabang Software Development** yang diselenggarakan oleh **Google Developer Group on Campus (GDGoC) IPB University**.
- Terima kasih kepada seluruh pengembang *open-source* di balik ekosistem **React**, **Vite**, **Express**, **Tailwind CSS**, **shadcn/ui**, **Supabase**, **Zod**, **`@react-pdf/renderer`**, **`docxtemplater`**, serta penyedia API **Google Places**, **Google Gemini**, dan **DeepSeek**.