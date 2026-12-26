export const SERVICE_NAME = 'temuinrekan-api' as const;
export const DEFAULT_DAILY_COST_CAP_IDR = 20000;
export const MAX_CANDIDATES_PER_RUN = 5;

export const WORKSPACE_HEADER = 'X-Workspace-Id' as const;
export const WORKSPACE_STORAGE_KEY = 'temuinrekan_workspace_id' as const;

export const BYOK_PROVIDERS = [
  'deepseek',
  'openai',
  'gemini',
  'anthropic',
  'openrouter',
] as const;

export type ByokProviderId = (typeof BYOK_PROVIDERS)[number];

export interface ByokProviderMetadata {
  id: ByokProviderId;
  label: string;
  defaultReasoningModel: string;
  defaultFastModel: string;
  recommendedReasoningModels: readonly string[];
  recommendedFastModels: readonly string[];
  apiKeyPlaceholder: string;
}

export const BYOK_PROVIDER_CATALOG: Record<ByokProviderId, ByokProviderMetadata> = {
  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek',
    defaultReasoningModel: 'deepseek-reasoner',
    defaultFastModel: 'deepseek-chat',
    recommendedReasoningModels: ['deepseek-reasoner', 'deepseek-chat'],
    recommendedFastModels: ['deepseek-chat'],
    apiKeyPlaceholder: 'sk-...',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    defaultReasoningModel: 'gpt-4o',
    defaultFastModel: 'gpt-4o-mini',
    recommendedReasoningModels: ['gpt-4o', 'o3-mini', 'gpt-4.1'],
    recommendedFastModels: ['gpt-4o-mini', 'gpt-4.1-mini'],
    apiKeyPlaceholder: 'sk-proj-...',
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    defaultReasoningModel: 'gemini-3-flash-preview',
    defaultFastModel: 'gemini-3.1-flash-lite-preview',
    recommendedReasoningModels: [
      'gemini-3-flash-preview',
      'gemini-3.1-pro-preview',
      'gemini-3.1-flash-lite-preview',
    ],
    recommendedFastModels: ['gemini-3.1-flash-lite-preview', 'gemini-3-flash-preview'],
    apiKeyPlaceholder: 'AIza... / AQ...',
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic Claude',
    defaultReasoningModel: 'claude-3-7-sonnet-latest',
    defaultFastModel: 'claude-3-5-haiku-latest',
    recommendedReasoningModels: ['claude-3-7-sonnet-latest', 'claude-3-5-sonnet-latest'],
    recommendedFastModels: ['claude-3-5-haiku-latest'],
    apiKeyPlaceholder: 'sk-ant-...',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultReasoningModel: 'deepseek/deepseek-r1',
    defaultFastModel: 'openai/gpt-4o-mini',
    recommendedReasoningModels: [
      'deepseek/deepseek-r1',
      'anthropic/claude-3.7-sonnet',
      'openai/gpt-4o',
    ],
    recommendedFastModels: [
      'openai/gpt-4o-mini',
      'google/gemini-2.5-flash',
      'deepseek/deepseek-chat',
    ],
    apiKeyPlaceholder: 'sk-or-v1-...',
  },
};

export const SYSTEM_DEFAULT_MODELS = {
  reasoning: 'deepseek-reasoner',
  fast: 'deepseek-chat',
  fallback: 'gemini-3-flash-preview',
} as const;

export const DEFAULT_SCORE_THRESHOLD = 65;
export const MIN_SCORE_THRESHOLD = 50;
export const MAX_SCORE_THRESHOLD = 90;
export const MAX_PIPELINE_CONCURRENCY = 3;
export const MAX_UPLOAD_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_OUTREACH_REVISIONS = 2;

export const DEFAULT_DOCX_TEMPLATE_FILE = 'template_kerjasama_apotek.docx' as const;
export const DEFAULT_PDF_TEMPLATE_FILE = 'profil_apotek_contoh.pdf' as const;

export const DEFAULT_DOCX_PLACEHOLDERS = [
  'nama_mitra',
  'alamat_mitra',
  'alasan_kecocokan',
  'tanggal',
  'nama_pengirim',
] as const;

