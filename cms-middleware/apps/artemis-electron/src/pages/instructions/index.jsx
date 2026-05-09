// src/pages/instructions/index.jsx
import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen, Search, ChevronRight, Zap, Layers,
  Rocket, Terminal, Activity, Settings, Database,
  Globe, Code, FileText, Server, Star, ArrowRight, Sparkles, Command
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

// ==========================================
// Animation Presets (reusable, physics-based)
// ==========================================
const spring = { type: 'spring', stiffness: 100, damping: 20 };
const fadeInUp = {
  hidden: { opacity: 0, y: 12 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { ...spring, delay: i * 0.05 } })
};
const scaleIn = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: spring }
};

// ==========================================
// Sidebar Navigation Component
// ==========================================
function DocSidebar({ sections, activeSection, onSelect }) {
  return (
    <nav className="space-y-1">
      {sections.map((section, i) => {
        const Icon = section.icon;
        const isActive = activeSection === section.id;
        return (
          <motion.button
            key={section.id}
            variants={fadeInUp}
            custom={i}
            initial="hidden"
            animate="visible"
            onClick={() => onSelect(section.id)}
            whileTap={{ scale: 0.97 }}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-left transition-all text-sm group relative overflow-hidden ${
              isActive
                ? 'bg-white/10 text-white border border-white/15'
                : 'text-white/70 hover:text-white/80 hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            {isActive && (
              <motion.div
                layoutId="sidebar-active"
                className="absolute inset-0 bg-gradient-to-r from-blue-600/20 to-purple-600/10"
                transition={spring}
              />
            )}
            <Icon className={`w-4 h-4 relative z-10 ${isActive ? 'text-blue-400' : ''}`} />
            <span className="font-medium relative z-10">{section.title}</span>
            <motion.div
              animate={{ rotate: isActive ? 90 : 0 }}
              transition={{ duration: 0.2 }}
              className="ml-auto relative z-10"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </motion.div>
          </motion.button>
        );
      })}
    </nav>
  );
}

// ==========================================
// Bento Feature Card
// ==========================================
function BentoCard({ children, className = '', span = '', gradient = 'from-white/[0.02] to-white/[0.04]' }) {
  return (
    <motion.div
      variants={scaleIn}
      whileHover={{ y: -2 }}
      className={`relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br ${gradient} backdrop-blur-xl p-6 group ${span} ${className}`}
    >
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none">
        <div className="absolute -top-20 -right-20 w-40 h-40 bg-blue-500/5 rounded-full blur-3xl" />
      </div>
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

// ==========================================
// Search Bar Component
// ==========================================
function SearchBar({ value, onChange }) {
  const inputRef = useRef(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1, ...spring }}
      className="relative group"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-blue-500/10 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      <div className="relative flex items-center">
        <Search className="absolute left-4 w-5 h-5 text-white/25 group-hover:text-white/40 transition-colors" />
        <input
          ref={inputRef}
          type="text"
          placeholder='Search documentation... (Press "/" to focus)'
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') inputRef.current?.blur();
          }}
          className="w-full pl-12 pr-20 py-4 bg-white/[0.03] border border-white/[0.08] rounded-2xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all text-sm"
        />
        <div className="absolute right-4 flex items-center gap-2">
          <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-1 bg-white/[0.06] border border-white/[0.08] rounded-lg text-xs text-white/30 font-mono">
            <Command className="w-3 h-3" /> K
          </kbd>
        </div>
      </div>
    </motion.div>
  );
}

