import { z } from 'zod';

export const BusinessRoleSchema = z.enum(['BUYER', 'SELLER', 'BOTH']);
export type BusinessRole = z.infer<typeof BusinessRoleSchema>;

export const CommunicationToneSchema = z.enum([
  'FORMAL',
  'PROFESIONAL_HANGAT',
  'RINGKAS_LANGSUNG',
]);
export type CommunicationTone = z.infer<typeof CommunicationToneSchema>;

const optionalLogoDataUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z
    .string()
    .max(400_000, 'Ukuran logo terlalu besar. Gunakan gambar PNG/JPG maks. 300 KB.')
    .refine(
      (val) => /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
      'Format logo harus berupa gambar PNG, JPG, atau WebP.',
    )
    .nullable()
    .optional()
    .default(null),
);

export const SearchFeedbackMemorySchema = z.object({
  id: z.string().min(1),
  lead_id: z.string().nullable().optional(),
  company_name: z.string().trim().min(1).max(160),
  rating: z.number().int().min(1).max(10),
  note: z.string().trim().min(3).max(400),
  created_at: z.string(),
});
export type SearchFeedbackMemory = z.infer<typeof SearchFeedbackMemorySchema>;

export const BusinessContextSchema = z.object({
  business_role: BusinessRoleSchema.default('BUYER'),
  business_summary: z.string().trim().max(1000).default(''),
  value_proposition: z.string().trim().max(800).default(''),
  operating_region: z.string().trim().max(200).default(''),
  ideal_partner_criteria: z.string().trim().max(800).default(''),
  budget_or_order_range: z.string().trim().max(300).default(''),
  communication_tone: CommunicationToneSchema.default('PROFESIONAL_HANGAT'),
  knowledge_facts: z.array(z.string().trim().min(1).max(300)).max(25).default([]),
  company_logo_data_url: optionalLogoDataUrl,
  search_feedback_memories: z.array(SearchFeedbackMemorySchema).max(50).default([]),
});
export type BusinessContext = z.infer<typeof BusinessContextSchema>;

export const ChatPersonaToneSchema = z.enum([
  'FORMAL',
  'RAMAH_PROFESIONAL',
  'SANTAI_RINGKAS',
]);
export type ChatPersonaTone = z.infer<typeof ChatPersonaToneSchema>;

export const ChatResponseLengthSchema = z.enum(['SINGKAT', 'SEDANG', 'DETAIL']);
export type ChatResponseLength = z.infer<typeof ChatResponseLengthSchema>;

export const ChatDefaultGoalSchema = z.enum([
  'JADWALKAN_MEETING',
  'JAWAB_PERTANYAAN',
  'TUTUP_DEAL',
  'FOLLOW_UP',
]);
export type ChatDefaultGoal = z.infer<typeof ChatDefaultGoalSchema>;

export const ChatPersonaConfigSchema = z.object({
  tone: ChatPersonaToneSchema.default('RAMAH_PROFESIONAL'),
  response_length: ChatResponseLengthSchema.default('SEDANG'),
  default_goal: ChatDefaultGoalSchema.default('JADWALKAN_MEETING'),
  custom_instructions: z.string().trim().max(1000).default(''),
  forbidden_rules: z.array(z.string().trim().min(1).max(300)).max(15).default([]),
});
export type ChatPersonaConfig = z.infer<typeof ChatPersonaConfigSchema>;

export const ChatPersonaExampleItemSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  customer_message: z.string(),
  ai_draft: z.string().nullable().optional(),
  user_final_reply: z.string(),
  learned_style_note: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  created_at: z.string(),
});
export type ChatPersonaExampleItem = z.infer<typeof ChatPersonaExampleItemSchema>;

export const DEFAULT_DEMO_BUSINESS_CONTEXT: BusinessContext = {
  business_role: 'BUYER',
  business_summary:
    'Apotek Sehat Lampung melayani pengadaan obat resep, obat generik, vitamin, dan alat kesehatan untuk masyarakat Bandar Lampung sejak 2019.',
  value_proposition:
    'Izin SIA & SIPA lengkap aktif, pembayaran tepat waktu, dan volume pemesanan rutin mingguan serta bulanan yang stabil.',
  operating_region: 'Bandar Lampung dan Provinsi Lampung',
  ideal_partner_criteria:
    'Pabrik farmasi atau Pedagang Besar Farmasi (PBF) resmi berstatus operasional aktif, rating minimal 4.0, dan memiliki kontak kantor jelas.',
  budget_or_order_range: 'Rp 15.000.000 - Rp 50.000.000 per bulan (termin 14-30 hari)',
  communication_tone: 'PROFESIONAL_HANGAT',
  knowledge_facts: [
    'Jam operasional apotek: Senin - Sabtu pukul 08.00 - 21.00 WIB.',
    'Legalitas lengkap: SIA, SIPA aktif, dan NPWP badan usaha siap dilampirkan.',
    'Kebutuhan utama: obat generik esensial, vitamin, dan alat kesehatan habis pakai.',
  ],
  company_logo_data_url: null,
  search_feedback_memories: [],
};

export const DEFAULT_DEMO_CHAT_PERSONA_CONFIG: ChatPersonaConfig = {
  tone: 'RAMAH_PROFESIONAL',
  response_length: 'SEDANG',
  default_goal: 'JADWALKAN_MEETING',
  custom_instructions:
    'Sapa lawan bicara dengan "Bapak/Ibu" atau "Tim", jawab to the point berdasarkan data apotek, dan akhiri dengan ajakan konfirmasi jadwal singkat.',
  forbidden_rules: [
    'Jangan menjanjikan nilai pembelian di atas Rp 50.000.000 tanpa persetujuan pemilik.',
    'Jangan mengarang izin atau promo yang tidak tercantum pada fakta perusahaan.',
  ],
};
