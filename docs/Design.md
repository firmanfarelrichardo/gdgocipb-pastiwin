# UI Design System & Guidelines: TemuinRekan (v1.1)

Dokumen ini merupakan **Single Source of Truth** untuk sistem desain, token visual, aturan tata letak, komponen, dan animasi pada aplikasi web **TemuinRekan** (React 18, Vite, Tailwind CSS, shadcn/ui, Lucide Icons, `motion`). Seluruh 14 halaman yang dikerjakan oleh 3 Fullstack Developer wajib mematuhi aturan di bawah ini agar produk terasa satu kesatuan yang rapi, profesional, dan siap penjurian **Tech League 2026**.

---

## 1. Filosofi Desain: *Editorial Calm Precision*

TemuinRekan memadukan kehangatan tata letak editorial modern (terinspirasi dari estetika *Reachable*) dengan ketajaman alat kerja B2B:

1. **Trust Over Hype (Single Light Theme Only):** Aplikasi ini **dikunci pada satu tema terang (*Single Light Theme*)**. **DILARANG** menambah *Dark Mode toggle* atau variasi tema gelap/neon ungu generik. Gunakan kanvas sage lembut (`#F5F9F4`), panel putih bersih (`#FFFFFF`), dan aksen hijau zamrud alami (`#2E7D5B`) untuk membangun rasa aman dan kredibilitas bisnis.
2. **Dual-Mode Visual Continuity:**
   * **Public & Showcase Mode** (`/`, `/login`, `/onboarding`): Lapang, menggunakan *ambient botanical glow*, *white radial dome*, tekstur *subtle noise grain* (`opacity: 0.05–0.06`), dan *headline* ekspresif dengan `Source Serif 4`.
   * **Workspace Precision Mode** (11 halaman di dalam `AppLayout`): Minim dekorasi latar agar fokus pada data CRM, rubrik audit, dokumen, dan persetujuan massal. Identitas visual tetap dijaga lewat warna permukaan, *hairline border* hangat, tipografi, dan *micro-interactions* yang sama.
3. **Human-Control Visibility:** Aksi krusial manusia (seperti tombol **Approve & Kirim Terpilih** atau **Masuk sebagai Juri**) selalu menjadi titik fokus kontras tertinggi di layar; aktivitas AI ditampilkan secara transparan, terstruktur, dan tidak mengganggu.

---

## 2. Sistem Warna & Token CSS

Seluruh warna memakai temperatur **hangat dan organik** (berbasis abu-abu arang hangat `#37352F` dan hijau sage, bukan hitam murni `#000000` atau biru dingin).

### A. Palet Warna Inti

| Peran Token | Nama Visual | Hex / RGBA | Penggunaan Utama |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | Soft Sage Base | `#F5F9F4` | Latar belakang utama halaman & area kerja aplikasi |
| `--bg-surface` | Pure Panel | `#FFFFFF` | Kartu (*Card*), tabel, modal, sidebar, dan panel detail |
| `--bg-surface-subtle` | Warm Mist | `#F8FAF7` | Header tabel, area input sekunder, hover baris tabel |
| `--bg-glass` | Frosted White | `rgba(255, 255, 255, 0.78)` | TopBar persisten, tombol sekunder melayang (`backdrop-blur-md`) |
| `--brand-primary` | Forest Route | `#2E7D5B` (`rgb(46,125,91)`) | CTA utama, indikator aktif, aksen *serif italic*, elemen fokus |
| `--brand-primary-hover` | Deep Forest | `#256B4C` | State hover CTA utama & tautan aktif |
| `--brand-tint` | Sage Tint | `#E6F1EB` | Latar badge aktif, item sidebar aktif, chip label AI |
| `--brand-highlight` | Mint Underline | `#CFE4D8` | Garis sorotan teks, border aktif halus, progress track |
| `--ink-primary` | Warm Charcoal | `#37352F` | Judul, teks utama, angka KPI |
| `--ink-secondary` | Graphite Warm | `#504E49` | Subjudul, label navigasi, teks isi sekunder |
| `--ink-muted` | Stone Muted | `#6B6A65` | *Helper text*, *placeholder*, *timestamp*, metadata |
| `--border-hairline` | Warm Hairline | `rgba(55, 53, 47, 0.08)` | Garis batas standar kartu, sidebar, divider, popover |
| `--border-control` | Control Edge | `rgba(55, 53, 47, 0.14)` | Garis batas *input*, *select*, tombol sekunder |

