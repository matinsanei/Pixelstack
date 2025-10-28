
import React from 'react';
import { ContainerIcon, DashboardIcon, DatabaseIcon, LogsIcon, RequestsIcon, SecurityIcon } from './IconComponents';

interface SidebarProps {
  activeView: string;
  setActiveView: (view: string) => void;
}

const NavItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
}> = ({ icon, label, isActive, onClick }) => (
  <li
    onClick={onClick}
    className={`flex items-center p-3 my-1 rounded-xl cursor-pointer transition-all duration-200 group ${
      isActive 
        ? 'bg-gradient-primary text-white shadow-glow scale-105' 
        : 'text-gray-400 hover:bg-gray-700/50 hover:text-white hover:translate-x-1'
    }`}
  >
    <div className={`transition-transform duration-200 ${isActive ? '' : 'group-hover:scale-110'}`}>
      {icon}
    </div>
    <span className="ml-4 font-semibold">{label}</span>
    {isActive && (
      <div className="ml-auto w-2 h-2 bg-white rounded-full"></div>
    )}
  </li>
);

export const Sidebar: React.FC<SidebarProps> = ({ activeView, setActiveView }) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <DashboardIcon /> },
    { id: 'containers', label: 'Containers', icon: <ContainerIcon /> },
    { id: 'logs', label: 'Logs', icon: <LogsIcon /> },
    { id: 'requests', label: 'API Requests', icon: <RequestsIcon /> },
    { id: 'database', label: 'Database', icon: <DatabaseIcon /> },
    { id: 'security', label: 'Security', icon: <SecurityIcon /> },
  ];

  return (
    <aside className="w-64 glass p-6 flex flex-col fixed h-full border-r-2 border-gray-700/50 backdrop-blur-xl z-20">
      {/* Logo Header */}
      <div className="flex items-center mb-10 animate-slide-in">
        <div className="w-12 h-12 bg-gradient-primary rounded-xl flex items-center justify-center mr-3 shadow-glow relative overflow-hidden">
          <div className="absolute inset-0 bg-white/20 animate-pulse-slow"></div>
          <svg className="w-7 h-7 text-white relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
          </svg>
        </div>
        <div>
          <h1 className="text-xl font-bold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">IgniteStack</h1>
          <p className="text-xs text-gray-500">Server Control</p>
        </div>
      </div>
      
      {/* Navigation */}
      <nav className="flex-1">
        <ul className="space-y-2">
          {navItems.map((item, index) => (
            <div key={item.id} style={{ animationDelay: `${index * 50}ms` }} className="animate-fade-in">
              <NavItem
                icon={item.icon}
                label={item.label}
                isActive={activeView === item.id}
                onClick={() => setActiveView(item.id)}
              />
            </div>
          ))}
        </ul>
      </nav>
      
      {/* Status Footer */}
      <div className="mt-auto p-4 glass-card bg-gradient-success/10 border-accent-500/30 text-center animate-fade-in">
        <p className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-2">System Status</p>
        <div className="flex items-center justify-center gap-2">
          <div className="relative">
            <div className="w-3 h-3 rounded-full bg-accent-500"></div>
            <div className="absolute top-0 left-0 w-3 h-3 rounded-full bg-accent-500 animate-ping"></div>
          </div>
          <p className="text-sm font-bold text-accent-400">Operational</p>
        </div>
      </div>
    </aside>
  );
};
