import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen, ChevronRight, Zap, Layers,
  Rocket, Terminal, Activity, Settings, Database,
  Globe, Code, FileText, Server, ArrowRight
} from 'lucide-react';

import GettingStarted from './components/GettingStarted';
import CLIUsage from './components/CLIUsage';
import ArchitectureOverview from './components/ArchitectureOverview';
import Troubleshooting from './components/Troubleshooting';
import ProjectStructure from './components/ProjectStructure';
import DatabaseInfrastructure from './components/DatabaseInfrastructure';
import PerformanceMonitoring from './components/PerformanceMonitoring';
import CLITools from './components/CLITools';
import DockerCompose from './components/DockerCompose';
import APIReference from './components/APIReference';
import QuickLinks from './components/QuickLinks';

const spring = { type: 'spring', stiffness: 100, damping: 20 };

function DocSidebar({ sections, activeSection, onSelect }) {
  return (
    <nav className="space-y-1">
      {sections.map((section) => {
        const Icon = section.icon;
        const isActive = activeSection === section.id;
        return (
          <button
            key={section.id}
            onClick={() => onSelect(section.id)}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-md text-left transition-all text-sm ${
              isActive
                ? 'bg-white/[0.08] text-white border border-white/[0.1]'
                : 'text-white/60 hover:text-white/80 hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? 'text-purple-400' : ''}`} />
            <span className="font-medium">{section.title}</span>
            <ChevronRight className={`w-3.5 h-3.5 ml-auto transition-transform ${isActive ? 'rotate-90' : ''}`} />
          </button>
        );
      })}
    </nav>
  );
}

function BentoCard({ children, className = '', span = '', isLarge = false }) {
  return (
    <div className={`rounded-lg border border-white/[0.08] bg-white/[0.03] p-5 hover:bg-white/[0.05] transition-all ${span} ${className}`}>
      {children}
    </div>
  );
}

const Instructions = () => {
  const [activeSection, setActiveSection] = useState('overview');

  const sections = [
    { id: 'overview', title: 'Quick Links', icon: BookOpen },
    { id: 'getting-started', title: 'Getting Started', icon: Zap },
    { id: 'architecture', title: 'Architecture', icon: Layers },
    { id: 'database-infrastructure', title: 'Database Infrastructure', icon: Database },
    { id: 'project-structure', title: 'Project Structure', icon: FileText },
    { id: 'docker-compose', title: 'Docker Compose', icon: Server },
    { id: 'api-reference', title: 'API Reference', icon: Globe },
    { id: 'cli-usage', title: 'CLI Usage', icon: Code },
    { id: 'cli-tools', title: 'CLI Tools', icon: Terminal },
    { id: 'performance-monitoring', title: 'Performance Monitoring', icon: Activity },
    { id: 'troubleshooting', title: 'Troubleshooting', icon: Settings }
  ];

  const quickActions = [
    { title: 'Quick Setup', description: 'Get your environment running in under 5 minutes.', icon: Rocket, section: 'getting-started', isLarge: true },
    { title: 'Database Guide', description: 'Infrastructure setup, replication, and optimization.', icon: Database, section: 'database-infrastructure' },
    { title: 'API Reference', description: 'REST and GraphQL API endpoints documentation.', icon: Code, section: 'api-reference' },
    { title: 'CLI Tools', description: 'Command line tools for automation and management.', icon: Terminal, section: 'cli-tools' },
  ];

  const renderContent = () => {
    if (activeSection === 'overview') return <QuickLinks />;
    if (activeSection === 'getting-started') return <GettingStarted />;
    if (activeSection === 'architecture') return <ArchitectureOverview />;
    if (activeSection === 'database-infrastructure') return <DatabaseInfrastructure />;
    if (activeSection === 'project-structure') return <ProjectStructure />;
    if (activeSection === 'docker-compose') return <DockerCompose />;
    if (activeSection === 'api-reference') return <APIReference />;
    if (activeSection === 'cli-usage') return <CLIUsage />;
    if (activeSection === 'cli-tools') return <CLITools />;
    if (activeSection === 'performance-monitoring') return <PerformanceMonitoring />;
    if (activeSection === 'troubleshooting') return <Troubleshooting />;
    return null;
  };

  return (
    <div className="w-full min-h-screen bg-[#050505]">
      <div className="w-full max-w-8xl mx-auto p-4 sm:p-6 lg:p-8 mt-4">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-white/[0.04] border border-white/[0.08] rounded-lg flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Instructions</h1>
            <p className="text-sm text-white/40 mt-0.5">Platform Documentation</p>
          </div>
        </div>

        {/* Main Content with Sidebar */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar */}
          <div className="hidden lg:block lg:w-56 flex-shrink-0">
            <div className="sticky top-8">
              <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-4">
                <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">
                  Documentation
                </h3>
                <DocSidebar sections={sections} activeSection={activeSection} onSelect={setActiveSection} />
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={spring}
              >
                {/* Quick Actions */}
                {activeSection === 'overview' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                    {quickActions.map((action, i) => {
                      const Icon = action.icon;
                      return (
                        <BentoCard key={i} span={action.isLarge ? 'sm:col-span-2' : ''} isLarge={action.isLarge}>
                          <div onClick={() => setActiveSection(action.section)} className="cursor-pointer">
                            <div className="flex items-center justify-between mb-3">
                              <div className="w-10 h-10 rounded-lg bg-white/[0.06] border border-white/[0.08] flex items-center justify-center">
                                <Icon className="w-5 h-5 text-white/60" />
                              </div>
                              <ArrowRight className="w-4 h-4 text-white/30" />
                            </div>
                            <h3 className="font-semibold text-white/90 mb-1">{action.title}</h3>
                            <p className="text-sm text-white/40 leading-relaxed">{action.description}</p>
                          </div>
                        </BentoCard>
                      );
                    })}
                  </div>
                )}

                {/* Content Card */}
                <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-4 sm:p-6 lg:p-8 min-h-[400px] sm:min-h-[600px] mb-10">
                  {renderContent()}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Instructions;