### B. Palet Ambient (Khusus Halaman Publik `/`, `/login`, `/onboarding`)
Gunakan blob blur lembut (`filter: blur(80px)`, `opacity: 0.16–0.18`) di belakang *white radial dome*:
* **Blob 1:** `#B5D98C` (Meadow Green)
* **Blob 2:** `#8CC5A6` (Seafoam Sage)
* **Blob 3:** `#C6E4F1` (Soft Sky)
* **Blob 4:** `#EEF5E2` (Pale Leaf)

### C. Palet Semantik (Status CRM, Approval, Run & Sumber Data)
Gunakan latar pastel rendah saturasi dengan teks kontras tinggi (rasio kontras minimal WCAG AA `>= 4.5:1`):

| Token Semantik | Background | Text Color | Border Opsional | Pemetaan Status TemuinRekan |
| :--- | :--- | :--- | :--- | :--- |
| **Route (Success)** | `#DBEDDB` | `#1C6B3A` | `#BFE0C5` | `QUALIFIED`, `COMPLETED`, `SENT`, `DOC_READY`, Skor `>= score_threshold` (default `>= 65`) |
| **Caution (Warning)** | `#FBF3DB` | `#7A5A12` | `#EFE0B0` | `PENDING_APPROVAL`, `PARTIAL_SUCCESS`, `SIMULATED_FALLBACK`, Skor `score_threshold - 15` s.d. `score_threshold - 1` (default `50-64`) |
| **Danger (Error)** | `#FBE9E7` | `#9E2A2B` | `#F4C7C3` | `DISQUALIFIED`, `REJECTED`, `FAILED`, Skor `< score_threshold - 15` (default `< 50`), Error `401`/`429` |
| **Info (Active/Tech)** | `#E3F2F9` | `#1D5B79` | `#C3E0EE` | `RUNNING`, `CONTACTED`, `BYOK`, `GOOGLE_PLACES`, `AI_PDF` |
| **Plain (Neutral)** | `#EFEFED` | `#4B4A47` | `#DFDFDC` | `NEW`, `SYSTEM`, `CUSTOM_INPUT`, `UPLOADED_PDF`, `FILLED_DOCX` |

### D. Mapping Token CSS untuk Tailwind & shadcn/ui (`apps/web/src/index.css`)

```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..600;1,8..60,400..600&display=swap');

:root {
  /* Core Surfaces */
  --background: 108 33% 97%;           /* #F5F9F4 */
  --foreground: 45 8% 20%;             /* #37352F */
  --card: 0 0% 100%;                   /* #FFFFFF */
  --card-foreground: 45 8% 20%;        /* #37352F */
  --popover: 0 0% 100%;
  --popover-foreground: 45 8% 20%;

  /* Brand & Interactive */
  --primary: 154 46% 34%;              /* #2E7D5B */
  --primary-foreground: 0 0% 100%;
  --secondary: 147 32% 93%;            /* #E6F1EB */
  --secondary-foreground: 153 49% 28%; /* #256B4C */
  --muted: 110 20% 94%;
  --muted-foreground: 48 3% 41%;       /* #6B6A65 */
  --accent: 147 32% 93%;               /* #E6F1EB */
  --accent-foreground: 153 49% 28%;    /* #256B4C */

  /* Destructive & Borders */
  --destructive: 359 58% 39%;          /* #9E2A2B */
  --destructive-foreground: 0 0% 100%;
  --border: 45 8% 89%;                 /* Mendekati rgba(55,53,47,0.09) */
  --input: 45 8% 85%;
  --ring: 154 46% 34%;                 /* #2E7D5B */
  --radius: 0.75rem;                   /* 12px default */

  /* Custom Design Tokens */
  --brand-rgb: 46, 125, 91;
  --brand-hover: #256B4C;
  --brand-highlight: #CFE4D8;
  --font-serif: "Source Serif 4", ui-serif, Georgia, serif;
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
}
```

---

## 3. Sistem Tipografi

Menggunakan kombinasi 3 jenis huruf dengan pembagian peran yang ketat agar antarmuka terasa editorial sekaligus presisi untuk data B2B.