export const DEFAULT_AI_PROPOSAL_PRICE_RANGES = {
  Basic: { minIdr: 1_500_000, maxIdr: 3_500_000 },
  Pro: { minIdr: 4_000_000, maxIdr: 8_500_000 },
  Enterprise: { minIdr: 10_000_000, maxIdr: 25_000_000 },
} as const;

export type PhoneType = 'MOBILE_WA' | 'LANDLINE' | 'MISSING';

/**
 * Deteksi tipe nomor telepon Indonesia:
 * - MOBILE_WA: nomor seluler 08xx / 628xx / +628xx (9-15 digit) yang kompatibel dengan WhatsApp.
 * - LANDLINE: nomor telepon kabel kantor berawalan kode area (021, 022, 031, 0721, dll.) atau non-seluler.
 * - MISSING: kosong atau kurang dari 7 digit valid.
 */
export function detectPhoneType(phone: string | null | undefined): PhoneType {
  if (!phone) return 'MISSING';
  let digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return 'MISSING';

  if (digits.startsWith('0062')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('628') || digits.startsWith('08') || (digits.startsWith('8') && digits.length >= 9 && digits.length <= 13)) {
    const normalized = digits.startsWith('62')
      ? digits
      : digits.startsWith('0')
        ? `62${digits.slice(1)}`
        : `62${digits}`;
    if (normalized.length >= 10 && normalized.length <= 15) {
      return 'MOBILE_WA';
    }
  }
  return 'LANDLINE';
}

export interface DemoPreset {
  id: 'preset-apotek-pbf' | 'preset-kafe-kopi' | 'preset-dev-umkm';
  title: string;
  badge: string;
  goalPrompt: string;
  docMode: 'UPLOADED_PDF' | 'FILLED_DOCX' | 'AI_PDF';
  channel: 'WHATSAPP' | 'EMAIL';
  scoreThreshold: number;
  useDefaultTemplate: boolean;
  defaultFileName?: string;
  defaultPlaceholders?: readonly string[];
}

export const DEMO_PRESETS: readonly DemoPreset[] = [
  {
    id: 'preset-apotek-pbf',
    title: 'Apotek -> Pabrik Obat',
    badge: 'Mode .docx',
    goalPrompt:
      'Cari 5 pabrik obat atau distributor PBF resmi aktif di Lampung dengan rating minimal 4.0 dan memiliki kontak kantor untuk kerja sama suplai apotek.',
    docMode: 'FILLED_DOCX',
    channel: 'WHATSAPP',
    scoreThreshold: 65,
    useDefaultTemplate: true,
    defaultFileName: 'template_kerjasama_apotek.docx',
    defaultPlaceholders: [
      '{{nama_mitra}}',
      '{{alamat_mitra}}',
      '{{alasan_kecocokan}}',
      '{{tanggal}}',
      '{{nama_pengirim}}',
    ],
  },
  {
    id: 'preset-kafe-kopi',
    title: 'Kafe -> Supplier Kopi',
    badge: 'Mode PDF',
    goalPrompt:
      'Cari 5 roastery atau supplier biji kopi Arabika dan Robusta aktif di Bandar Lampung dengan rating baik serta nomor WhatsApp/telepon kantor.',
    docMode: 'UPLOADED_PDF',
    channel: 'WHATSAPP',
    scoreThreshold: 65,
    useDefaultTemplate: true,
    defaultFileName: 'profil_apotek_contoh.pdf',
  },
  {
    id: 'preset-dev-umkm',
    title: 'Developer -> Klinik/UMKM',
    badge: 'AI Proposal',
    goalPrompt:
      'Cari 5 klinik kesehatan atau UMKM aktif di Lampung yang belum memiliki website resmi atau membutuhkan sistem reservasi dan digitalisasi operasional.',
    docMode: 'AI_PDF',
    channel: 'EMAIL',
    scoreThreshold: 70,
    useDefaultTemplate: false,
  },
] as const;
