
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
    className={`flex items-center p-3 my-1 rounded-lg cursor-pointer transition-all duration-200 ${
      isActive ? 'bg-primary text-white shadow-lg' : 'text-gray-400 hover:bg-gray-700 hover:text-white'
    }`}
  >
    {icon}
    <span className="ml-4 font-medium">{label}</span>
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
    <aside className="w-64 bg-gray-800 p-4 flex flex-col fixed h-full border-r border-gray-700">
      <div className="flex items-center mb-8">
        <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center mr-3">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 9l4-4 4 4m0 6l-4 4-4-4"></path></svg>
        </div>
        <h1 className="text-xl font-bold text-white">Server Control</h1>
      </div>
      <nav>
        <ul>
          {navItems.map(item => (
            <NavItem
              key={item.id}
              icon={item.icon}
              label={item.label}
              isActive={activeView === item.id}
              onClick={() => setActiveView(item.id)}
            />
          ))}
        </ul>
      </nav>
      <div className="mt-auto p-4 bg-gray-900 rounded-lg text-center">
        <p className="text-sm text-gray-400">Server Status</p>
        <div className="flex items-center justify-center mt-2 gap-2">
            <div className="relative w-3 h-3 rounded-full bg-accent">
                <div className="absolute top-0 left-0 w-3 h-3 rounded-full bg-accent animate-pulse-fast"></div>
            </div>
            <p className="text-lg font-semibold text-accent">All Systems Normal</p>
        </div>
      </div>
    </aside>
  );
};
