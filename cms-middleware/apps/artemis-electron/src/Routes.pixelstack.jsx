import React from "react";
import { Routes as RouterRoutes, Route } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
import NotFound from "./pages/NotFound";
 import DesktopEnvironment from './pages/desktop-environment';
// All Pages (PixelStack SDUI - Keep all functionality)
// import ComponentLibraryPanel from './pages/component-library-panel';
import NodeLogicEditor from './pages/node-logic-editor';
// import ProjectStructurePanel from './pages/project-structure-panel';
import PreviewMode from './pages/preview-mode';
// import FileManagementInterface from './pages/file-management-interface';
import MainVisualEditor from './pages/main-visual-editor';
import VisualEditorLive from './pages/visual-editor-live';
import CodeEditorPage from './pages/code-editor';
import ProjectDashboard from './pages/project-dashboard';
import ComponentPlayground from './pages/component-playground';
import TemplateGallery from './pages/template-gallery';
import QuickStart from './pages/quick-start';
import EffectEditor from './pages/effect-editor';
import ShaderEditor from './pages/shader-editor';
import AppSettings from './pages/AppSettings';
import PluginDashboard from './pages/plugin-dashboard';
import PluginInstaller from './pages/plugin-installer';
import ComponentVault from './pages/component-vault';
import ABTesting from './pages/ab-testing';
import Instructions from './pages/instructions';
import E2EComplete from './pages/e2e-complete';

/**
 * PixelStack SDUI Routes - All Pages Available
 */
const Routes = () => {
  return (
    <ErrorBoundary>
      <ScrollToTop />
      <RouterRoutes>
        {/* Home - Dashboard */}
        <Route path="/" element={<ProjectDashboard />} />

        {/* Main Pages */}
        <Route path="/dashboard" element={<ProjectDashboard />} />
        <Route path="/instructions" element={<Instructions />} />
        <Route path="/quick-start" element={<QuickStart />} />
        <Route path="/playground" element={<ComponentPlayground />} />
        <Route path="/template-gallery" element={<TemplateGallery />} />
        <Route path="/settings" element={<AppSettings />} />
        <Route path="/plugins" element={<PluginDashboard />} />
        <Route path="/plugin-installer" element={<PluginInstaller />} />
        <Route path="/component-vault" element={<ComponentVault />} />
        <Route path="/ab-testing" element={<ABTesting />} />
        <Route path="/e2e-complete" element={<E2EComplete />} />

        {/* Editors */}
        <Route path="/visual-editor" element={<MainVisualEditor />} />
        <Route path="/visual-editor-live" element={<VisualEditorLive />} />
        <Route path="/main-visual-editor" element={<MainVisualEditor />} />
        <Route path="/code-editor" element={<CodeEditorPage />} />
        <Route path="/effect-editor" element={<EffectEditor />} />
        <Route path="/shader-editor" element={<ShaderEditor />} />
        <Route path="/node-editor" element={<NodeLogicEditor />} />
        <Route path="/desktop" element={<DesktopEnvironment />} />

        {/* Panels */}
        {/* Removed: Components, Project Structure, and Files pages */}
        <Route path="/preview" element={<PreviewMode />} />

        {/* Fallback */}
        <Route path="*" element={<NotFound />} />
      </RouterRoutes>
    </ErrorBoundary>
  );
};

export default Routes;
