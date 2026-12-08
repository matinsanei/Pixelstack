// src/pages/ai-generator/index.jsx
import React, { useRef, useCallback, useState, useMemo, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Brain, Trash2, PanelLeft, PanelRight, Rocket, Code, X, History } from 'lucide-react';
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels';
import { Virtuoso } from 'react-virtuoso';
import DrawingModal from './components/DrawingModal';
import ChatMessage from './components/ChatMessage';
import InputArea from './components/InputArea';
import CodeSandbox from './components/CodeSandbox/index';
import ModelSelector from './components/ModelSelector';
import HistorySidebar from './components/HistorySidebar';
import DisplaySettings from './components/DisplaySettings';
import Landing from './components/Landing';
import { useAIChat } from './hooks/useAIChat';
import Ferrofluid from '../../components/backgrounds/Ferrofluid';
import { useDrawing } from './hooks/useDrawing';
import { deploySession, writeFile, createSession } from './utils/api';

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < breakpoint);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const handler = (e) => setIsMobile(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [breakpoint]);
  return isMobile;
}

const DEFAULT_MODEL = {
  id: 'gpt-4o',
  name: 'GPT-4o',
  provider: 'OpenAI',
  endpoint: 'https://api.openai.com/v1',
  apiKey: '',
};

const DEFAULT_DISPLAY = {
  direction: 'ltr',
  fontFamily: '',
  fontSize: '16px',
};

