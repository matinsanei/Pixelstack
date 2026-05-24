import React, { useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Sparkles, Trash2 } from 'lucide-react';
import DrawingModal from './components/DrawingModal';
import ChatMessage from './components/ChatMessage';
import InputArea from './components/InputArea';
import CodeSandbox from './components/CodeSandbox';
import ModelSelector from './components/ModelSelector';
import HistorySidebar from './components/HistorySidebar';
import { useAIChat } from './hooks/useAIChat';
import { useDrawing } from './hooks/useDrawing';
import { useSandbox } from './hooks/useSandbox';

export default function AiGenerator() {
  const { messages, input, setInput, sendMessage, isTyping, clearHistory } = useAIChat();
  const { isDrawingOpen, openDrawing, closeDrawing } = useDrawing();
  const { generatedCode, updateSandbox, clearSandbox } = useSandbox();
  const [selectedModel, setSelectedModel] = React.useState('gpt4');
  const chatRef = useRef(null);

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage(input).then(() => {
      // Extract code from message or generate mock
      updateSandbox(`<div style="padding:16px;background:rgba(168,85,247,0.1);border-radius:12px;color:white;">${input}</div>`);
    });
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        sendMessage(ev.target.result, 'image');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrawingSave = (dataUrl) => {
    sendMessage(dataUrl, 'image');
    updateSandbox('<div style="padding:20px;background:linear-gradient(135deg,rgba(168,85,247,0.2),rgba(59,130,246,0.2));border-radius:16px;color:white;">Drawing-based component</div>');
  };

  const handleClear = () => {
    clearHistory();
    clearSandbox();
  };

  return (
    <div className="h-full relative overflow-hidden">
      {/* Ambient Orbs */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-purple-600/20 to-blue-600/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-purple-500/20 to-blue-500/20 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="relative z-10 max-w-[1800px] mx-auto px-1 sm:px-2 lg:px-2 pt-4 h-[calc(100vh-4.5rem)] flex flex-col">
        {/* Header (compact) */}
        <div className="flex items-center gap-3 mb-3 flex-shrink-0">
          <div className="w-8 h-8 bg-white/[0.03] border border-purple-500/30 rounded-xl flex items-center justify-center shadow-[0_0_10px_rgba(168,85,247,0.2)]">
            <Brain className="w-4 h-4 text-purple-400" />
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              AI Studio
              <Sparkles className="w-4 h-4 text-purple-400" />
            </h1>
          </div>
          <ModelSelector selectedModel={selectedModel} setSelectedModel={setSelectedModel} />
          <button
            onClick={handleClear}
            className="p-2 rounded-xl bg-white/[0.03] border border-purple-500/20 text-white/60 hover:text-white/90 hover:bg-white/[0.06] transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Main grid */}
        <div className="flex-1 grid grid-cols-12 gap-4 min-h-0 overflow-hidden">
          {/* Left Sidebar: History */}
          <HistorySidebar onSelect={(item) => setInput(item)} />

          {/* Center: Chat */}
          <div className="col-span-12 lg:col-span-7 flex flex-col min-h-0">
            <div className="flex-1 bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl p-4 flex flex-col min-h-0">
              <div ref={chatRef} className="flex-1 overflow-y-auto space-y-3 mb-4 pr-2 custom-scrollbar">
                <AnimatePresence>
                  {messages.map((msg) => (
                    <ChatMessage key={msg.id} message={msg} isUser={msg.isUser} />
                  ))}
                </AnimatePresence>
              </div>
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

          {/* Right: Sandbox Preview */}
          <CodeSandbox code={generatedCode} />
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