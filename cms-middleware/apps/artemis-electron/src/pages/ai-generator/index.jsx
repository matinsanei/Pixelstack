// src/pages/ai-generator/index.jsx
import React, { useRef, useCallback, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Sparkles, Trash2, PanelLeft, PanelRight, Rocket } from 'lucide-react';
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels';
import { Virtuoso } from 'react-virtuoso';
import DrawingModal from './components/DrawingModal';
import ChatMessage from './components/ChatMessage';
import InputArea from './components/InputArea';
import CodeSandbox from './components/CodeSandbox/index';
import ModelSelector from './components/ModelSelector';
import HistorySidebar from './components/HistorySidebar';
import DisplaySettings from './components/DisplaySettings';
import { useAIChat } from './hooks/useAIChat';
import { useDrawing } from './hooks/useDrawing';
import { useSandbox } from './hooks/useSandbox';
import { deploySession, writeFile, createSession } from './utils/api';

const DEFAULT_MODEL = {
  id: 'gpt-4o',
  name: 'GPT-4o',
  provider: 'OpenAI',
  endpoint: 'https://api.avalai.ir/v1',
  apiKey: '',
};

const DEFAULT_DISPLAY = {
  direction: 'ltr',
  fontFamily: '',
  fontSize: '16px',
};

const FILES_STORAGE_KEY = 'artemis-generated-files';

