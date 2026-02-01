import React from "react";
import { Routes as RouterRoutes, Route } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
import NotFound from "./pages/NotFound";

// All Pages (PixelStack SDUI - Keep all functionality)
import ComponentLibraryPanel from './pages/component-library-panel';
import NodeLogicEditor from './pages/node-logic-editor';
import ProjectStructurePanel from './pages/project-structure-panel';
import PreviewMode from './pages/preview-mode';
import FileManagementInterface from './pages/file-management-interface';
import MainVisualEditor from './pages/main-visual-editor';
import CodeEditorPage from './pages/code-editor';
import ProjectDashboard from './pages/project-dashboard';
import ComponentPlayground from './pages/component-playground';
import TemplateGallery from './pages/template-gallery';
import QuickStart from './pages/quick-start';
import EffectEditor from './pages/effect-editor';
import ShaderEditor from './pages/shader-editor';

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
        <Route path="/quick-start" element={<QuickStart />} />
        <Route path="/playground" element={<ComponentPlayground />} />
        <Route path="/template-gallery" element={<TemplateGallery />} />
        
        {/* Editors */}
        <Route path="/visual-editor" element={<MainVisualEditor />} />
        <Route path="/code-editor" element={<CodeEditorPage />} />
        <Route path="/effect-editor" element={<EffectEditor />} />
        <Route path="/shader-editor" element={<ShaderEditor />} />
        <Route path="/node-editor" element={<NodeLogicEditor />} />
        
        {/* Panels */}
        <Route path="/components" element={<ComponentLibraryPanel />} />
        <Route path="/project-structure" element={<ProjectStructurePanel />} />
        <Route path="/files" element={<FileManagementInterface />} />
        <Route path="/preview" element={<PreviewMode />} />
        
        {/* Fallback */}
        <Route path="*" element={<NotFound />} />
      </RouterRoutes>
    </ErrorBoundary>
  );
};

export default Routes;