// ==========================================
// Main Instructions Page
// ==========================================
const Instructions = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSection, setActiveSection] = useState('overview');
  const contentRef = useRef(null);

  const sections = [
    { id: 'overview', title: 'Overview', icon: BookOpen },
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
    { title: 'Quick Setup', description: 'Up and running in 5 minutes', icon: Rocket, gradient: 'from-blue-500/20 to-blue-600/10', section: 'getting-started' },
    { title: 'Database Guide', description: 'Enterprise infrastructure setup', icon: Database, gradient: 'from-emerald-500/20 to-emerald-600/10', section: 'database-infrastructure' },
    { title: 'API Reference', description: 'Complete endpoints documentation', icon: Code, gradient: 'from-purple-500/20 to-purple-600/10', section: 'api-reference' },
    { title: 'CLI Tools', description: 'Master the command line', icon: Terminal, gradient: 'from-orange-500/20 to-orange-600/10', section: 'cli-tools' }
  ];

  const features = [
    { icon: Zap, title: 'High Performance', description: 'Optimized processing for maximum throughput' },
    { icon: Globe, title: 'Global Scalability', description: 'Support for millions of concurrent users' },
    { icon: Database, title: 'Powerful Database', description: 'High-performance complex data management' },
    { icon: Activity, title: 'Real-time Monitoring', description: 'Live metrics and performance insights' }
  ];

  const renderContent = () => {
    if (activeSection === 'overview') return <OverviewContent features={features} />;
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
      <div className="h-full overflow-hidden bg-[var(--color-background)] relative">
        {/* Ambient Background Orbs — دقیقاً مثل Plugin Dashboard */}
        <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-blue-600/10 to-purple-600/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-emerald-500/10 to-blue-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

        <div className="h-full overflow-y-auto" ref={contentRef}>
          <div className="w-full max-w-[1800px] mx-auto p-6 sm:p-8 relative z-10">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
            className="flex items-center gap-4 mb-8"
          >
            <motion.div
              whileHover={{ rotate: 12, scale: 1.08 }}
              className="w-14 h-14 bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-purple-500/15"
            >
              <BookOpen className="w-7 h-7 text-white" />
            </motion.div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight flex items-center gap-2">
                Instructions
                <Sparkles className="w-5 h-5 text-yellow-400" />
              </h1>
              <p className="text-sm text-white/70 mt-1">
                Complete guide to the Enterprise platform — documentation, tutorials, and API references
              </p>
            </div>
          </motion.div>

          {/* Search */}
          <SearchBar value={searchTerm} onChange={setSearchTerm} />

          {/* Spacer */}
          <div className="mb-8" />

          {/* Main Grid: Sidebar + Content */}
          <div className="grid grid-cols-12 gap-6">
            {/* Sidebar — Glassmorphism */}
            <div className="col-span-3">
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2, ...spring }}
                className="sticky top-8 bg-white/[0.02] backdrop-blur-xl border border-white/[0.06] rounded-2xl p-5"
              >
                <h3 className="text-xs font-semibold text-white/30 uppercase tracking-wider mb-4">
                  Table of Contents
                </h3>
                <DocSidebar
                  sections={sections}
                  activeSection={activeSection}
                  onSelect={(id) => {
                    setActiveSection(id);
                    contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </motion.div>
            </div>

            {/* Main Content */}
            <div className="col-span-9">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSection}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={spring}
                >
                  {/* Quick Actions Bento Grid (only on overview) */}
                  {activeSection === 'overview' && (
                    <div className="grid grid-cols-4 gap-4 mb-6">
                      {quickActions.map((action, i) => {
                        const Icon = action.icon;
                        return (
                          <BentoCard key={i} gradient={action.gradient}>
                            <div
                              onClick={() => setActiveSection(action.section)}
                              className="cursor-pointer"
                            >
                              <div className="flex items-center justify-between mb-3">
                                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${action.gradient} flex items-center justify-center`}>
                                  <Icon className="w-5 h-5 text-white" />
                                </div>
                                <ArrowRight className="w-4 h-4 text-white/20 group-hover:text-white/60 group-hover:translate-x-1 transition-all" />
                              </div>
                              <h3 className="text-base font-semibold text-white mb-1">{action.title}</h3>
                              <p className="text-xs text-white/60">{action.description}</p>
                            </div>
                          </BentoCard>
                        );
                      })}
                    </div>
                  )}

                  {/* Content Card */}
                  <div className="bg-white/[0.02] backdrop-blur-xl border border-white/[0.06] rounded-2xl p-8">
                    {renderContent()}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// Overview Content (inline — modular)
// ==========================================
function OverviewContent({ features }) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
    >
      <motion.h2
        variants={fadeInUp}
        className="text-3xl font-bold text-white mb-2"
      >
        Platform Overview
      </motion.h2>
      <motion.p
        variants={fadeInUp}
        className="text-base text-white/70 mb-8 leading-relaxed max-w-2xl"
      >
        A comprehensive platform for developing and managing modern applications, offering an unparalleled development experience through advanced tools and scalable architecture.
      </motion.p>

      {/* Features Bento Grid */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        {features.map((feature, i) => {
          const Icon = feature.icon;
          return (
            <motion.div
              key={i}
              variants={fadeInUp}
              custom={i}
              whileHover={{ y: -2 }}
              className="flex items-start gap-4 p-5 rounded-2xl bg-white/[0.03] border border-white/[0.05] hover:bg-white/[0.05] transition-colors group"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-500/15 transition-colors">
                <Icon className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-white mb-1">{feature.title}</h4>
                <p className="text-sm text-white/40">{feature.description}</p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* CTA */}
      <motion.div
        variants={scaleIn}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600/20 to-purple-600/20 border border-white/10 p-8"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-2xl font-bold text-white mb-2">Ready to get started?</h3>
            <p className="text-white/50 mb-4 max-w-md">
              Create your first project in under 5 minutes with our quick setup guide.
            </p>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="px-6 py-3 bg-white text-black rounded-xl font-semibold text-sm hover:bg-white/90 transition-colors inline-flex items-center gap-2"
            >
              Get Started <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>
          <Rocket className="w-16 h-16 text-white/10 hidden sm:block" />
        </div>
      </motion.div>
    </motion.div>
  );
}

export default Instructions;