import React, { useEffect, useState, useRef, useCallback } from "react";
import { BrowserRouter as Router, NavLink, useLocation, useNavigate } from "react-router-dom";
import Routes from "./Routes.pixelstack";
import { useDarkMode } from "./hooks/useDarkMode";
import Icon from "./components/Icon";
import "./styles/index.css";
/**
 * PixelStack SDUI Admin Panel - Enterprise Edition
 * 
 * Professional, feature-rich admin interface for Server-Driven UI management
 * Enterprise-grade enhancements:
 * - Advanced navigation with dropdowns and overflow menus
 * - Global search modal (Ctrl+K)
 * - Notifications center
 * - User profile dropdown
 * - Responsive mobile menu
 * - Breadcrumb navigation
 * - Keyboard shortcuts for power users
 * - Smooth animations and transitions
 * 
 * Keyboard Shortcuts:
 * - Ctrl+1: Dashboard
 * - Ctrl+2: Instructions
 * - Ctrl+3: Playground
 * - Ctrl+4: Visual Editor
 * - Ctrl+5: Plugins
 * - Ctrl+6: A/B Testing
 * - Ctrl+K: Open Search
 * - Ctrl+D: Toggle Dark Mode
 * - Ctrl+/: Show Help
 * - Esc: Close Modals
 */

// Helper: Close dropdowns when clicking outside
const useClickOutside = (ref, handler) => {
  useEffect(() => {
    const listener = (event) => {
      if (!ref.current || ref.current.contains(event.target)) return;
      handler(event);
    };
    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);
    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
    };
  }, [ref, handler]);
};

// Mock notifications data
const MOCK_NOTIFICATIONS = [
  { id: 1, title: "New component published", message: "ButtonGroup v2.0.0 is now available", time: "5 min ago", read: false, type: "success" },
  { id: 2, title: "A/B Test completed", message: "Hero section variant B wins by 23%", time: "1 hour ago", read: false, type: "info" },
  { id: 3, title: "Deployment successful", message: "Production environment updated", time: "3 hours ago", read: true, type: "success" },
  { id: 4, title: "API rate limit warning", message: "You're approaching 80% of your quota", time: "Yesterday", read: true, type: "warning" },
];

// Mock search results (pages & commands)
const SEARCH_RESULTS = [
  { id: 1, type: "page", label: "Dashboard", path: "/", icon: "home", shortcut: "1" },
  { id: 2, type: "page", label: "Instructions", path: "/instructions", icon: "book", shortcut: "2" },
  { id: 3, type: "page", label: "Playground", path: "/playground", icon: "gamepad", shortcut: "3" },
  { id: 4, type: "page", label: "Visual Editor", path: "/visual-editor", icon: "palette", shortcut: "4" },
  { id: 5, type: "page", label: "Plugins", path: "/plugins", icon: "zap", shortcut: "5" },
  { id: 6, type: "page", label: "A/B Testing", path: "/ab-testing", icon: "target", shortcut: "6" },
  { id: 7, type: "action", label: "Toggle Dark Mode", action: "darkMode", icon: "moon", shortcut: "D" },
  { id: 8, type: "action", label: "Show Keyboard Shortcuts", action: "help", icon: "help-circle", shortcut: "/" },
];

