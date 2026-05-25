// src/pages/ai-generator/index.jsx
import React, { useRef, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Sparkles, Trash2 } from 'lucide-react';
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels';
import { Virtuoso } from 'react-virtuoso';
import DrawingModal from './components/DrawingModal';
import ChatMessage from './components/ChatMessage';
import InputArea from './components/InputArea';
import CodeSandbox from './components/CodeSandbox';
import ModelSelector from './components/ModelSelector';
import HistorySidebar from './components/HistorySidebar';
import DisplaySettings from './components/DisplaySettings';
import { useAIChat } from './hooks/useAIChat';
import { useDrawing } from './hooks/useDrawing';
import { useSandbox } from './hooks/useSandbox';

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

export default function AiGenerator() {
  const {
    sessions,
    activeSessionId,
    messages,
    input,
    setInput,
    sendMessage,
    isTyping,
    newSession,
    loadSession,
    deleteSession,
    clearHistory,
  } = useAIChat();

  const { isDrawingOpen, openDrawing, closeDrawing } = useDrawing();
  const { generatedCode, updateSandbox, clearSandbox } = useSandbox();

  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODEL);
  const [displaySettings, setDisplaySettings] = useState(DEFAULT_DISPLAY);
  const virtuosoRef = useRef(null);

  const { defaultLayout, onLayoutChange } = useDefaultLayout({
    groupId: 'ai-generator-layout',
    storage: localStorage,
  });

  const handleSend = useCallback((e) => {
    e.preventDefault();
    if (!input.trim()) return;

    sendMessage(input, 'text', selectedModel).then((response) => {
      if (response?.code) {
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
        if (response?.code) {
          updateSandbox(response.code);
        }
      });
    };
    reader.readAsDataURL(file);
  }, [selectedModel, sendMessage, updateSandbox]);

  const handleDrawingSave = useCallback((dataUrl) => {
    sendMessage(dataUrl, 'image', selectedModel).then((response) => {
      if (response?.code) {
        updateSandbox(response.code);
      }
    });
  }, [selectedModel, sendMessage, updateSandbox]);

  const handleClear = () => {
    clearHistory();
    clearSandbox();
  };

  return (
    <div className="h-full relative overflow-hidden">
      {/* Ambient Orbs */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-purple-600/20 to-blue-600/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-purple-500/20 to-blue-500/20 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="relative z-10 mx-auto px-2 sm:px-2 lg:px-3 pt-2 h-[calc(100vh-4.5rem)] flex flex-col">
        {/* ─── حذف کامل هدر جداگانه ───────────────────────────── */}

        <div className="flex-1 min-h-0">
          <Group orientation="horizontal" defaultLayout={defaultLayout} onLayoutChange={onLayoutChange}>
            {/* Left Sidebar: History */}
            <Panel defaultSize="15%" minSize="10%" maxSize="40%">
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

            {/* Center: Chat */}
            <Panel defaultSize="55%" minSize="30%">
              <div className="h-full flex flex-col min-h-0">
                <div className="flex-1 bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl flex flex-col min-h-0 overflow-hidden">
                  {/* نوار ابزار یکپارچه در بالای چت */}
                  <div className="flex items-center gap-2 px-4 py-1.5  border-b border-purple-500/20 bg-white/[0.01] backdrop-blur-xl shrink-0">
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

            <Separator className="w-1 bg-purple-500/20 hover:bg-purple-500/40 transition-colors rounded-full cursor-col-resize ms-1" />

            {/* Right: Sandbox Preview */}
            <Panel defaultSize="30%" minSize="15%" maxSize="60%">
              <div className="h-full pl-1">
                <CodeSandbox code={generatedCode} />
              </div>
            </Panel>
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