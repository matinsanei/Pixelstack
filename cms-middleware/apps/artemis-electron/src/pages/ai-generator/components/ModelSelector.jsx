// src/pages/ai-generator/components/ModelSelector.jsx
import React from 'react';
import { Settings } from 'lucide-react';
import { useModelSettings } from './model-selector/hooks/useModelSettings.js';
import SettingsModal from './model-selector/components/SettingsModal.jsx';

export default function ModelSelector({ selectedModel, setSelectedModel, compact }) {
  const {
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
    allModels,
    customModels,
    showModelForm,
    setShowModelForm,
    modelForm,
    setModelForm,
    editingModelIndex,
    setEditingModelIndex,
    systemPrompt,
    setSystemPrompt,
    advancedSettings,
    setAdvancedSettings,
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
        className={`flex items-center gap-1.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-white/70 hover:bg-white/[0.08] transition-all shrink-0 min-h-[40px] ${
          compact ? 'px-2.5 py-2 text-xs' : 'gap-2 px-3 py-1.5 text-sm'
        }`}
      >
      {compact ? (
        <>
          <CurrentIcon className="w-4 h-4 text-white/70 shrink-0" />
          <span className="max-w-[110px] truncate">{currentModelName}</span>
        </>
      ) : (
          <>
            <CurrentIcon className="w-4 h-4 text-white/50" />
            <span className="max-w-[100px] truncate">{currentModelName}</span>
            <Settings className="w-3.5 h-3.5 text-white/40" />
          </>
        )}
      </button>

      <SettingsModal
        showSettings={showSettings}
        setShowSettings={setShowSettings}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        apiKeyInput={apiKeyInput}
        setApiKeyInput={setApiKeyInput}
        apiKeyError={apiKeyError}
        apiKeySaved={apiKeySaved}
        apiKeyProvider={apiKeyProvider}
        setApiKeyProvider={setApiKeyProvider}
        providerStatus={providerStatus}
        statusLoading={statusLoading}
        savingKey={savingKey}
        saveError={saveError}
        refreshProviderStatus={refreshProviderStatus}
        handleSaveServerKey={handleSaveServerKey}
        handleDeleteServerKey={handleDeleteServerKey}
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
        systemPrompt={systemPrompt}
        setSystemPrompt={setSystemPrompt}
        advancedSettings={advancedSettings}
        setAdvancedSettings={setAdvancedSettings}
      />
    </>
  );
}
