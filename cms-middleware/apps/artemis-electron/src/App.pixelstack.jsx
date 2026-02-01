import React, { useEffect } from "react";
import { BrowserRouter as Router, NavLink, useLocation, useNavigate } from "react-router-dom";
import Routes from "./Routes.pixelstack";
import { useDarkMode } from "./hooks/useDarkMode";
import Icon from "./components/Icon";
import "./styles/index.css";

/**
 * PixelStack SDUI Admin Panel
 * 
 * Minimal, focused application for Server-Driven UI management
 * No unnecessary features - just the core SDUI engine
 * 
 * Architecture:
 * - Web-only (no Electron)
 * - Vite optimized
 * - Tailwind CSS
 * - React 18+
 * 
 * Keyboard Shortcuts:
 * - Ctrl+1: Playground
 * - Ctrl+2: Code Editor
 * - Ctrl+3: Effects
 * - Ctrl+D: Toggle Dark Mode
 */

function AppContent() {
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const location = useLocation();
  const navigate = useNavigate();
  const [showHelp, setShowHelp] = React.useState(false);

  const navItems = [
    { path: '/', label: 'Dashboard', icon: 'home', shortcut: '1' },
    { path: '/playground', label: 'Playground', icon: 'gamepad', shortcut: '2' },
    { path: '/visual-editor', label: 'Visual Editor', icon: 'palette', shortcut: '3' },
    { path: '/code-editor', label: 'Code', icon: 'code', shortcut: '4' },
    { path: '/components', label: 'Components', icon: 'puzzle', shortcut: '5' },
    { path: '/effect-editor', label: 'Effects', icon: 'sparkles', shortcut: '6' },
    { path: '/preview', label: 'Preview', icon: 'eye', shortcut: '7' },
  ];

  const moreItems = [
    { path: '/shader-editor', label: 'Shaders', icon: 'rainbow' },
    { path: '/project-structure', label: 'Project', icon: 'folder' },
    { path: '/files', label: 'Files', icon: 'file' },
  ];

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch(e.key) {
          case '1':
            e.preventDefault();
            navigate('/');
            break;
          case '2':
            e.preventDefault();
            navigate('/playground');
            break;
          case '3':
            e.preventDefault();
            navigate('/visual-editor');
            break;
          case '4':
            e.preventDefault();
            navigate('/code-editor');
            break;
          case '5':
            e.preventDefault();
            navigate('/components');
            break;
          case '6':
            e.preventDefault();
            navigate('/effect-editor');
            break;
          case '7':
            e.preventDefault();
            navigate('/preview');
            break;
          case 'd':
          case 'D':
            e.preventDefault();
            toggleDarkMode();
            break;
          case '/':
          case '?':
            e.preventDefault();
            setShowHelp(prev => !prev);
            break;
        }
      } else if (e.key === 'Escape') {
        setShowHelp(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, toggleDarkMode]);

  // All navigation items combined (main + more)
  const allNavItems = [
    ...navItems,
    ...moreItems
  ];

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
      {/* Enterprise SaaS Navbar - Inspired by Vercel/Linear/Stripe */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 z-50 flex-shrink-0">
        <div className="mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            {/* Left: Logo & Brand */}
            <div className="flex items-center space-x-3 flex-shrink-0">
              <div className="w-9 h-9 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-lg flex items-center justify-center shadow-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
              </div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl font-semibold text-gray-900 dark:text-white tracking-tight">
                  PixelStack
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded uppercase tracking-wider">
                  SDUI
                </span>
              </div>
            </div>
            
            {/* Center: Main Navigation with Scroll */}
            <nav className="flex items-center justify-center flex-1 px-8 overflow-hidden">
              <div className="flex items-center space-x-1 bg-gray-50 dark:bg-gray-900/50 rounded-lg p-1 overflow-x-auto max-w-full scrollbar-hide">
                {allNavItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) =>
                      `px-3 py-1.5 text-sm font-medium rounded-md transition-all duration-200 flex items-center space-x-2 whitespace-nowrap flex-shrink-0 ${
                        isActive
                          ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                          : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-800/50'
                      }`
                    }
                    title={item.shortcut ? `${item.label} (Ctrl+${item.shortcut})` : item.label}
                  >
                    <Icon name={item.icon} className="w-4 h-4 flex-shrink-0" />
                    <span className="text-xs lg:text-sm">{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </nav>

            {/* Right: Controls */}
            <div className="flex items-center space-x-2 flex-shrink-0">
              {/* Help Button */}
              <button
                onClick={() => setShowHelp(true)}
                className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 transition-all"
                title="Keyboard Shortcuts (Ctrl+/)"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </button>

              {/* Dark Mode Toggle */}
              <button
                onClick={toggleDarkMode}
                className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 transition-all"
                title={`${isDarkMode ? 'Light' : 'Dark'} Mode (Ctrl+D)`}
              >
                {isDarkMode ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                )}
              </button>

              {/* Settings/Profile placeholder */}
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-sm font-semibold cursor-pointer hover:shadow-lg transition-shadow">
                M
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Simplified Breadcrumb */}
      <div className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
        <div className="mx-auto px-6 py-2">
          <div className="flex items-center space-x-2 text-sm">
            <span className="text-gray-500 dark:text-gray-400">
              {allNavItems.find(item => item.path === location.pathname)?.label || 'Dashboard'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content - Flex 1 to fill remaining space */}
      <main className="flex-1 overflow-hidden">
        <Routes />
      </main>

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowHelp(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 max-w-md w-full m-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Keyboard Shortcuts</h3>
              <button
                onClick={() => setShowHelp(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Dashboard</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 1</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Playground</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 2</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Visual Editor</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 3</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Code Editor</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 4</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Components</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 5</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Effects</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 6</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Preview</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 7</kbd>
              </div>
              <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-300">Toggle Dark Mode</span>
                  <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + D</kbd>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">This Help</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + /</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Close Modal</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Esc</kbd>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer - Optional, can be removed if not needed */}
      {/* Uncomment if you need footer
      <footer className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex-shrink-0">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between text-xs">
            <p className="text-gray-500 dark:text-gray-400">
              PixelStack SDUI Engine v1.0.0
            </p>
            <p className="text-gray-400 dark:text-gray-500">
              © 2026 PixelStack
            </p>
          </div>
        </div>
      </footer>
      */}
    </div>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
