// src/pages/ai-generator/components/model-selector/hooks/useModelSettings.js
import { useState, useEffect } from 'react';
import {
  CUSTOM_MODELS_KEY,
  GLOBAL_API_KEY_KEY,
  SELECTED_MODEL_ID_KEY,
  SYSTEM_PROMPT_KEY,
  ADVANCED_SETTINGS_KEY,
  ICON_MAP,
  DEFAULT_SYSTEM_PROMPT,
  DEFAULT_ADVANCED_SETTINGS,
} from '../constants.js';
import { resolveProviderKind, currentProjectId } from '../../../utils/api.js';
import { Settings } from 'lucide-react';

const ARTEMIS_API = import.meta.env.VITE_API_URL || '';

const KIND_DISPLAY = { openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google' };
const KIND_ICON = { openai: 'Brain', anthropic: 'Sparkles', google: 'Globe' };
const KIND_DEFAULT_ENDPOINT = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  google: 'https://generativelanguage.googleapis.com/v1beta',
};

async function fetchProviderStatus() {
  const res = await fetch(`${ARTEMIS_API}/api/ai/providers?projectId=${encodeURIComponent(currentProjectId())}`);
  if (!res.ok) throw new Error('Gateway unreachable');
  const data = await res.json();
  return data.providers || [];
}