export default function AiGenerator() {
  const isMobile = useIsMobile();
  const [hasStarted, setHasStarted] = useState(() => {
    try { return localStorage.getItem('artemis_ai_started') === '1'; } catch { return false; }
  });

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
    updateActiveSessionFiles,
    updateActiveSessionCode,
  } = useAIChat();

  const handleStart = useCallback((initialText) => {
    setHasStarted(true);
    try { localStorage.setItem('artemis_ai_started', '1'); } catch {}
    if (initialText) {
      setTimeout(() => setInput(initialText), 100);
    }
  }, [setInput]);

  const { isDrawingOpen, openDrawing, closeDrawing } = useDrawing();

  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODEL);
  const [displaySettings, setDisplaySettings] = useState(DEFAULT_DISPLAY);
  const [isDeploying, setIsDeploying] = useState(false);

  const generatedFiles = useMemo(() => activeSession?.files || [], [activeSession]);
  const generatedCode = activeSession?.generatedCode || '';
  const [activeFileBySession, setActiveFileBySession] = useState({});
  const activeFilePath = activeFileBySession[activeSessionId]
    || generatedFiles[0]?.path
    || generatedFiles[0]?.name
    || '';

  const virtuosoRef = useRef(null);

  // Empty-chat backdrop: Ferrofluid plays until the USER sends their first
  // message (the greeting is system-sent and doesn't count). Then it fades
  // (opacity) and unmounts (GPU freed).
  const hasUserMessages = messages.some((m) => m.isUser);
  const [fxGone, setFxGone] = useState(false);
  useEffect(() => {
    if (!hasUserMessages) {
      setFxGone(false);
      return;
    }
    // Unmount only after the fade fully completes (fade 1200ms + margin).
    const t = setTimeout(() => setFxGone(true), 1500);
    return () => clearTimeout(t);
  }, [hasUserMessages]);

  // Keep the chat pinned to the latest message when the mobile keyboard
  // opens/closes (visual viewport resize). followOutput covers new messages;
  // this covers the resize itself.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      try {
        virtuosoRef.current?.scrollToIndex({ index: Number.MAX_SAFE_INTEGER, align: 'end', behavior: 'auto' });
      } catch {}
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(!isMobile);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(!isMobile);
  const [showMobileCode, setShowMobileCode] = useState(false);
  const [showMobileHistory, setShowMobileHistory] = useState(false);

  const { defaultLayout, onLayoutChange } = useDefaultLayout({
    groupId: 'ai-generator-layout',
    storage: localStorage,
  });

  const setActiveFilePath = useCallback((path) => {
    setActiveFileBySession(prev => ({ ...prev, [activeSessionId]: path || '' }));
  }, [activeSessionId]);

  const normalizeFile = useCallback((file) => {
    const path = file.path || file.name || 'Component.tsx';
    return {
      ...file,
      path,
      name: file.name || path.split('/').pop(),
      content: file.content || '',
      isStreaming: Boolean(file.isStreaming),
    };
  }, []);

  const replaceGeneratedFiles = useCallback((files = []) => {
    const normalized = files.map(normalizeFile);
    updateActiveSessionFiles(normalized);
    updateActiveSessionCode(normalized[0]?.content || '');
    setActiveFilePath(normalized[0]?.path || '');
  }, [normalizeFile, setActiveFilePath, updateActiveSessionCode, updateActiveSessionFiles]);

  const createStreamCallbacks = useCallback(() => ({
    onFileStart: (path) => {
      const safePath = path || 'Component.tsx';
      updateActiveSessionFiles(prev => {
        const existing = prev || [];
        if (existing.some(file => (file.path || file.name) === safePath)) {
          return existing.map(file => (
            (file.path || file.name) === safePath
              ? normalizeFile({ ...file, content: '', isStreaming: true })
              : normalizeFile(file)
          ));
        }
        return [...existing.map(normalizeFile), normalizeFile({ path: safePath, content: '', isStreaming: true })];
      });
      updateActiveSessionCode('');
      setActiveFilePath(safePath);
    },
    onFileDelta: (path, content) => {
      const safePath = path || 'Component.tsx';
      updateActiveSessionFiles(prev => {
        const existing = prev || [];
        const hasFile = existing.some(file => (file.path || file.name) === safePath);
        const next = hasFile
          ? existing.map(file => {
              const filePath = file.path || file.name;
              return filePath === safePath
                ? normalizeFile({ ...file, content: `${file.content || ''}${content || ''}`, isStreaming: true })
                : normalizeFile(file);
            })
          : [...existing.map(normalizeFile), normalizeFile({ path: safePath, content: content || '', isStreaming: true })];
        return next;
      });
      updateActiveSessionCode(prev => `${prev || ''}${content || ''}`);
      setActiveFilePath(safePath);
    },
    onFileEnd: (path) => {
      const safePath = path || 'Component.tsx';
      updateActiveSessionFiles(prev => (prev || []).map(file => (
        (file.path || file.name) === safePath
          ? normalizeFile({ ...file, isStreaming: false })
          : normalizeFile(file)
      )));
    },
  }), [normalizeFile, setActiveFilePath, updateActiveSessionCode, updateActiveSessionFiles]);

  const handleGenerationResponse = useCallback((response) => {
    if (!response) return;
    if (response.files?.length) {
      replaceGeneratedFiles(response.files);
      return;
    }
    if (response.code) {
      updateActiveSessionFiles([]);
      updateActiveSessionCode(response.code);
      setActiveFilePath('');
    }
  }, [replaceGeneratedFiles, setActiveFilePath, updateActiveSessionCode, updateActiveSessionFiles]);

  const handleSend = useCallback((e) => {
    e.preventDefault();
    if (!input.trim()) return;

    sendMessage(input, 'text', selectedModel, createStreamCallbacks())
      .then(handleGenerationResponse);
  }, [createStreamCallbacks, handleGenerationResponse, input, selectedModel, sendMessage]);

  const handleImageUpload = useCallback((e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      sendMessage(ev.target.result, 'image', selectedModel, createStreamCallbacks())
        .then(handleGenerationResponse);
    };
    reader.readAsDataURL(file);
  }, [createStreamCallbacks, handleGenerationResponse, selectedModel, sendMessage]);

  const handleDrawingSave = useCallback((dataUrl) => {
    sendMessage(dataUrl, 'image', selectedModel, createStreamCallbacks())
      .then(handleGenerationResponse);
  }, [createStreamCallbacks, handleGenerationResponse, selectedModel, sendMessage]);

  const handleDeploy = useCallback(async () => {
    let finalSessionId = serverSessionId;
    let finalDeployToken = deployToken;

    if (!finalSessionId || !finalDeployToken) {
      try {
        const { session } = await createSession();
        finalSessionId = session.id;
        finalDeployToken = session.deployToken;
      } catch (err) {
        alert(`Failed to create session: ${err.message}`);
        return;
      }
    }

    if (generatedFiles.length === 0 && !generatedCode) {
      alert('No files generated yet. Generate a component first.');
      return;
    }

    setIsDeploying(true);
    try {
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

      alert(`Plugin deployed successfully!\nID: ${result.manifest.id}\n\nView at: /api/publish/component/${result.manifest.id}`);
    } catch (err) {
      alert(`Deploy failed: ${err.message}`);
    } finally {
      setIsDeploying(false);
    }
  }, [serverSessionId, deployToken, generatedFiles, generatedCode, activeSession]);

  const handleClear = () => {
    clearHistory();
  };

  const handleFileSelect = useCallback((path) => {
    setActiveFilePath(path);
    const file = generatedFiles.find(f => (f.path || f.name) === path);
    updateActiveSessionCode(file?.content || generatedCode || '');
  }, [generatedCode, generatedFiles, setActiveFilePath, updateActiveSessionCode]);

  const handleCodeChange = useCallback((newCode) => {
    updateActiveSessionCode(newCode);
    if (!activeFilePath) return;
    updateActiveSessionFiles(prev =>
      (prev || []).map(f => (f.path || f.name) === activeFilePath ? normalizeFile({ ...f, content: newCode }) : normalizeFile(f))
    );
  }, [activeFilePath, normalizeFile, updateActiveSessionCode, updateActiveSessionFiles]);

  const handleAddFile = useCallback((newFile) => {
    const normalized = normalizeFile(newFile);
    updateActiveSessionFiles(prev => [...(prev || []).map(normalizeFile), normalized]);
    updateActiveSessionCode(normalized.content);
    setActiveFilePath(normalized.path);
  }, [normalizeFile, setActiveFilePath, updateActiveSessionCode, updateActiveSessionFiles]);

  const handleDeleteFile = useCallback(() => {
    if (!activeFilePath) return;
    const updated = generatedFiles
      .filter(f => (f.path || f.name) !== activeFilePath)
      .map(normalizeFile);
    const next = updated[0];
    updateActiveSessionFiles(updated);
    setActiveFilePath(next?.path || '');
    updateActiveSessionCode(next?.content || '');
  }, [activeFilePath, generatedFiles, normalizeFile, setActiveFilePath, updateActiveSessionCode, updateActiveSessionFiles]);

  const handleClearAll = useCallback(() => {
    updateActiveSessionCode('');
    updateActiveSessionFiles([]);
    setActiveFilePath('');
  }, [setActiveFilePath, updateActiveSessionCode, updateActiveSessionFiles]);

  return (
    // Fills <main> exactly (flex-1 min-h-0). Inner panels scroll, page never scrolls.
    <div className="h-full w-full bg-[#09090b] overflow-hidden">
      <AnimatePresence mode="wait">
        {!hasStarted ? (
          <div key="landing-wrap" className="h-full overflow-y-auto">
            <Landing key="landing" onStart={handleStart} />
          </div>
        ) : (
          <motion.div
            key="app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full w-full relative overflow-hidden bg-[#050505]"
          >
            {/* ═══ MOBILE LAYOUT ═══ */}
            {isMobile ? (
              <div className="h-full flex flex-col">
                {/* Mobile toolbar — 40px+ touch targets, horizontal scroll on narrow screens */}
                <div className="flex items-center gap-2 px-2.5 py-2 border-b border-white/[0.08] bg-white/[0.02] shrink-0 overflow-x-auto">
                  {/* Primary: model + deploy */}
                  <ModelSelector selectedModel={selectedModel} setSelectedModel={setSelectedModel} compact />
                  <button
                    onClick={handleDeploy}
                    disabled={isDeploying}
                    className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 min-h-[40px] ${
                      isDeploying
                        ? 'bg-white/[0.04] text-white/30 border border-white/[0.08] cursor-not-allowed'
                        : 'bg-white text-black hover:bg-white/90'
                    }`}
                  >
                    <Rocket className="w-4 h-4" />
                    {isDeploying ? '…' : 'Deploy'}
                  </button>
                  {/* Utilities */}
                  <div className="flex items-center gap-2 ml-auto shrink-0">
                    {(generatedFiles.length > 0 || generatedCode) && (
                      <button
                        onClick={() => setShowMobileCode(!showMobileCode)}
                        className="p-2.5 rounded-md border bg-white/[0.02] border-white/[0.06] text-white/50 hover:text-white/70 transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
                        aria-label="Code"
                      >
                        <Code className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setShowMobileHistory(!showMobileHistory)}
                      className="p-2.5 rounded-md border bg-white/[0.02] border-white/[0.06] text-white/50 hover:text-white/70 transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
                      aria-label="History"
                    >
                      <History className="w-4 h-4" />
                    </button>
                    <DisplaySettings settings={displaySettings} onSettingsChange={setDisplaySettings} />
                  </div>
                </div>

                {/* Mobile chat */}
                <div className="flex-1 min-h-0 flex flex-col bg-white/[0.02] border border-white/[0.08] rounded-md m-2 mb-0 overflow-hidden relative">
                  {!fxGone && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        opacity: hasUserMessages ? 0 : 1,
                        transition: 'opacity 1200ms ease-out',
                        willChange: 'opacity',
                      }}
                      aria-hidden="true"
                    >
                      <Ferrofluid
                        colors={['#ffffff', '#818cf8', '#22d3ee']}
                        backgroundColor="#050505"
                        speed={0.4}
                        scale={1.2}
                        turbulence={0.9}
                        fluidity={0.12}
                        rimWidth={0.2}
                        sharpness={2.5}
                        shimmer={1.5}
                        glow={2}
                        flowDirection="down"
                        opacity={0.55}
                        mouseInteraction={false}
                        dpr={1}
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/60 via-transparent to-[#050505]/85" />
                    </div>
                  )}
                  <Virtuoso
                    ref={virtuosoRef}
                    data={messages}
                    followOutput="smooth"
                    initialTopMostItemIndex={messages.length > 0 ? messages.length - 1 : 0}
                    itemContent={(index, msg) => (
                      <div className="px-3 py-1.5">
                        <ChatMessage message={msg} isUser={msg.isUser} displaySettings={displaySettings} />
                      </div>
                    )}
                    className="flex-1 custom-scrollbar relative z-10"
                  />
                  <div className="px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] relative z-10">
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

                {/* Mobile code panel (slide up) */}
                <AnimatePresence>
                  {showMobileCode && (
                    <motion.div
                      initial={{ y: '100%' }}
                      animate={{ y: 0 }}
                      exit={{ y: '100%' }}
                      transition={{ duration: 0.25, ease: 'easeOut' }}
                      className="absolute inset-0 z-40 bg-[#050505] flex flex-col"
                    >
                      <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.08]">
                        <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">Code</span>
                        <button onClick={() => setShowMobileCode(false)} className="p-1.5 rounded bg-white/[0.04] text-white/40 hover:text-white/70">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex-1 min-h-0 relative">
                        <CodeSandbox
                          key={activeSessionId}
                          code={generatedCode}
                          files={generatedFiles}
                          activeFilePath={activeFilePath}
                          onSelectFile={handleFileSelect}
                          onCodeChange={handleCodeChange}
                          onAddFile={handleAddFile}
                          onDeleteFile={handleDeleteFile}
                          onClearAll={handleClearAll}
                          isStreaming={isTyping}
                          sessionId={serverSessionId}
                          deployToken={deployToken}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Mobile history panel (slide from left) */}
                <AnimatePresence>
                  {showMobileHistory && (
                    <motion.div
                      initial={{ x: '-100%' }}
                      animate={{ x: 0 }}
                      exit={{ x: '-100%' }}
                      transition={{ duration: 0.25, ease: 'easeOut' }}
                      className="absolute inset-0 z-40 bg-[#050505] flex flex-col"
                    >
                      <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.08]">
                        <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">History</span>
                        <button onClick={() => setShowMobileHistory(false)} className="p-1.5 rounded bg-white/[0.04] text-white/40 hover:text-white/70">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex-1 min-h-0">
                        <HistorySidebar
                          sessions={sessions}
                          activeSessionId={activeSessionId}
                          onSelect={(id) => { loadSession(id); setShowMobileHistory(false); }}
                          onNewChat={() => { newSession(); setShowMobileHistory(false); }}
                          onDelete={deleteSession}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
            /* ═══ DESKTOP LAYOUT ═══ */
            <div className="relative z-10 h-full flex flex-col w-full">
              <div className="flex-1 min-h-0 w-full h-full">
                <Group className="h-full" orientation="horizontal" defaultLayout={defaultLayout} onLayoutChange={onLayoutChange}>
                  {isLeftPanelOpen && (
                    <>
                      <Panel defaultSize="15%" minSize="15%" maxSize="60%">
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
                      <Separator className="w-px bg-white/[0.08] hover:bg-white/[0.15] transition-colors cursor-col-resize m-1" />
                    </>
                  )}

                  <Panel defaultSize={isLeftPanelOpen && isRightPanelOpen ? "55%" : isLeftPanelOpen || isRightPanelOpen ? "70%" : "100%"} minSize="26%">
                    <div className="h-full flex flex-col min-h-0">
                      <div className="flex-1 bg-white/[0.02] border border-white/[0.08] rounded-lg flex flex-col min-h-0 overflow-hidden">
                        <div className="flex items-center gap-2 px-4 py-2 border-b border-white/[0.08] bg-white/[0.02] shrink-0">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <div className="w-6 h-6 bg-white/[0.04] border border-white/[0.08] rounded flex items-center justify-center">
                              <Brain className="w-3.5 h-3.5 text-white/50" />
                            </div>
                            <h1 className="text-xs font-semibold text-white/60 uppercase tracking-wider">
                              AI Studio
                            </h1>
                          </div>
                          <ModelSelector selectedModel={selectedModel} setSelectedModel={setSelectedModel} />
                          <DisplaySettings settings={displaySettings} onSettingsChange={setDisplaySettings} />

                          <button
                            onClick={handleDeploy}
                            disabled={isDeploying}
                            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
                              isDeploying
                                ? 'bg-white/[0.04] text-white/30 border border-white/[0.08] cursor-not-allowed'
                                : 'bg-white text-black hover:bg-white/90'
                            }`}
                          >
                            <Rocket className="w-3.5 h-3.5" />
                            {isDeploying ? 'Deploying...' : 'Deploy'}
                          </button>

                          <button onClick={() => setIsLeftPanelOpen(!isLeftPanelOpen)} className={`p-1.5 rounded border transition-colors ${isLeftPanelOpen ? 'bg-white/[0.06] border-white/[0.1] text-white/60' : 'bg-white/[0.02] border-white/[0.06] text-white/30 hover:text-white/50'}`}>
                            <PanelLeft className="w-3.5 h-3.5" />
                          </button>

                          <button onClick={() => setIsRightPanelOpen(!isRightPanelOpen)} className={`p-1.5 rounded border transition-colors ${isRightPanelOpen ? 'bg-white/[0.06] border-white/[0.1] text-white/60' : 'bg-white/[0.02] border-white/[0.06] text-white/30 hover:text-white/50'}`}>
                            <PanelRight className="w-3.5 h-3.5" />
                          </button>

                          <button onClick={handleClear} className="p-1.5 rounded bg-white/[0.02] border border-white/[0.06] text-white/40 hover:text-white/60 hover:bg-white/[0.04] transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <Virtuoso
                          ref={virtuosoRef}
                          data={messages}
                          followOutput="smooth"
                          initialTopMostItemIndex={messages.length > 0 ? messages.length - 1 : 0}
                          itemContent={(index, msg) => (
                            <div className="px-4 py-1.5">
                              <ChatMessage message={msg} isUser={msg.isUser} displaySettings={displaySettings} />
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

                  {isRightPanelOpen && (
                    <>
                      <Separator className="w-px bg-white/[0.08] hover:bg-white/[0.15] transition-colors cursor-col-resize ms-1" />
                      <Panel defaultSize="40%" minSize="30%" maxSize="90%">
                        <div className="h-full pl-1">
                          <CodeSandbox
                            key={activeSessionId}
                            code={generatedCode}
                            files={generatedFiles}
                            activeFilePath={activeFilePath}
                            onSelectFile={handleFileSelect}
                            onCodeChange={handleCodeChange}
                            onAddFile={handleAddFile}
                            onDeleteFile={handleDeleteFile}
                            onClearAll={handleClearAll}
                            isStreaming={isTyping}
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
            )}

            <AnimatePresence>
              {isDrawingOpen && (
                <DrawingModal
                  isOpen={isDrawingOpen}
                  onClose={closeDrawing}
                  onSave={handleDrawingSave}
                />
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}