| Keluarga Huruf | Kelas Utility | Peran & Batasan Penggunaan |
| :--- | :--- | :--- |
| **`Source Serif 4`** | `font-serif` | **Hanya** untuk Hero H1 (`/`), judul seksi besar Landing Page, dan judul halaman utama (*Page Title* H1) bila ingin aksen editorial. **Dilarang** dipakai untuk paragraf panjang, tombol, label form, atau isi tabel. |
| **`Inter`** | `font-sans` | **Default global** untuk seluruh UI: navigasi, tombol, label, isi kartu, tabel CRM, modal, draf pesan, dan paragraf. Wajib mengaktifkan `-webkit-font-smoothing: antialiased`. |
| **`JetBrains Mono`** | `font-mono` | **Khusus data teknis & terukur:** skor kualifikasi (`82/100`), bobot rubrik (`35 pts`), `workspace_id`, `run_id`, estimasi biaya (`Rp 215,50`), durasi (`28.4s`), variabel `{{placeholder}}`, *masked API key*, dan payload JSON *Live Trace*. Wajib gunakan `tabular-nums` agar angka sejajar vertikal. |

### Skala Tipografi Standar

| Level | Font | Ukuran (Desktop / Mobile) | Weight | Line-Height | Tracking |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hero Display** (`/`) | `Source Serif 4` | `64px–80px` / `40px` | `400` (+ `italic` hijau untuk frasa kunci) | `1.06` | `-0.03em` |
| **Page Title (H1 App)** | `Source Serif 4` atau `Inter` | `28px–32px` / `24px` | `600` (Inter) / `500` (Serif) | `1.2` | `-0.02em` |
| **Section Heading (H2)** | `Inter` | `18px–20px` | `600` | `1.3` | `-0.015em` |
| **Card Title (H3)** | `Inter` | `15px–16px` | `600` | `1.35` | `-0.01em` |
| **Body Default** | `Inter` | `14px` (`15px` untuk bacaan draf) | `400` | `1.6` | `0` |
| **UI Control / Label** | `Inter` | `13.5px–14px` | `500` | `1.2` | `0` |
| **Kicker / Eyebrow** | `Inter` | `11px–12px` (`UPPERCASE`) | `600` | `1.2` | `+0.12em` |
| **Mono Data / Badge** | `JetBrains Mono` | `11.5px–12.5px` | `500` | `1.4` | `0` |

> **Aturan Aksen Editorial:** Pada *Hero Display* atau judul utama, beri penekanan pada maksimal 2–3 kata kunci dengan `italic text-[#2E7D5B]` dan garis latar lembut (`#CFE4D8`). Jangan memberi *italic* pada seluruh kalimat.

---

## 4. Geometri, Permukaan, Border & Elevasi

Tampilan yang rapi berasal dari konsistensi *border-radius*, garis tepi yang tipis, dan bayangan yang sangat terkendali.

### A. Hirarki Border Radius (*Nested Radius Rule*)
Radius elemen di dalam harus lebih kecil dari kontainer luarnya (`inner_radius = outer_radius - padding`):

* **Status Tag & Chip Mikro:** `6px` (`rounded-md`)
* **Tombol Default, Input, Select, Item Sidebar:** `10px` (`rounded-[10px]`)
* **Kartu Standar, Popover, Tooltip, CTA Hero:** `12px` (`rounded-xl`)
* **Panel Utama, Modal Dialog, Kartu Fitur Utama:** `16px` (`rounded-2xl`)
* **Tile Ikon Utama (*Brand Beacon*):** `18px` (`rounded-[18px]`)
* **Pill Status / Indicator / Avatar:** `9999px` (`rounded-full`)

### B. Sistem Border & Elevasi (Shadow)
Gunakan **border tipis sebagai pemisah utama**, dan **shadow berwarna hijau-arang ultra-halus** hanya untuk elemen yang melayang atau interaktif:

1. **Level 0 — Flat Canvas:** Latar `#F5F9F4`, tanpa shadow.
2. **Level 1 — Surface Card (Default di Dashboard/CRM):**
   * `background: #FFFFFF`
   * `border: 1px solid rgba(55, 53, 47, 0.08)`
   * `box-shadow: 0 1px 2px rgba(30, 40, 35, 0.04)`