export default function AiGenerator() {
  const {
    sessions,
    activeSessionId,
    activeSession,
    messages,
    input,
    setInput,
    sendMessage,
    isTyping,
    deployToken,
    serverSessionId,
    newSession,
    loadSession,
    deleteSession,
    clearHistory,
  } = useAIChat();

  const { isDrawingOpen, openDrawing, closeDrawing } = useDrawing();
  const { generatedCode, updateSandbox, clearSandbox } = useSandbox();

  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODEL);
  const [displaySettings, setDisplaySettings] = useState(DEFAULT_DISPLAY);
  const [isDeploying, setIsDeploying] = useState(false);

  // مقداردهی اولیه از localStorage
  const [generatedFiles, setGeneratedFiles] = useState(() => {
    try {
      const saved = localStorage.getItem(FILES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const virtuosoRef = useRef(null);

  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(true);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);

  const { defaultLayout, onLayoutChange } = useDefaultLayout({
    groupId: 'ai-generator-layout',
    storage: localStorage,
  });

  // ذخیره‌سازی خودکار فایل‌ها در localStorage
  useEffect(() => {
    localStorage.setItem(FILES_STORAGE_KEY, JSON.stringify(generatedFiles));
  }, [generatedFiles]);

  // همگام‌سازی generatedCode با اولین فایل (در صورت وجود فایل‌ها)
  useEffect(() => {
    if (generatedFiles.length > 0) {
      const firstFileContent = generatedFiles[0].content;
      if (generatedCode !== firstFileContent) {
        updateSandbox(firstFileContent);
      }
    }
  }, [generatedFiles]);

  const handleSend = useCallback((e) => {
    e.preventDefault();
    if (!input.trim()) return;

    sendMessage(input, 'text', selectedModel).then((response) => {
      if (response?.files) {
        setGeneratedFiles(response.files);
        if (response.files.length > 0) {
          updateSandbox(response.files[0].content);
        }
      } else if (response?.code) {
        setGeneratedFiles([]);
        updateSandbox(response.code);
      }
    });
  }, [input, selectedModel, sendMessage, updateSandbox]);

  const handleImageUpload = useCallback((e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      sendMessage(ev.target.result, 'image', selectedModel).then((response) => {
        if (response?.files) {
          setGeneratedFiles(response.files);
          if (response.files.length > 0) {
            updateSandbox(response.files[0].content);
          }
        } else if (response?.code) {
          setGeneratedFiles([]);
          updateSandbox(response.code);
        }
      });
    };
    reader.readAsDataURL(file);
  }, [selectedModel, sendMessage, updateSandbox]);

  const handleDrawingSave = useCallback((dataUrl) => {
    sendMessage(dataUrl, 'image', selectedModel).then((response) => {
      if (response?.files) {
        setGeneratedFiles(response.files);
        if (response.files.length > 0) {
          updateSandbox(response.files[0].content);
        }
      } else if (response?.code) {
        setGeneratedFiles([]);
        updateSandbox(response.code);
      }
    });
  }, [selectedModel, sendMessage, updateSandbox]);

  const handleDeploy = useCallback(async () => {
    // ۱. اگر session وجود ندارد، یکی بساز
    let finalSessionId = serverSessionId;
    let finalDeployToken = deployToken;

    if (!finalSessionId || !finalDeployToken) {
      try {
        const { session } = await createSession();
        finalSessionId = session.id;
        finalDeployToken = session.deployToken;
      } catch (err) {
        alert(`❌ Failed to create session: ${err.message}`);
        return;
      }
    }

    if (generatedFiles.length === 0 && !generatedCode) {
      alert('No files generated yet. Generate a component first.');
      return;
    }

    setIsDeploying(true);
    try {
      // اگر فقط یک کامپوننت داریم، آن را به عنوان Component.tsx بفرست
      if (generatedFiles.length === 0 && generatedCode) {
        await writeFile(finalSessionId, 'Component.tsx', generatedCode);
      } else {
        for (const file of generatedFiles) {
          await writeFile(finalSessionId, file.path || file.name, file.content);
        }
      }

      const result = await deploySession(
        finalSessionId,
        finalDeployToken,
        activeSession?.title || 'AI Plugin'
      );

      alert(`✅ Plugin deployed successfully!\nID: ${result.manifest.id}\n\nView at: /api/publish/component/${result.manifest.id}`);
    } catch (err) {
      alert(`❌ Deploy failed: ${err.message}`);
    } finally {
      setIsDeploying(false);
    }
  }, [serverSessionId, deployToken, generatedFiles, generatedCode, activeSession]);

  const handleClear = () => {
    clearHistory();
    clearSandbox();
    setGeneratedFiles([]);
    localStorage.removeItem(FILES_STORAGE_KEY);
  };

  return (
    <div className="h-full relative overflow-hidden">
      {/* Ambient Orbs */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-purple-600/20 to-blue-600/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-purple-500/20 to-blue-500/20 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="relative z-10 mx-auto px-2 sm:px-2 lg:px-3 pt-2 h-[calc(100vh-4.5rem)] flex flex-col">
        <div className="flex-1 min-h-0">
          <Group orientation="horizontal" defaultLayout={defaultLayout} onLayoutChange={onLayoutChange}>
            {/* Left Sidebar: History (conditional) */}
            {isLeftPanelOpen && (
              <>
                <Panel defaultSize="15%" minSize="15%" maxSize="40%">
                  <div className="h-full">
                    <HistorySidebar
                      sessions={sessions}
                      activeSessionId={activeSessionId}
                      onSelect={loadSession}
                      onNewChat={newSession}
                      onDelete={deleteSession}
                    />
                  </div>
                </Panel>
                <Separator className="w-1 bg-purple-500/20 hover:bg-purple-500/40 transition-colors rounded-full cursor-col-resize m-1" />
              </>
            )}

            {/* Center: Chat */}
            <Panel defaultSize={isLeftPanelOpen && isRightPanelOpen ? "55%" : isLeftPanelOpen || isRightPanelOpen ? "70%" : "100%"} minSize="26%">
              <div className="h-full flex flex-col min-h-0">
                <div className="flex-1 bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl flex flex-col min-h-0 overflow-hidden">
                  {/* Toolbar */}
                  <div className="flex items-center gap-2 px-4 py-1.5 border-b border-purple-500/20 bg-white/[0.01] backdrop-blur-xl shrink-0">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <div className="w-6 h-6 bg-white/[0.03] border border-purple-500/30 rounded-lg flex items-center justify-center">
                        <Brain className="w-4 h-4 text-purple-400" />
                      </div>
                      <h1 className="text-sm font-bold text-white flex items-center gap-1.5 truncate">
                        AI Studio
                        <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                      </h1>
                    </div>
                    <ModelSelector selectedModel={selectedModel} setSelectedModel={setSelectedModel} />
                    <DisplaySettings settings={displaySettings} onSettingsChange={setDisplaySettings} />
                    
                    {/* Deploy Button – always visible */}
                    <button
                      onClick={handleDeploy}
                      disabled={isDeploying}
                      className={`px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-500 to-blue-500 text-white text-xs font-semibold hover:from-purple-400 hover:to-blue-400 transition-all flex items-center gap-1.5 shadow-lg shadow-purple-500/20 ${
                        isDeploying ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                      title="Deploy plugin to live site"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      {isDeploying ? 'Deploying...' : 'Deploy'}
                    </button>

                    {/* Toggle Left Panel */}
                    <button
                      onClick={() => setIsLeftPanelOpen(!isLeftPanelOpen)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        isLeftPanelOpen
                          ? 'bg-purple-500/20 border-purple-400/30 text-purple-300'
                          : 'bg-white/[0.03] border-white/10 text-white/40 hover:text-white/70'
                      }`}
                      title={isLeftPanelOpen ? 'Hide History' : 'Show History'}
                    >
                      <PanelLeft className="w-4 h-4" />
                    </button>

                    {/* Toggle Right Panel */}
                    <button
                      onClick={() => setIsRightPanelOpen(!isRightPanelOpen)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        isRightPanelOpen
                          ? 'bg-purple-500/20 border-purple-400/30 text-purple-300'
                          : 'bg-white/[0.03] border-white/10 text-white/40 hover:text-white/70'
                      }`}
                      title={isRightPanelOpen ? 'Hide Code' : 'Show Code'}
                    >
                      <PanelRight className="w-4 h-4" />
                    </button>

                    <button
                      onClick={handleClear}
                      className="p-1.5 rounded-lg bg-white/[0.03] border border-purple-500/20 text-white/60 hover:text-white/90 hover:bg-white/[0.06] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <Virtuoso
                    ref={virtuosoRef}
                    data={messages}
                    followOutput="smooth"
                    initialTopMostItemIndex={messages.length > 0 ? messages.length - 1 : 0}
                    itemContent={(index, msg) => (
                      <div className="px-4 py-1.5">
                        <ChatMessage
                          message={msg}
                          isUser={msg.isUser}
                          displaySettings={displaySettings}
                        />
                      </div>
                    )}
                    className="flex-1 custom-scrollbar"
                  />
                  <div className="px-4 pb-4 pt-2">
                    <InputArea
                      input={input}
                      setInput={setInput}
                      onSubmit={handleSend}
                      onDrawingOpen={openDrawing}
                      onImageUpload={handleImageUpload}
                      isTyping={isTyping}
                    />
                  </div>
                </div>
              </div>
            </Panel>

            {/* Right: Sandbox Preview (conditional) */}
            {isRightPanelOpen && (
              <>
                <Separator className="w-1 bg-purple-500/20 hover:bg-purple-500/40 transition-colors rounded-full cursor-col-resize ms-1" />
                <Panel defaultSize="30%" minSize="55%" maxSize="90%">
                  <div className="h-full pl-1">
                    <CodeSandbox
                      code={generatedCode}
                      files={generatedFiles}
                      sessionId={serverSessionId}
                      deployToken={deployToken}
                    />
                  </div>
                </Panel>
              </>
            )}
          </Group>
        </div>
      </div>

      {/* Drawing Modal */}
      <AnimatePresence>
        {isDrawingOpen && (
          <DrawingModal
            isOpen={isDrawingOpen}
            onClose={closeDrawing}
            onSave={handleDrawingSave}
          />
        )}
      </AnimatePresence>
    </div>
  );
}