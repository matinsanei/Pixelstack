// src/pages/ai-generator/components/model-selector/components/SettingsModal.jsx
import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Settings, X, Plus, Trash2, Key, AlertCircle, CheckCircle,
} from 'lucide-react';

export default function SettingsModal({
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
  allModels,
  customModels,
  showModelForm,
  modelForm,
  setModelForm,
  editingModelIndex,
  getIcon,
  openAddModel,
  openEditModel,
  deleteModel,
  handleSaveModel,
  handleSaveAllSettings,
  PREDEFINED_MODELS,
}) {
  if (!showSettings) return null;

  return createPortal(
    <AnimatePresence>
      {showSettings && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
            className="w-full max-w-2xl bg-[#0a0a0a] border border-purple-500/30 rounded-2xl p-6 shadow-2xl shadow-purple-500/20 max-h-[80vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Settings className="w-5 h-5 text-purple-400" />
                Settings
              </h3>
              <button
                onClick={() => setShowSettings(false)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5 text-white/60" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex mb-6 border-b border-white/10">
              <button
                onClick={() => setActiveTab('apikey')}
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
                  activeTab === 'apikey'
                    ? 'border-purple-500 text-purple-400'
                    : 'border-transparent text-white/50 hover:text-white/80'
                }`}
              >
                API Key
              </button>
              <button
                onClick={() => setActiveTab('models')}
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
                  activeTab === 'models'
                    ? 'border-purple-500 text-purple-400'
                    : 'border-transparent text-white/50 hover:text-white/80'
                }`}
              >
                Models
              </button>
            </div>

            {/* API Key Tab */}
            {activeTab === 'apikey' && (
              <div>
                <label className="block text-xs font-medium text-white/60 mb-1">
                  Global API Key
                </label>
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-white/30" />
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={e => {
                      setApiKeyInput(e.target.value);
                      setApiKeyError(false); // we can't set directly but we'll pass setApiKeyError from hook if needed; we'll adjust the hook to expose it
                    }}
                    placeholder="sk-..."
                    className={`flex-1 bg-white/5 border rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-purple-400/50 ${
                      apiKeyError ? 'border-red-500/50' : 'border-white/10'
                    }`}
                  />
                </div>
                {apiKeyError && (
                  <p className="text-red-400 text-xs mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> API Key is required
                  </p>
                )}
                {apiKeySaved && !apiKeyError && (
                  <p className="text-green-400 text-xs mt-1 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> API Key saved successfully
                  </p>
                )}
              </div>
            )}

            {/* Models Tab */}
            {activeTab === 'models' && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-semibold text-white/80">
                    Available Models
                  </h4>
                  <button
                    onClick={openAddModel}
                    className="p-1 rounded-lg bg-white/[0.03] border border-dashed border-white/10 text-white/50 hover:text-white hover:border-purple-400/30 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Predefined Models */}
                <div className="space-y-1 mb-4">
                  {PREDEFINED_MODELS.map(m => {
                    const Icon = getIcon(m.icon);
                    return (
                      <label
                        key={m.id}
                        className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                          selectedModelId === m.id
                            ? 'bg-purple-500/10 border border-purple-400/20'
                            : 'bg-white/[0.02] border border-transparent hover:bg-white/[0.04]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="model"
                          value={m.id}
                          checked={selectedModelId === m.id}
                          onChange={() => setSelectedModelId(m.id)}
                          className="sr-only"
                        />
                        <Icon className="w-4 h-4 text-purple-400" />
                        <div className="flex-1">
                          <p className="text-sm text-white/90">{m.name}</p>
                          <p className="text-[10px] text-white/40">{m.provider}</p>
                        </div>
                        <div
                          className={`w-3 h-3 rounded-full border-2 ${
                            selectedModelId === m.id
                              ? 'border-purple-400 bg-purple-400'
                              : 'border-white/20'
                          }`}
                        />
                      </label>
                    );
                  })}
                </div>

                {/* Custom Models */}
                {customModels.length > 0 && (
                  <div className="border-t border-white/10 pt-4 mb-4">
                    <h5 className="text-xs font-medium text-white/50 mb-2 uppercase tracking-wider">
                      Custom Models
                    </h5>
                    <div className="space-y-1">
                      {customModels.map((m, idx) => {
                        const Icon = getIcon(m.icon || 'Settings');
                        return (
                          <div key={m.id} className="group flex items-center gap-2">
                            <label
                              className={`flex-1 flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                                selectedModelId === m.id
                                  ? 'bg-purple-500/10 border border-purple-400/20'
                                  : 'bg-white/[0.02] border border-transparent hover:bg-white/[0.04]'
                              }`}
                            >
                              <input
                                type="radio"
                                name="model"
                                value={m.id}
                                checked={selectedModelId === m.id}
                                onChange={() => setSelectedModelId(m.id)}
                                className="sr-only"
                              />
                              <Icon className="w-4 h-4 text-purple-400" />
                              <div className="flex-1">
                                <p className="text-sm text-white/90">{m.name}</p>
                                <p className="text-[10px] text-white/40">{m.id}</p>
                              </div>
                              <div
                                className={`w-3 h-3 rounded-full border-2 ${
                                  selectedModelId === m.id
                                    ? 'border-purple-400 bg-purple-400'
                                    : 'border-white/20'
                                }`}
                              />
                            </label>
                            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1">
                              <button
                                onClick={() => openEditModel(idx)}
                                className="p-1 rounded text-white/40 hover:text-white hover:bg-white/10"
                              >
                                <Settings className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => deleteModel(idx)}
                                className="p-1 rounded text-white/40 hover:text-red-400 hover:bg-red-500/10"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Model Form */}
                {showModelForm && (
                  <div className="border-t border-white/10 pt-4 space-y-3">
                    <input
                      type="text"
                      value={modelForm.name}
                      onChange={e =>
                        setModelForm({ ...modelForm, name: e.target.value })
                      }
                      placeholder="Model Name *"
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-purple-400/50"
                    />
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <label className="block text-[10px] text-white/40 mb-1">
                          Model ID
                        </label>
                        <input
                          type="text"
                          value={modelForm.id}
                          onChange={e =>
                            setModelForm({ ...modelForm, id: e.target.value })
                          }
                          placeholder="gpt-4o"
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-purple-400/50 font-mono"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="block text-[10px] text-white/40 mb-1">
                          Provider
                        </label>
                        <input
                          type="text"
                          value={modelForm.provider}
                          onChange={e =>
                            setModelForm({
                              ...modelForm,
                              provider: e.target.value,
                            })
                          }
                          placeholder="OpenAI"
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-purple-400/50"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] text-white/40 mb-1">
                        Endpoint URL
                      </label>
                      <input
                        type="text"
                        value={modelForm.endpoint}
                        onChange={e =>
                          setModelForm({
                            ...modelForm,
                            endpoint: e.target.value,
                          })
                        }
                        placeholder="https://api.avalai.ir/v1"
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-purple-400/50 font-mono"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => {
                          setModelForm({
                            name: '',
                            id: '',
                            provider: '',
                            endpoint: '',
                          });
                          setEditingModelIndex(null);
                          setShowModelForm(false);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-white/60 hover:bg-white/5"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveModel}
                        disabled={
                          !modelForm.name.trim() || !modelForm.id.trim()
                        }
                        className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white font-medium text-xs hover:shadow-lg hover:shadow-purple-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {editingModelIndex !== null ? 'Update' : 'Save'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Save Settings Button */}
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 rounded-lg border border-white/10 text-white/60 hover:bg-white/5 transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveAllSettings}
                className="px-5 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white font-medium text-sm hover:shadow-lg hover:shadow-purple-500/20 transition-all"
              >
                Save Settings
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}