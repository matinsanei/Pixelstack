import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { useDarkMode } from './hooks/useDarkMode';
import MainLayout from './layouts/MainLayout';

// صفحات اصلی
import Dashboard from './pages/project-dashboard';
import ComponentVault from './pages/component-vault';
import PluginDashboard from './pages/plugin-dashboard';
import ABTesting from './pages/ab-testing';
import E2EComplete from './pages/e2e-complete';
import AppSettings from './pages/AppSettings';
import NotFound from './pages/NotFound';

// صفحات غیرفعال موقت (می‌توانید بعداً فعال کنید)
import Instructions from './pages/instructions';
// import QuickStart from './pages/quick-start';
// import ComponentPlayground from './pages/component-playground';
// import TemplateGallery from './pages/template-gallery';
// import VisualEditorLive from './pages/visual-editor-live';
// import CodeEditorPage from './pages/code-editor';
// import EffectEditor from './pages/effect-editor';
// import ShaderEditor from './pages/shader-editor';
// import NodeLogicEditor from './pages/node-logic-editor';
// import PreviewMode from './pages/preview-mode';
import PluginInstaller from './pages/plugin-installer';

/**
 * 🚧 DISABLED FEATURES
 * The following routes are temporarily disabled to focus on core plugin functionality:
 * - Instructions, QuickStart, Playground, TemplateGallery
 * - Visual Editor, Code Editor, Effect Editor, Shader Editor, Node Logic Editor
 * - Preview Mode
 * 
 * These features will be re-enabled in future releases.
 */

function AppContent() {
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const location = useLocation();

  return (
    <MainLayout toggleDarkMode={toggleDarkMode} isDarkMode={isDarkMode} currentPath={location.pathname}>
      <Routes>
        {/* Core Pages */}
        <Route path="/" element={<Dashboard />} />
        <Route path="/component-vault" element={<ComponentVault />} />
        <Route path="/plugins" element={<PluginDashboard />} />
        <Route path="/ab-testing" element={<ABTesting />} />
        <Route path="/e2e-complete" element={<E2EComplete />} />
        <Route path="/settings" element={<AppSettings />} />

        {/* Temporarily disabled routes – will be re-enabled in future updates */}
         <Route path="/instructions" element={<Instructions />} /> 
         <Route path="/plugin-installer" element={<PluginInstaller />} />
        {/* <Route path="/quick-start" element={<QuickStart />} /> */}
        {/* <Route path="/playground" element={<ComponentPlayground />} /> */}
        {/* <Route path="/template-gallery" element={<TemplateGallery />} /> */}
        {/* <Route path="/visual-editor" element={<VisualEditorLive />} /> */}
        {/* <Route path="/code-editor" element={<CodeEditorPage />} /> */}
        {/* <Route path="/effect-editor" element={<EffectEditor />} /> */}
        {/* <Route path="/shader-editor" element={<ShaderEditor />} /> */}
        {/* <Route path="/node-editor" element={<NodeLogicEditor />} /> */}
        {/* <Route path="/preview" element={<PreviewMode />} /> */}

        {/* Fallback */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </MainLayout>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}