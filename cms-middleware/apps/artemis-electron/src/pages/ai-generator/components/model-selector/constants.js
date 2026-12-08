// src/pages/ai-generator/components/model-selector/constants.js
import { Brain, Cpu, Sparkles, Settings, Zap, Globe, Crown, Shield } from 'lucide-react';

export const ICON_MAP = { Brain, Cpu, Sparkles, Settings, Zap, Globe, Crown, Shield };

export const PREDEFINED_MODELS = [
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'OpenAI',
    endpoint: 'https://api.openai.com/v1',
    icon: 'Brain',
  },
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'OpenAI',
    endpoint: 'https://api.openai.com/v1',
    icon: 'Zap',
  },
  {
    id: 'gpt-3.5-turbo',
    name: 'GPT-3.5 Turbo',
    provider: 'OpenAI',
    endpoint: 'https://api.openai.com/v1',
    icon: 'Cpu',
  },
  {
    id: 'claude-sonnet-4-20250514',
    name: 'Claude Sonnet 4',
    provider: 'Anthropic',
    endpoint: 'https://api.anthropic.com/v1',
    icon: 'Sparkles',
  },
  {
    id: 'claude-3-5-haiku-20241022',
    name: 'Claude 3.5 Haiku',
    provider: 'Anthropic',
    endpoint: 'https://api.anthropic.com/v1',
    icon: 'Zap',
  },
  {
    id: 'gemini-2.0-flash',
    name: 'Gemini 2.0 Flash',
    provider: 'Google',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta',
    icon: 'Globe',
  },
  {
    id: 'gemini-2.5-pro-preview-05-06',
    name: 'Gemini 2.5 Pro',
    provider: 'Google',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta',
    icon: 'Crown',
  },
  {
    id: 'deepseek-chat',
    name: 'DeepSeek Chat',
    provider: 'DeepSeek',
    endpoint: 'https://api.deepseek.com/v1',
    icon: 'Shield',
  },
  {
    id: 'moonshotai/Kimi-K2.6',
    name: 'Kimi K2.6',
    provider: 'Dahl Global',
    endpoint: 'https://inference.dahl.global/v1',
    icon: 'Globe',
  },
  {
    id: 'last',
    name: '9Router (Local)',
    provider: '9Router',
    endpoint: 'http://localhost:20128/v1',
    icon: 'Cpu',
  },
];

export const CUSTOM_MODELS_KEY = 'artemis_custom_models';
export const GLOBAL_API_KEY_KEY = 'artemis_global_api_key';
export const SELECTED_MODEL_ID_KEY = 'artemis_selected_model_id';
export const SYSTEM_PROMPT_KEY = 'artemis_system_prompt';
export const ADVANCED_SETTINGS_KEY = 'artemis_advanced_settings';

// src/pages/ai-generator/utils/prompts.js is the single source of truth
// for this contract (api.js falls back to it); re-export here keeps every
// existing import (SettingsModal textarea, useModelSettings) intact.
export { DEFAULT_SYSTEM_PROMPT } from '../../utils/prompts.js';
export const DEFAULT_ADVANCED_SETTINGS = {
  temperature: 0.7,
  maxTokens: 4096,
  topP: 1.0,
  frequencyPenalty: 0,
  presencePenalty: 0,
};
