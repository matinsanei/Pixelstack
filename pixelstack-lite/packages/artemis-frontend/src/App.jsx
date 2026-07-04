import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useTheme } from './hooks/useTheme';
import MainLayout from './layouts/MainLayout';
import ScrollToTop from './components/ScrollToTop';
import SplashScreen from './components/SplashScreen';

import ProjectDashboard from './pages/project-dashboard';
import Instructions from './pages/instructions';
import Settings from './pages/settings';
import PluginDashboard from './pages/plugin-dashboard';
import ComponentVault from './pages/component-vault';
import NotFound from './pages/NotFound';

function App() {
  const { isDarkMode, toggleDarkMode } = useTheme();
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  return (
    <Router>
      <ScrollToTop />
      <MainLayout toggleDarkMode={toggleDarkMode} isDarkMode={isDarkMode}>
        <Routes>
          <Route path="/" element={<ProjectDashboard />} />
          <Route path="/dashboard" element={<ProjectDashboard />} />
          <Route path="/instructions" element={<Instructions />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/plugins" element={<PluginDashboard />} />
          <Route path="/component-vault" element={<ComponentVault />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </MainLayout>
    </Router>
  );
}

export default App;