export function useModelSettings(selectedModel, setSelectedModel) {
  const [customModels, setCustomModels] = useState(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_MODELS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  // One-time migration: drop any legacy browser-stored key (never sent anywhere).
  // Keys now live encrypted on the server (BYOK vault) — see Settings > API Key.
  useEffect(() => {
    try {
      if (localStorage.getItem(GLOBAL_API_KEY_KEY)) {
        localStorage.removeItem(GLOBAL_API_KEY_KEY);
      }
    } catch {}
  }, []);

  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState('apikey');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiKeyError, setApiKeyError] = useState(false);
  const [apiKeySaved, setApiKeySaved] = useState(false);
  const [apiKeyProvider, setApiKeyProvider] = useState('openai');
  const [providerStatus, setProviderStatus] = useState([]);
  const [statusLoading, setStatusLoading] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [selectedModelId, setSelectedModelId] = useState(selectedModel?.id || '');
  const [modelForm, setModelForm] = useState({
    name: '',
    id: '',
    provider: '',
    endpoint: 'https://api.openai.com/v1',
  });
  const [editingModelIndex, setEditingModelIndex] = useState(null);
  const [showModelForm, setShowModelForm] = useState(false);

  // Offered catalog: ONLY what we provide (server-side, admin-curated).
  // No mock entries — empty until the server answers.
  const [offered, setOffered] = useState([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${ARTEMIS_API}/api/ai/models`);
        const data = await res.json().catch(() => ({}));
        const rows = Array.isArray(data.models) ? data.models : [];
        if (!alive) return;
        setOffered(rows.map((r) => ({
          id: r.id,
          name: r.name,
          provider: KIND_DISPLAY[r.provider] || r.provider,
          providerKind: r.provider,
          endpoint: r.endpoint || KIND_DEFAULT_ENDPOINT[r.provider] || 'https://api.openai.com/v1',
          model: r.model,
          icon: KIND_ICON[r.provider] || 'Cpu',
        })));
      } catch {
        if (alive) setOffered([]);
      }
    })();
    return () => { alive = false; };
  }, []);

  const [systemPrompt, setSystemPrompt] = useState(() => {
    try { return localStorage.getItem(SYSTEM_PROMPT_KEY) || DEFAULT_SYSTEM_PROMPT; }
    catch { return DEFAULT_SYSTEM_PROMPT; }
  });

  const [advancedSettings, setAdvancedSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(ADVANCED_SETTINGS_KEY);
      return saved ? { ...DEFAULT_ADVANCED_SETTINGS, ...JSON.parse(saved) } : DEFAULT_ADVANCED_SETTINGS;
    } catch { return DEFAULT_ADVANCED_SETTINGS; }
  });

  useEffect(() => {
    localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(customModels));
  }, [customModels]);

  useEffect(() => {
    if (!selectedModel?.id && offered.length > 0) {
      const savedId = localStorage.getItem(SELECTED_MODEL_ID_KEY) || offered[0]?.id;
      const fullModel = buildModelFromId(savedId);
      if (fullModel?.id) setSelectedModel(fullModel);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offered]);

  const buildModelFromId = (id) => {
    const predefined = offered.find(m => m.id === id);
    if (predefined) return { ...predefined };
    const custom = customModels.find(m => m.id === id);
    if (custom) return { ...custom };
    return {
      id,
      name: id,
      provider: '',
      endpoint: 'https://api.openai.com/v1',
      icon: 'Settings',
    };
  };

  const allModels = [
    ...offered,
    ...customModels.filter(cm => !offered.some(dm => dm.id === cm.id)),
  ];

  const getIcon = (iconName) => {
    const IconComp = ICON_MAP[iconName];
    return IconComp || Settings;
  };

  const refreshProviderStatus = async () => {
    setStatusLoading(true);
    try {
      setProviderStatus(await fetchProviderStatus());
    } catch {
      setProviderStatus([]);
    } finally {
      setStatusLoading(false);
    }
  };

  const openSettings = () => {
    setApiKeyInput('');
    setApiKeyError(false);
    setApiKeySaved(false);
    setSaveError('');
    const pool = [...offered, ...customModels];
    const current = pool.find(m => m.id === (selectedModel?.id || selectedModelId));
    setApiKeyProvider(resolveProviderKind(current || { endpoint: '' }));
    setSelectedModelId(selectedModel?.id || '');
    setActiveTab('apikey');
    setShowSettings(true);
    refreshProviderStatus();
  };

  const handleSaveServerKey = async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setApiKeyError(true);
      return;
    }
    setSavingKey(true);
    setSaveError('');
    try {
      // Endpoint-scoped slot: DeepSeek/Kimi/OpenRouter each hold their own
      // key even though they share the 'openai' provider kind.
      const pool = [...offered, ...customModels];
      const current = pool.find((m) => m.id === selectedModelId);
      const res = await fetch(`${ARTEMIS_API}/api/ai/keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: currentProjectId(),
          provider: apiKeyProvider,
          apiKey: trimmed,
          baseUrl: current?.endpoint || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setApiKeyInput('');
      setApiKeySaved(true);
      setApiKeyError(false);
      await refreshProviderStatus();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSavingKey(false);
    }
  };

  const handleDeleteServerKey = async (provider, baseUrl) => {
    try {
      const params = new URLSearchParams({ projectId: currentProjectId() });
      if (baseUrl) params.set('baseUrl', baseUrl);
      await fetch(`${ARTEMIS_API}/api/ai/keys/${provider}?${params.toString()}`, {
        method: 'DELETE',
      });
      await refreshProviderStatus();
    } catch {}
  };

  const handleSaveAllSettings = () => {
    localStorage.setItem(SELECTED_MODEL_ID_KEY, selectedModelId);
    const fullModel = buildModelFromId(selectedModelId);
    setSelectedModel(fullModel);

    localStorage.setItem(SYSTEM_PROMPT_KEY, systemPrompt);
    localStorage.setItem(ADVANCED_SETTINGS_KEY, JSON.stringify(advancedSettings));

    setShowSettings(false);
  };

  const openAddModel = () => {
    setModelForm({ name: '', id: '', provider: '', endpoint: 'https://api.openai.com/v1' });
    setEditingModelIndex(null);
    setShowModelForm(true);
    setActiveTab('models');
  };

  const openEditModel = (index) => {
    const m = customModels[index];
    setModelForm({
      name: m.name,
      id: m.id,
      provider: m.provider || '',
      endpoint: m.endpoint || 'https://api.openai.com/v1',
    });
    setEditingModelIndex(index);
    setShowModelForm(true);
    setActiveTab('models');
  };

  const deleteModel = (index) => {
    const updated = customModels.filter((_, i) => i !== index);
    if (selectedModel?.id === customModels[index].id) {
      setSelectedModelId(offered[0]?.id || '');
    }
    setCustomModels(updated);
  };

  const handleSaveModel = () => {
    if (!modelForm.name.trim() || !modelForm.id.trim()) return;
    const newModel = {
      id: modelForm.id.trim(),
      name: modelForm.name.trim(),
      provider: modelForm.provider.trim() || 'Custom',
      endpoint: modelForm.endpoint.trim() || 'https://api.openai.com/v1',
      icon: 'Settings',
    };
    let updated;
    if (editingModelIndex !== null) {
      updated = customModels.map((m, i) =>
        i === editingModelIndex ? newModel : m
      );
    } else {
      updated = [...customModels, newModel];
    }
    setCustomModels(updated);
    setSelectedModelId(newModel.id);
    setModelForm({ name: '', id: '', provider: '', endpoint: 'https://api.openai.com/v1' });
    setEditingModelIndex(null);
    setShowModelForm(false);
  };

  return {
    customModels,
    showSettings,
    setShowSettings,
    activeTab,
    setActiveTab,
    apiKeyInput,
    setApiKeyInput,
    apiKeyError,
    apiKeySaved,
    apiKeyProvider,
    setApiKeyProvider,
    providerStatus,
    statusLoading,
    savingKey,
    saveError,
    refreshProviderStatus,
    handleSaveServerKey,
    handleDeleteServerKey,
    selectedModelId,
    setSelectedModelId,
    modelForm,
    setModelForm,
    editingModelIndex,
    showModelForm,
    systemPrompt,
    setSystemPrompt,
    advancedSettings,
    setAdvancedSettings,
    allModels,
    currentModelName: selectedModel?.name || 'Select Model',
    CurrentIcon: getIcon(selectedModel?.icon || 'Settings'),
    getIcon,
    openSettings,
    handleSaveAllSettings,
    openAddModel,
    openEditModel,
    deleteModel,
    handleSaveModel,
    PREDEFINED_MODELS: offered,
  };
}
