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
    defaultReasoningModel: 'gemini-2.5-pro',
    defaultFastModel: 'gemini-2.5-flash',
    recommendedReasoningModels: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    recommendedFastModels: ['gemini-2.5-flash'],
    apiKeyPlaceholder: 'AIza...',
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
  fallback: 'gemini-2.5-flash',
} as const;