3. **Level 2 — Interactive / Elevated Card & Popover:**
   * `border: 1px solid rgba(55, 53, 47, 0.10)`
   * `box-shadow: 0 14px 30px -14px rgba(30, 40, 35, 0.14), 0 2px 6px -2px rgba(30, 40, 35, 0.05)`
4. **Level 3 — Primary Action Glow (Tombol Utama & Beacon):**
   * `box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 10px 24px -10px rgba(46, 125, 91, 0.65)`
   * Saat hover: `transform: translateY(-1px)` dan shadow melebar halus.

---

## 5. Layout, Spacing & Responsivitas

### A. Skala Spacing (Base 4px / 8px)
* **Jarak antar ikon & label tombol:** `8px` (`gap-2`)
* **Padding dalam kartu standar:** `20px` (`p-5`) atau `24px` (`p-6`) pada desktop, `16px` (`p-4`) pada mobile.
* **Jarak antar kartu dalam grid:** `16px` (`gap-4`) atau `20px` (`gap-5`).
* **Jarak antar seksi halaman:** `24px–32px` (`space-y-6` / `space-y-8`) di dalam App; `80px–112px` di Landing Page.

### B. Anatomi Shell Aplikasi (`AppLayout`)
* **Sidebar Kiri (Desktop `>= 1024px`):** Lebar tetap `248px`, latar `#FFFFFF` (atau `#FAFDF9`) dengan `border-r border-[rgba(55,53,47,0.08)]`. Pada mobile/tablet (`< 1024px`), otomatis berubah menjadi `Sheet` (*drawer*) yang dipicu dari TopBar.
  * Terbagi rapi ke dalam **4 grup navigasi** berlabel *kicker* `11px uppercase tracking-wider text-muted-foreground`.
  * Item aktif memakai latar `--brand-tint` (`#E6F1EB`), teks `--brand-primary-hover` (`#256B4C`), *font-medium*, dan ikon berwarna `#2E7D5B`.
* **TopBar Persisten:** Tinggi `60px`, `sticky top-0 z-30`, latar *frosted glass* `bg-[#F5F9F4]/85 backdrop-blur-md border-b border-[rgba(55,53,47,0.08)]`. Memuat *breadcrumb*/judul halaman di kiri serta indikator `workspace_id`, badge `System AI / BYOK`, dan tombol **Reset Data Demo** di kanan.
* **Area Konten Utama:** `max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6`.

### C. Pola Layout Halaman Operasional
* **Dashboard & Overview:** Baris atas kartu KPI (grid `grid-cols-2 lg:grid-cols-5 gap-4`), diikuti area konten 2 kolom proporsi `2:1` pada desktop.
* **Split-Screen Workspace** (untuk `/command-center` & `/approvals`): Grid `grid-cols-1 lg:grid-cols-12 gap-6` (misalnya `5:7` atau `4:8`) dengan panel kiri *scrollable* dan panel kanan *sticky* pada desktop agar pengguna bisa meninjau/mengedit sambil melihat daftar antrean.
* **Halaman Tabel & Direktori** (`/leads`, `/runs`, `/documents`): Filter bar ringkas di atas kartu tunggal berisi tabel ber-`overflow-x-auto`.

### D. Guardrail Anti-Overflow (Wajib di Semua 14 Halaman)
1. Uji pada 4 lebar layar: `375px` (mobile), `768px` (tablet), `1280px` (laptop), dan `1440px` (desktop).
2. Wajib tambahkan `min-w-0` pada setiap anak langsung *flex/grid* yang berisi teks panjang, URL, atau blok kode JSON.
3. Setiap tabel wajib dibungkus `<div className="w-full overflow-x-auto">`.
4. String teknis panjang (`workspace_id`, URL dokumen, JSON *trace*) wajib menggunakan `truncate` atau `break-all` / `overflow-x-auto`.

---

## 6. Standar Komponen Inti (Berbasis shadcn/ui)

Jangan membuat komponen form/dialog/tombol mentah dari nol. Kustomisasi komponen di `apps/web/src/components/ui/` mengikuti aturan berikut:

