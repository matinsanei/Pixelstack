import React from "react";
import { Routes as RouterRoutes, Route } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
import NotFound from "./pages/NotFound";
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

const Routes = () => {
  return (
    <ErrorBoundary>
      <ScrollToTop />
      <RouterRoutes>
        {/* Define your route here */}
        <Route path="/" element={<QuickStart />} />
        <Route path="/quick-start" element={<QuickStart />} />
        <Route path="/project-dashboard" element={<ProjectDashboard />} />
        <Route path="/component-playground" element={<ComponentPlayground />} />
        <Route path="/template-gallery" element={<TemplateGallery />} />
        <Route path="/effect-editor" element={<EffectEditor />} />
        <Route path="/shader-editor" element={<ShaderEditor />} />
        <Route path="/component-library-panel" element={<ComponentLibraryPanel />} />
        <Route path="/node-logic-editor" element={<NodeLogicEditor />} />
        <Route path="/project-structure-panel" element={<ProjectStructurePanel />} />
        <Route path="/preview-mode" element={<PreviewMode />} />
        <Route path="/file-management-interface" element={<FileManagementInterface />} />
        <Route path="/main-visual-editor" element={<MainVisualEditor />} />
        <Route path="/code-editor" element={<CodeEditorPage />} />
        <Route path="*" element={<NotFound />} />
      </RouterRoutes>
    </ErrorBoundary>
  );
};

export default Routes;
