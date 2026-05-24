// src/App.jsx
import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useTheme } from './hooks/useTheme';
import MainLayout from './layouts/MainLayout';
import ErrorBoundary from './components/ErrorBoundary';
import ScrollToTop from './components/ScrollToTop';
import SplashScreen from './components/SplashScreen'; // ← splash جدید

// تمام صفحات
import ProjectDashboard from './pages/project-dashboard';
import Instructions from './pages/instructions';
import QuickStart from './pages/quick-start';
import ComponentPlayground from './pages/component-playground';
import TemplateGallery from './pages/template-gallery';
import Settings from './pages/settings';
import PluginDashboard from './pages/plugin-dashboard';
import PluginInstaller from './pages/plugin-installer';
import ComponentVault from './pages/component-vault';
import ABTesting from './pages/ab-testing';
import E2EComplete from './pages/e2e-complete';
import MainVisualEditor from './pages/main-visual-editor';
import VisualEditorLive from './pages/visual-editor-live';
import AiGenerator from './pages/ai-generator/index';
import CodeEditorPage from './pages/code-editor';
import EffectEditor from './pages/effect-editor';
import ShaderEditor from './pages/shader-editor';
import NodeLogicEditor from './pages/node-logic-editor';
import PreviewMode from './pages/preview-mode';
import NotFound from './pages/NotFound';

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
        </MainLayout>
      </ErrorBoundary>
    </Router>
  );
}

export default App;