### A. Tombol (*Buttons*)
* **Primary (`pri`):** Latar `#2E7D5B`, teks putih, *inner top highlight*, tinggi default `40px` (`h-10`), `rounded-[10px]`, `font-medium`. Gunakan **maksimal 1 tombol Primary per area pandang** agar hierarki aksi tetap jelas.
* **Secondary / Glass:** Latar `rgba(255,255,255,0.85)`, border `rgba(55,53,47,0.12)`, teks `#37352F`, hover `#FFFFFF`.
* **Ghost:** Transparan, hover `#E6F1EB`/60%, untuk aksi sekunder di toolbar atau baris tabel.
* **Destructive Outline (Reject / Reset):** Latar `#FFFFFF` atau `#FBE9E7`/40%, teks `#9E2A2B`, border `#F4C7C3`—hindari merah solid mencolok kecuali di tombol konfirmasi akhir modal bahaya.

### B. Input, Textarea & Form Controls
* Tinggi input standar `40px` (`h-10`), `rounded-[10px]`, latar `#FFFFFF`, border `rgba(55,53,47,0.14)`.
* **Focus State:** `border-[#2E7D5B]` + ring lembut `ring-4 ring-[#2E7D5B]/15` (ganti outline biru standar browser).
* Label selalu di atas input (`text-[13px] font-medium text-[#37352F] mb-1.5`), dengan *helper text* `12px text-[#6B6A65]`.

### C. Tabel Data (CRM & Riwayat)
* Header tabel memakai latar `#F8FAF7`, teks `12px font-semibold uppercase tracking-wide text-[#6B6A65]`, tinggi baris `42px`.
* Baris data tinggi minimal `52px` (cukup ruang bernapas), border bawah `rgba(55,53,47,0.06)`, hover `bg-[#F5F9F4]/70`.
* Kolom angka (Skor, Biaya, Durasi) wajib rata kanan (`text-right font-mono tabular-nums`).

### D. Komponen Khusus Domain AI TemuinRekan
* **Kicker / Live Pulse Indicator:** Titik hijau `6px` dengan *outer halo* `box-shadow: 0 0 0 4px rgba(46,125,91,0.16)` untuk menandakan agen aktif (`RUNNING`) atau sistem *online*.
* **Status & Score Badges (`StatusBadge`, `ScoreBadge`):** Tinggi `22px–24px`, `px-2`, `rounded-[6px]`, `text-xs font-medium`, tanpa huruf kapital penuh berlebihan jika teks panjang. Untuk `ScoreBadge`, tampilkan angka `font-mono` (misal `86/100`) disertai warna semantik sesuai ambang kelulusan.
* **Dynamic Rubric & Evidence Cards (`RubricCard`):** Tampilkan bobot tiap kriteria sebagai *pill monospace* (`35 pts`) + *progress bar* hijau lembut (`#CFE4D8` track, `#2E7D5B` fill). Kutipan bukti (`evidence`) dari Google Places ditampilkan dalam blok *blockquote* halus (`bg-[#F8FAF7] border-l-2 border-[#2E7D5B] px-3 py-2 text-[13px] text-[#504E49]`).
* **Live Execution Trace (`TracePanel`):** Gunakan format *vertical timeline* dengan garis vertikal tipis (`1px rgba(55,53,47,0.10)`), ikon status per langkah, dan *collapsible JSON viewer* berlatar `#F8FAF7` (bukan terminal hitam pekat yang bertabrakan dengan tema terang).
* **State Wajib (`LoadingSkeleton`, `EmptyState`, `ErrorAlert`):**
  * *Loading:* Gunakan `Skeleton` bernada sage lembut (`bg-[#E9EFE8] animate-pulse`) yang meniru bentuk kartu/tabel asli.
  * *Empty:* Ikon Lucide berbingkai kotak `48px rounded-2xl bg-[#E6F1EB] text-[#2E7D5B]`, 1 kalimat penjelas ringkas, dan 1 tombol CTA aksi berikutnya.
  * *Error:* Kartu berbatas lembut `#F4C7C3` latar `#FBE9E7`/50% dengan tombol pemulihan kontekstual (**Kembali ke System AI** untuk `401 BYOK_INVALID_KEY`, **Buka Replay Trace** untuk `429 RATE_LIMIT_EXCEEDED`).

---

## 7. Sistem Motion & Micro-Interactions

