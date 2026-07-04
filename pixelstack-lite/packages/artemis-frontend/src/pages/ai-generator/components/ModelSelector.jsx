// src/pages/ai-generator/components/ModelSelector.jsx
import React from 'react';
import { Settings } from 'lucide-react'; // برای CurrentIcon fallback
import { useModelSettings } from './model-selector/hooks/useModelSettings.js';
import SettingsModal from './model-selector/components/SettingsModal.jsx';

export default function ModelSelector({ selectedModel, setSelectedModel }) {
  const {
    showSettings,
    setShowSettings,
    activeTab,
    setActiveTab,
    apiKeyInput,
    setApiKeyInput,
    apiKeyError,
    setApiKeyError,
    apiKeySaved,
    selectedModelId,
    setSelectedModelId,
    allModels,
    customModels,
    showModelForm,
    setShowModelForm,
    modelForm,
    setModelForm,
    editingModelIndex,
    setEditingModelIndex,
    currentModelName,
    CurrentIcon,
    getIcon,
    openSettings,
    handleSaveAllSettings,
    openAddModel,
    openEditModel,
    deleteModel,
    handleSaveModel,
    PREDEFINED_MODELS,
  } = useModelSettings(selectedModel, setSelectedModel);

  return (
    <>
      <button
        onClick={openSettings}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/10 text-white/80 hover:bg-white/[0.06] transition-all text-sm"
      >
        <CurrentIcon className="w-4 h-4 text-purple-400" />
        <span className="max-w-[100px] truncate">{currentModelName}</span>
        <Settings className="w-3.5 h-3.5 text-white/40" />
      </button>

      <SettingsModal
        showSettings={showSettings}
        setShowSettings={setShowSettings}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        apiKeyInput={apiKeyInput}
        setApiKeyInput={setApiKeyInput}
        apiKeyError={apiKeyError}
        setApiKeyError={setApiKeyError}
        apiKeySaved={apiKeySaved}
        selectedModelId={selectedModelId}
        setSelectedModelId={setSelectedModelId}
        allModels={allModels}
        customModels={customModels}
        showModelForm={showModelForm}
        setShowModelForm={setShowModelForm}
        modelForm={modelForm}
        setModelForm={setModelForm}
        editingModelIndex={editingModelIndex}
        setEditingModelIndex={setEditingModelIndex}
        getIcon={getIcon}
        openAddModel={openAddModel}
        openEditModel={openEditModel}
        deleteModel={deleteModel}
        handleSaveModel={handleSaveModel}
        handleSaveAllSettings={handleSaveAllSettings}
        PREDEFINED_MODELS={PREDEFINED_MODELS}
      />
    </>
  );
}