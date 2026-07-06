import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import ScrollToTop from './components/ScrollToTop';
import SplashScreen from './components/SplashScreen';

import ProjectDashboard from './pages/project-dashboard';
import Instructions from './pages/instructions';
import Settings from './pages/settings';
import PluginDashboard from './pages/plugin-dashboard';
import ComponentVault from './pages/component-vault';
import AiGenerator from './pages/ai-generator';
import NotFound from './pages/NotFound';

function App() {
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  return (
    <Router>
      <ScrollToTop />
      <MainLayout>
        <Routes>
          <Route path="/" element={<ProjectDashboard />} />
          <Route path="/dashboard" element={<ProjectDashboard />} />
          <Route path="/instructions" element={<Instructions />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/plugins" element={<PluginDashboard />} />
          <Route path="/component-vault" element={<ComponentVault />} />
          <Route path="/ai-generator" element={<AiGenerator />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </MainLayout>
    </Router>
  );
}

export default App;
