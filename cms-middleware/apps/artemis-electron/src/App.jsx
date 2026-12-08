// src/App.jsx
import React, { useState, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useTheme } from './hooks/useTheme';
import MainLayout from './layouts/MainLayout';
import ErrorBoundary from './components/ErrorBoundary';
import ScrollToTop from './components/ScrollToTop';
import SplashScreen from './components/SplashScreen';

const ProjectDashboard = lazy(() => import('./pages/project-dashboard'));
const Instructions = lazy(() => import('./pages/instructions'));
const QuickStart = lazy(() => import('./pages/quick-start'));
const ComponentPlayground = lazy(() => import('./pages/component-playground'));
const TemplateGallery = lazy(() => import('./pages/template-gallery'));
const Settings = lazy(() => import('./pages/settings'));
const PluginDashboard = lazy(() => import('./pages/plugin-dashboard'));
const PluginInstaller = lazy(() => import('./pages/plugin-installer'));
const ComponentVault = lazy(() => import('./pages/component-vault'));
const ABTesting = lazy(() => import('./pages/ab-testing'));
const Admin = lazy(() => import('./pages/admin'));
const E2EComplete = lazy(() => import('./pages/e2e-complete'));
const MainVisualEditor = lazy(() => import('./pages/main-visual-editor'));
const VisualEditorLive = lazy(() => import('./pages/visual-editor-live'));
const AiGenerator = lazy(() => import('./pages/ai-generator/index'));
const CodeEditorPage = lazy(() => import('./pages/code-editor'));
const EffectEditor = lazy(() => import('./pages/effect-editor'));
const ShaderEditor = lazy(() => import('./pages/shader-editor'));
const NodeLogicEditor = lazy(() => import('./pages/node-logic-editor'));
const PreviewMode = lazy(() => import('./pages/preview-mode'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  const { isDarkMode, toggleDarkMode } = useTheme();
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  return (
    <Router>
      <ErrorBoundary>
        <ScrollToTop />
        <MainLayout toggleDarkMode={toggleDarkMode} isDarkMode={isDarkMode}>
          <Suspense fallback={<div className="flex items-center justify-center h-[60vh]"><div className="w-8 h-8 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" /><span className="ml-3 text-white/50 text-sm">Loading...</span></div>}>
            <Routes>
              <Route path="/" element={<ProjectDashboard />} />
              <Route path="/dashboard" element={<ProjectDashboard />} />
              <Route path="/instructions" element={<Instructions />} />
              <Route path="/quick-start" element={<QuickStart />} />
              <Route path="/playground" element={<ComponentPlayground />} />
              <Route path="/template-gallery" element={<TemplateGallery />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/plugins" element={<PluginDashboard />} />
              <Route path="/plugin-installer" element={<PluginInstaller />} />
              <Route path="/component-vault" element={<ComponentVault />} />
              <Route path="/ab-testing" element={<ABTesting />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/e2e-complete" element={<E2EComplete />} />
              <Route path="/visual-editor" element={<MainVisualEditor />} />
              <Route path="/visual-editor-live" element={<VisualEditorLive />} />
              <Route path="/main-visual-editor" element={<MainVisualEditor />} />
              <Route path="/code-editor" element={<CodeEditorPage />} />
              <Route path="/effect-editor" element={<EffectEditor />} />
              <Route path="/ai-generator" element={<AiGenerator />} />
              <Route path="/shader-editor" element={<ShaderEditor />} />
              <Route path="/node-editor" element={<NodeLogicEditor />} />
              <Route path="/preview" element={<PreviewMode />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </MainLayout>
      </ErrorBoundary>
    </Router>
  );
}

export default App;