// src/pages/ai-generator/components/model-selector/hooks/useModelSettings.js
import { useState, useEffect } from 'react';
import {
  PREDEFINED_MODELS,
  CUSTOM_MODELS_KEY,
  GLOBAL_API_KEY_KEY,
  SELECTED_MODEL_ID_KEY,
  SYSTEM_PROMPT_KEY,
  ADVANCED_SETTINGS_KEY,
  ICON_MAP,
  DEFAULT_SYSTEM_PROMPT,
  DEFAULT_ADVANCED_SETTINGS,
} from '../constants.js';
import { Settings } from 'lucide-react';

export function useModelSettings(selectedModel, setSelectedModel) {
  const [globalApiKey, setGlobalApiKey] = useState(() => {
    try { return localStorage.getItem(GLOBAL_API_KEY_KEY) || ''; }
    catch { return ''; }
  });

  const [customModels, setCustomModels] = useState(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_MODELS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState('apikey');
  const [apiKeyInput, setApiKeyInput] = useState(globalApiKey);
  const [apiKeyError, setApiKeyError] = useState(false);
  const [apiKeySaved, setApiKeySaved] = useState(!!globalApiKey);
  const [selectedModelId, setSelectedModelId] = useState(selectedModel?.id || '');
  const [modelForm, setModelForm] = useState({
    name: '',
    id: '',
    provider: '',
    endpoint: 'https://api.avalai.ir/v1',
  });
  const [editingModelIndex, setEditingModelIndex] = useState(null);
  const [showModelForm, setShowModelForm] = useState(false);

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
    if (!selectedModel?.id) {
      const savedId =
        localStorage.getItem(SELECTED_MODEL_ID_KEY) || PREDEFINED_MODELS[0]?.id;
      const fullModel = buildModelFromId(savedId);
      setSelectedModel(fullModel);
    }
  }, []);

  const buildModelFromId = (id) => {
    const predefined = PREDEFINED_MODELS.find(m => m.id === id);
    if (predefined)
      return {
        ...predefined,
        apiKey: globalApiKey || localStorage.getItem(GLOBAL_API_KEY_KEY) || '',
      };
    const custom = customModels.find(m => m.id === id);
    if (custom)
      return {
        ...custom,
        apiKey: globalApiKey || localStorage.getItem(GLOBAL_API_KEY_KEY) || '',
      };
    return {
      id,
      name: id,
      provider: '',
      endpoint: 'https://api.avalai.ir/v1',
      icon: 'Settings',
      apiKey: '',
    };
  };

  const allModels = [
    ...PREDEFINED_MODELS,
    ...customModels.filter(cm => !PREDEFINED_MODELS.some(dm => dm.id === cm.id)),
  ];

  const getIcon = (iconName) => {
    const IconComp = ICON_MAP[iconName];
    return IconComp || Settings;
  };

  const openSettings = () => {
    const storedKey = localStorage.getItem(GLOBAL_API_KEY_KEY) || '';
    setApiKeyInput(storedKey);
    setApiKeyError(false);
    setApiKeySaved(!!storedKey);
    setSelectedModelId(selectedModel?.id || '');
    setActiveTab('apikey');
    setShowSettings(true);
  };

  const handleSaveAllSettings = () => {
    if (!apiKeyInput.trim()) {
      setApiKeyError(true);
      return;
    }

    const trimmedKey = apiKeyInput.trim();
    localStorage.setItem(GLOBAL_API_KEY_KEY, trimmedKey);
    setGlobalApiKey(trimmedKey);
    setApiKeySaved(true);
    setApiKeyError(false);

    localStorage.setItem(SELECTED_MODEL_ID_KEY, selectedModelId);
    const fullModel = buildModelFromId(selectedModelId);
    setSelectedModel({ ...fullModel, apiKey: trimmedKey });

    localStorage.setItem(SYSTEM_PROMPT_KEY, systemPrompt);
    localStorage.setItem(ADVANCED_SETTINGS_KEY, JSON.stringify(advancedSettings));

    setShowSettings(false);
  };

  const openAddModel = () => {
    setModelForm({ name: '', id: '', provider: '', endpoint: 'https://api.avalai.ir/v1' });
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
      endpoint: m.endpoint || 'https://api.avalai.ir/v1',
    });
    setEditingModelIndex(index);
    setShowModelForm(true);
    setActiveTab('models');
  };

  const deleteModel = (index) => {
    const updated = customModels.filter((_, i) => i !== index);
    if (selectedModel?.id === customModels[index].id) {
      setSelectedModelId(PREDEFINED_MODELS[0]?.id || '');
    }
    setCustomModels(updated);
  };

  const handleSaveModel = () => {
    if (!modelForm.name.trim() || !modelForm.id.trim()) return;
    const newModel = {
      id: modelForm.id.trim(),
      name: modelForm.name.trim(),
      provider: modelForm.provider.trim() || 'Custom',
      endpoint: modelForm.endpoint.trim() || 'https://api.avalai.ir/v1',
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
    setModelForm({ name: '', id: '', provider: '', endpoint: 'https://api.avalai.ir/v1' });
    setEditingModelIndex(null);
    setShowModelForm(false);
  };

  return {
    globalApiKey,
    customModels,
    showSettings,
    setShowSettings,
    activeTab,
    setActiveTab,
    apiKeyInput,
    setApiKeyInput,
    apiKeyError,
    apiKeySaved,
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
    PREDEFINED_MODELS,
  };
}