Library animasi resmi proyek adalah **`motion` (`motion/react`)** yang dipadukan dengan CSS transitions ringan. **Dilarang** memasang library animasi tambahan lain (seperti GSAP, Anime.js, atau Lottie) agar bundle tetap ramping. Animasi berfungsi memberi **umpan balik kausal** (menunjukkan proses berpikir agen, konfirmasi klik, dan alur data), bukan hiasan yang memperlambat kerja pengguna.

### A. Kurva & Durasi Standar
* **Hover & State Change Cepat:** `150ms–200ms`, `ease-out` (warna tombol, opacity tautan, border input).
* **Interactive Lift / Button Spring:** `300ms`, `cubic-bezier(0.3, 1.5, 0.5, 1)` (efek tekan/angkat halus pada tombol CTA dan *checkbox* batch).
* **Panel & Card Entrance:** `350ms–450ms`, `cubic-bezier(0.2, 0.7, 0.2, 1)` (`opacity: 0 -> 1`, `translateY: 12px -> 0`).
* **Spring Pop (Event SSE Baru, Badge Counter, Toast):** `motion` spring `{ stiffness: 400, damping: 24 }` — ideal saat kartu Rubrik Dinamis atau hasil *tool call* baru muncul di *Live Execution Trace*.

### B. Kapan Boleh vs Dilarang Beranimasi
* **Direkomendasikan:**
  * *Stagger reveal* ringan pada hero Landing Page dan daftar item SSE Trace yang masuk satu per satu.
  * Animasi *highlight underline* pada frasa utama Landing Page.
  * Transisi halus pada *floating batch action bar* saat pengguna mencentang draf di `/approvals`.
  * *Pulse* lembut pada indikator status `RUNNING`.
* **Dilarang:**
  * Animasi masuk berulang yang menunda akses klik di halaman operasional (*Dashboard*, *CRM*, *Approvals*).
  * *Bounce*, *spin*, atau *glow* terus-menerus pada tombol CTA di dalam aplikasi.
  * Transisi properti yang memicu *layout reflow* berat (`width`, `height`, `top/left`) — prioritaskan hanya `transform` dan `opacity`.

### C. Aksesibilitas Gerak
Wajib menghormati preferensi sistem pengguna di `index.css`:
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

---

## 8. Aturan Kerapian, Ikonografi & Anti-Pola (*Do's & Don'ts*)

### Ikonografi (Lucide Icons)
* Gunakan **hanya `lucide-react`** di seluruh aplikasi (jangan campur dengan emoji pada tombol, judul menu, atau header kartu).
* Ukuran baku: `16px` (`w-4 h-4`) di dalam tombol/sidebar/badge, `18px–20px` di header kartu, `strokeWidth={1.75}` agar terasa tipis, modern, dan selaras dengan garis tepi UI.

### Checklist Kerapian Sebelum PR/Merge
* **Do:**
  * Selalu pakai warna dari token CSS / variabel Tailwind yang terdaftar di Bagian 2.
  * Sisakan ruang kosong (*whitespace*) yang cukup; jangan memaksa lebih dari 3–4 metrik dalam satu kartu kecil.
  * Tampilkan angka dengan format Indonesia yang konsisten (`Rp 215,50`, `4,7 ★`, `85/100`) menggunakan `font-mono tabular-nums`.
  * Pastikan seluruh modal dan *dropdown* dapat ditutup dengan tombol `Escape` dan bisa dinavigasi dengan `Tab`.
* **Don't (Larangan UI & Scope):**
  * **Jangan** menambahkan *Dark Mode toggle*, kelas `dark:`, atau tema warna alternatif (dikunci pada Single Light Theme).
  * **Jangan** menambah halaman di luar 14 route pada [PRD.md](./PRD.md), kartu/seksi harga paket aplikasi, simulasi checkout/billing, editor WYSIWYG `.docx`/PDF, papan Kanban *drag-and-drop*, library grafik berat, atau pengalih bahasa (i18n).
  * **Jangan** menggunakan gradasi warna-warni neon (ungu-biru-pink) pada tombol, kartu, atau teks.
  * **Jangan** menumpuk *shadow* tebal berwarna abu-abu gelap (`shadow-xl` default Tailwind) pada kartu statis.
  * **Jangan** membuat *style* badge status sendiri di tiap halaman; selalu impor dari `StatusBadge.tsx` dan `ScoreBadge.tsx`.
  * **Jangan** mencantumkan statistik palsu atau testimoni fiktif pada Landing Page.