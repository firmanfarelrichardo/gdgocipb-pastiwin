# Panduan Aset Visual & Brand TemuinRekan

Katalog ini mendokumentasikan seluruh aset logo, ikon fitur, ilustrasi editorial, tekstur, dan diagram arsitektur **TemuinRekan** (*Editorial Calm Precision*, Single Light Theme `#F5F9F4` + `#2E7D5B` + `#37352F`). Seluruh aset disiapkan agar dapat langsung dipakai di aplikasi web (`apps/web`), Proposal PDF React-PDF, README, Proposal Teknis, dan Poster Karya Tech League 2026.

---

## 1. Logo Sistem Tunggal (`public/assets/brand/logo.svg` & `<BrandLogo />`)

**Konsep Visual (1 Logo Konsisten di Semua Halaman, Tanpa Teks):** Satu berkas logo tunggal berbentuk medali bundar putih (`#FFFFFF`, garis tepi `#CFE4D8`) berisi emblem dua mitra dalam palet tetap sistem (`#2E7D5B` *Forest Route* + `#162A22` *Deep Forest*). Karena mandiri terhadap latar, warnanya identik 100% pada halaman terang (`#F5F9F4`/`#FFFFFF`), rail gelap (`#162A22`), footer, dokumen, maupun favicon browser.

| Berkas | Dimensi | Penggunaan Utama |
| :--- | :--- | :--- |
| `brand/logo.svg` | `64x64` (SVG) | Logo tunggal resmi untuk seluruh halaman, sidebar gelap, footer, dokumen, poster, dan favicon |

**Pemakaian di React:**
```tsx
import { BrandLogo } from '@/components/brand';

<BrandLogo size="sm" />
<BrandLogo size="md" />
```

---

## 2. 16 Ikon Fitur Duotone Khusus (`public/assets/icons/` & `<FeatureIcon />`)

Seluruh ikon dibangun di grid `32x32` dengan garis utama `#37352F` (`strokeWidth=1.75`), bidang latar sage `#E6F1EB` / `#CFE4D8`, dan aksen fokus `#2E7D5B`. Kontrol UI kecil (menu, close, loader, chevron) tetap menggunakan `lucide-react`.

### A. 4 Agen Multi-Agen (`AGENT_SPEC.md`)
| Nama Token | Berkas SVG | Makna Domain |
| :--- | :--- | :--- |
| `agent-orchestrator` | `icons/agent-orchestrator.svg` | Mini CEO Orchestrator: dekomposisi prompt menjadi sub-tugas & rubrik 100 poin |
| `agent-auditor` | `icons/agent-auditor.svg` | Prospect & Auditor Agent: audit bisnis berbasis bukti kutipan (`evidence`) |
| `agent-document` | `icons/agent-document.svg` | Document & Proposal Agent: penyusunan berkas kerja sama bersegel merek |
| `agent-outreach` | `icons/agent-outreach.svg` | Outreach & Reviser Agent: penyiapan draf pesan dengan siklus revisi maks. 2x |

### B. 3 Mode Dokumen Kerja Sama (`PRD.md` Bagian 4B)
| Nama Token | Berkas SVG | Makna Domain |
| :--- | :--- | :--- |
| `doc-uploaded-pdf` | `icons/doc-uploaded-pdf.svg` | Mode 1 (`UPLOADED_PDF`): unggah PDF jadi + ekstraksi teks deterministik Tier 0 |
| `doc-filled-docx` | `icons/doc-filled-docx.svg` | Mode 2 (`FILLED_DOCX`): pengisian otomatis variabel `{{placeholder}}` pada `.docx` |
| `doc-ai-pdf` | `icons/doc-ai-pdf.svg` | Mode 3 (`AI_PDF`): pembuatan Proposal PDF bermerek berisi 3 paket layanan |

### C. 9 Fitur & Guardrail Platform
| Nama Token | Berkas SVG | Makna Domain |
| :--- | :--- | :--- |
| `feature-command-center` | `icons/feature-command-center.svg` | Command Center: input prompt, 3 preset demo, dan slider ambang skor |
| `feature-dynamic-rubric` | `icons/feature-dynamic-rubric.svg` | Dynamic Qualification Rubric: bobot 100 poin dengan garis ambang kelulusan |
| `feature-live-trace` | `icons/feature-live-trace.svg` | Live Execution Trace (SSE) & Replay Trace tanpa memanggil LLM |
| `feature-central-crm` | `icons/feature-central-crm.svg` | Central CRM Directory: direktori calon mitra B2B & ekspor CSV/JSON |
| `feature-approval-gate` | `icons/feature-approval-gate.svg` | Batch Human Approval Gate (FR-03 Hard Lock & FR-04 Optimistic Locking) |
| `feature-sandbox-inbox` | `icons/feature-sandbox-inbox.svg` | Sandbox Inbox & Delivery Logs: log JSON aman, `wa.me`, dan `test_email` |
| `feature-byok-vault` | `icons/feature-byok-vault.svg` | Multi-Provider BYOK: penyimpanan kunci API 5 provider terenkripsi AES-256-GCM |
| `feature-judge-isolation` | `icons/feature-judge-isolation.svg` | Isolasi Sesi Multi-Juri (FR-05): workspace terpisah + Reset Data Demo 1 klik |
| `feature-google-places` | `icons/feature-google-places.svg` | Google Places API (New) + Cache 24 jam + Simulated Directory Fallback |

---

## 3. Ilustrasi Editorial, Diagram & Tekstur

| Berkas | Dimensi | Penggunaan & Catatan |
| :--- | :--- | :--- |
| `visuals/og-banner.jpg` | `1344x756` (16:9) | Open Graph / Twitter preview (`index.html`), banner README & cover slide |
| `visuals/hero-editorial-workflow.jpg` | `1152x864` (4:3) | Visual alur 3 tahap di Landing Page (`#alur-agen`): riset lokasi, dokumen, segel persetujuan |
| `visuals/empty-state-workspace.jpg` | `1152x864` (4:3) | Ilustrasi empty state yang tenang pada `/dashboard`, `/leads`, `/documents`, `/runs` |
| `visuals/poster-key-visual.jpg` | `864x1152` (3:4) | Key visual vertikal beresolusi tinggi untuk Poster Karya Tech League 2026 |
| `diagrams/multi-agent-architecture.svg` | `960x340` (SVG) | Diagram arsitektur 1 Orchestrator + 3 Agent + Hard Lock FR-03 untuk Proposal Teknis & Poster |
| `textures/paper-grain.svg` | `240x240` (SVG) | Tekstur kertas halus (`opacity: 0.05`) khusus Public & Showcase Mode (`.editorial-grain`) |

**Konstanta Impor Aman (`width`, `height`, `alt` sudah terikat):**
```tsx
import { BRAND_VISUAL_ASSETS, FeatureIcon } from '@/components/brand';
```