function AppContent() {
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const location = useLocation();
  const navigate = useNavigate();
  
  // UI State
  const [showHelp, setShowHelp] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS);
  
  // Refs for dropdowns
  const notificationsRef = useRef(null);
  const userMenuRef = useRef(null);
  const searchInputRef = useRef(null);
  const mobileMenuRef = useRef(null);
  
  // Close dropdowns on outside click
  useClickOutside(notificationsRef, () => setShowNotifications(false));
  useClickOutside(userMenuRef, () => setShowUserMenu(false));
  useClickOutside(mobileMenuRef, () => setShowMobileMenu(false));
  
  // Count unread notifications
  const unreadCount = notifications.filter(n => !n.read).length;
  
  // Mark notification as read
  const markAsRead = (id) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };
  
  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };
  
  // Navigation items
  const mainNavItems = [
    { path: '/', label: 'Dashboard', icon: 'home', shortcut: '1' },
    { path: '/instructions', label: 'Instructions', icon: 'book', shortcut: '2' },
    { path: '/playground', label: 'Playground', icon: 'gamepad', shortcut: '3' },
    { path: '/visual-editor', label: 'Visual Editor', icon: 'palette', shortcut: '4' },
    { path: '/plugins', label: 'Plugins', icon: 'zap', shortcut: '5' },
    { path: '/ab-testing', label: 'A/B Testing', icon: 'target', shortcut: '6' },
  ];
  
  // Secondary/overflow nav items for "More" dropdown
  const moreNavItems = [
    { path: '/analytics', label: 'Analytics', icon: 'trending-up', shortcut: '7' },
    { path: '/audit-logs', label: 'Audit Logs', icon: 'file-text', shortcut: '8' },
    { path: '/api-tokens', label: 'API Tokens', icon: 'key', shortcut: '9' },
    { path: '/settings', label: 'Settings', icon: 'settings', shortcut: '0' },
  ];
  
  // Breadcrumb generation
  const getBreadcrumbs = () => {
    const paths = location.pathname.split('/').filter(Boolean);
    const breadcrumbs = [{ label: 'Home', path: '/' }];
    let currentPath = '';
    paths.forEach((segment, index) => {
      currentPath += `/${segment}`;
      const navItem = [...mainNavItems, ...moreNavItems].find(item => item.path === currentPath);
      breadcrumbs.push({
        label: navItem ? navItem.label : segment.charAt(0).toUpperCase() + segment.slice(1),
        path: currentPath,
        isLast: index === paths.length - 1
      });
    });
    return breadcrumbs;
  };
  
  const breadcrumbs = getBreadcrumbs();
  
  // Search handler
  const handleSearch = useCallback((query) => {
    if (!query.trim()) return SEARCH_RESULTS;
    const lowerQuery = query.toLowerCase();
    return SEARCH_RESULTS.filter(item => 
      item.label.toLowerCase().includes(lowerQuery)
    );
  }, []);
  
  const filteredSearchResults = handleSearch(searchQuery);
  
  const executeSearchResult = (result) => {
    setShowSearch(false);
    setSearchQuery("");
    if (result.type === "page" && result.path) {
      navigate(result.path);
    } else if (result.type === "action") {
      switch (result.action) {
        case "darkMode":
          toggleDarkMode();
          break;
        case "help":
          setShowHelp(true);
          break;
        default:
          break;
      }
    }
  };
  
  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl/Cmd + key
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case '1': e.preventDefault(); navigate('/'); break;
          case '2': e.preventDefault(); navigate('/instructions'); break;
          case '3': e.preventDefault(); navigate('/playground'); break;
          case '4': e.preventDefault(); navigate('/visual-editor'); break;
          case '5': e.preventDefault(); navigate('/plugins'); break;
          case '6': e.preventDefault(); navigate('/ab-testing'); break;
          case '7': e.preventDefault(); navigate('/analytics'); break;
          case '8': e.preventDefault(); navigate('/audit-logs'); break;
          case '9': e.preventDefault(); navigate('/api-tokens'); break;
          case '0': e.preventDefault(); navigate('/settings'); break;
          case 'k':
          case 'K':
            e.preventDefault();
            setShowSearch(true);
            setTimeout(() => searchInputRef.current?.focus(), 100);
            break;
          case 'd':
          case 'D':
            e.preventDefault();
            toggleDarkMode();
            break;
          case '/':
          case '?':
            e.preventDefault();
            setShowHelp(true);
            break;
          default: break;
        }
      } else if (e.key === 'Escape') {
        setShowHelp(false);
        setShowSearch(false);
        setShowNotifications(false);
        setShowUserMenu(false);
        setShowMobileMenu(false);
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, toggleDarkMode]);
  
  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
      {/* Enterprise Navbar */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-50 flex-shrink-0">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo & Brand */}
            <div className="flex items-center space-x-3 flex-shrink-0">
              <img
                src="/pixelstack-logo.png"
                alt="PixelStack Logo"
                className="w-10 h-10 object-cover rounded-lg"
                style={{ imageRendering: '-webkit-optimize-contrast' }}
              />
              <div className="hidden sm:flex items-center space-x-2">
                <h1 className="text-xl font-semibold text-gray-900 dark:text-white tracking-tight">
                  PixelStack
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full uppercase tracking-wider">
                  Enterprise
                </span>
              </div>
            </div>
            
            {/* Desktop Navigation - Center */}
            <nav className="hidden lg:flex items-center justify-center flex-1 px-4 overflow-x-auto">
              <div className="flex items-center space-x-1 bg-gray-50 dark:bg-gray-900/50 rounded-lg p-1">
                {mainNavItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) =>
                      `px-3 py-1.5 text-sm font-medium rounded-md transition-all duration-200 flex items-center space-x-2 whitespace-nowrap ${
                        isActive
                          ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                          : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-800/50'
                      }`
                    }
                    title={`${item.label} (Ctrl+${item.shortcut})`}
                  >
                    <Icon name={item.icon} className="w-4 h-4" />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
                
                {/* More Dropdown */}
                <div className="relative">
                  <button
                    className="px-3 py-1.5 text-sm font-medium rounded-md transition-all duration-200 flex items-center space-x-2 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-800/50"
                    onClick={() => setShowMobileMenu(prev => !prev)} // Reusing state for demo, ideally separate
                  >
                    <Icon name="more-horizontal" className="w-4 h-4" />
                    <span>More</span>
                  </button>
                </div>
              </div>
            </nav>
            
            {/* Right Section: Search, Notifications, User */}
            <div className="flex items-center space-x-1 sm:space-x-2 flex-shrink-0">
              {/* Search Button (Desktop) */}
              <button
                onClick={() => setShowSearch(true)}
                className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-lg text-sm text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700/50 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all"
                title="Search (Ctrl+K)"
              >
                <Icon name="search" className="w-4 h-4" />
                <span className="hidden lg:inline">Search...</span>
                <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-xs font-mono bg-white dark:bg-gray-800 rounded border border-gray-300 dark:border-gray-600">
                  ⌘K
                </kbd>
              </button>
              
              {/* Mobile Search Icon */}
              <button
                onClick={() => setShowSearch(true)}
                className="md:hidden p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700"
              >
                <Icon name="search" className="w-5 h-5" />
              </button>
              
              {/* Notifications */}
              <div className="relative" ref={notificationsRef}>
                <button
                  onClick={() => setShowNotifications(prev => !prev)}
                  className="relative p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 transition-all"
                  title="Notifications"
                >
                  <Icon name="bell" className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                  )}
                </button>
                
                {/* Notifications Dropdown */}
                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden z-50">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                      <h3 className="font-semibold text-gray-900 dark:text-white">Notifications</h3>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllAsRead}
                          className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400"
                        >
                          Mark all as read
                        </button>
                      )}
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                          No notifications
                        </div>
                      ) : (
                        notifications.map(notif => (
                          <div
                            key={notif.id}
                            className={`px-4 py-3 border-b border-gray-100 dark:border-gray-700 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors ${!notif.read ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}
                            onClick={() => markAsRead(notif.id)}
                          >
                            <div className="flex items-start space-x-3">
                              <div className={`flex-shrink-0 w-2 h-2 mt-2 rounded-full ${!notif.read ? 'bg-blue-500' : 'bg-transparent'}`} />
                              <div className="flex-1">
                                <p className="text-sm font-medium text-gray-900 dark:text-white">{notif.title}</p>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{notif.message}</p>
                                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{notif.time}</p>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="px-4 py-2 border-t border-gray-200 dark:border-gray-700 text-center">
                      <button className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400">
                        View all notifications
                      </button>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Help Button */}
              <button
                onClick={() => setShowHelp(true)}
                className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 transition-all"
                title="Keyboard Shortcuts (Ctrl+/)"
              >
                <Icon name="help-circle" className="w-5 h-5" />
              </button>
              
              {/* Dark Mode Toggle */}
              <button
                onClick={toggleDarkMode}
                className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 transition-all"
                title={`${isDarkMode ? 'Light' : 'Dark'} Mode (Ctrl+D)`}
              >
                {isDarkMode ? (
                  <Icon name="sun" className="w-5 h-5" />
                ) : (
                  <Icon name="moon" className="w-5 h-5" />
                )}
              </button>
              
              {/* User Menu */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setShowUserMenu(prev => !prev)}
                  className="flex items-center space-x-2 focus:outline-none"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-sm font-semibold shadow-md hover:shadow-lg transition-shadow">
                    JD
                  </div>
                  <Icon name="chevron-down" className="hidden sm:block w-4 h-4 text-gray-500 dark:text-gray-400" />
                </button>
                
                {/* User Dropdown */}
                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                      <p className="text-sm font-medium text-gray-900 dark:text-white">John Doe</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">john.doe@pixelstack.io</p>
                    </div>
                    <div className="py-1">
                      <button className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-2">
                        <Icon name="user" className="w-4 h-4" />
                        <span>Profile</span>
                      </button>
                      <button className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-2">
                        <Icon name="settings" className="w-4 h-4" />
                        <span>Account Settings</span>
                      </button>
                      <button className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-2">
                        <Icon name="shield" className="w-4 h-4" />
                        <span>Security</span>
                      </button>
                      <hr className="my-1 border-gray-200 dark:border-gray-700" />
                      <button className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-2">
                        <Icon name="log-out" className="w-4 h-4" />
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Mobile Menu Button */}
              <button
                onClick={() => setShowMobileMenu(prev => !prev)}
                className="lg:hidden p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700"
              >
                <Icon name="menu" className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
        
        {/* Mobile Navigation Menu */}
        {showMobileMenu && (
          <div ref={mobileMenuRef} className="lg:hidden bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 py-2 px-4 shadow-lg">
            <div className="flex flex-col space-y-1">
              {[...mainNavItems, ...moreNavItems].map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setShowMobileMenu(false)}
                  className={({ isActive }) =>
                    `px-3 py-2 text-sm font-medium rounded-md transition-all duration-200 flex items-center space-x-2 ${
                      isActive
                        ? 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white'
                        : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-700/50'
                    }`
                  }
                >
                  <Icon name={item.icon} className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        )}
      </header>
      
      {/* Breadcrumb Bar */}
      <div className="bg-white/50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 lg:px-8 py-2 flex-shrink-0">
        <div className="flex items-center space-x-2 text-sm">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.path}>
              {idx > 0 && <Icon name="chevron-right" className="w-3 h-3 text-gray-400" />}
              {crumb.isLast ? (
                <span className="text-gray-600 dark:text-gray-400 font-medium">{crumb.label}</span>
              ) : (
                <NavLink to={crumb.path} className="text-gray-500 hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-300 transition-colors">
                  {crumb.label}
                </NavLink>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
      
      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <Routes />
      </main>
      
      {/* Search Modal */}
      {showSearch && (
        <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 pt-20 px-4" onClick={() => setShowSearch(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-2">
                <Icon name="search" className="w-5 h-5 text-gray-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search pages, commands, settings..."
                  className="flex-1 bg-transparent outline-none text-gray-900 dark:text-white placeholder-gray-400"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                />
                <kbd className="px-2 py-1 text-xs font-mono bg-gray-100 dark:bg-gray-700 rounded text-gray-500 dark:text-gray-400">ESC</kbd>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {filteredSearchResults.length === 0 ? (
                <div className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                  No results found for "{searchQuery}"
                </div>
              ) : (
                filteredSearchResults.map(result => (
                  <button
                    key={result.id}
                    onClick={() => executeSearchResult(result)}
                    className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors text-left border-b border-gray-100 dark:border-gray-700 last:border-0"
                  >
                    <div className="flex items-center space-x-3">
                      <Icon name={result.icon} className="w-4 h-4 text-gray-500" />
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{result.label}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">{result.type}</p>
                      </div>
                    </div>
                    {result.shortcut && (
                      <kbd className="px-2 py-1 text-xs font-mono bg-gray-100 dark:bg-gray-700 rounded text-gray-500 dark:text-gray-400">
                        Ctrl+{result.shortcut}
                      </kbd>
                    )}
                  </button>
                ))
              )}
            </div>
            <div className="p-3 bg-gray-50 dark:bg-gray-900/50 text-xs text-gray-500 dark:text-gray-400 flex justify-between">
              <span>Navigate with ↑ ↓ • Enter to select</span>
              <span>⌘K to open</span>
            </div>
          </div>
        </div>
      )}
      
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
                <Icon name="x" className="w-6 h-6" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Dashboard</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 1</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Instructions</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 2</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Playground</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 3</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Visual Editor</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 4</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Plugins</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 5</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">A/B Testing</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + 6</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Open Search</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + K</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Toggle Dark Mode</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + D</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">This Help</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Ctrl + /</kbd>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">Close Modals</span>
                <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white font-mono text-xs">Esc</kbd>
              </div>
            </div>
          </div>
        </div>
      )}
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