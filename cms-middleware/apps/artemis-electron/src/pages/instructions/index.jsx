// src/pages/instructions/index.jsx
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen, ChevronRight, Zap, Layers,
  Rocket, Terminal, Activity, Settings, Database,
  Globe, Code, FileText, Server, ArrowRight, Sparkles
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

// ==========================================
// Animation Presets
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
// Sidebar Navigation (با تغییرات جزئی پالت رنگی)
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
                className="absolute inset-0 bg-gradient-to-r from-purple-600/30 to-blue-600/20"
                transition={spring}
              />
            )}
            <Icon className={`w-4 h-4 relative z-10 ${isActive ? 'text-purple-400' : ''}`} />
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
// Bento Feature Card (Enterprise-Grade Glassmorphism 2.0)
// ==========================================
function BentoCard({ children, className = '', span = '', gradient = 'from-purple-500/10 to-blue-500/10', isLarge = false, showCircuit = true }) {
  return (
    <motion.div
      variants={scaleIn}
      whileHover={{ y: -4, scale: 1.01 }}
      className={`relative overflow-hidden rounded-3xl border bg-white/[0.02] backdrop-blur-2xl p-6 group cursor-pointer ${span} ${className}`}
      style={{ borderColor: 'rgba(147, 51, 234, 0.15)' }}
    >
      {/* پس‌زمینه هاله‌ای (Aurora Gradient) */}
      <div className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-all duration-700 bg-gradient-to-br ${gradient}`} />
      
      {/* خطوط مدارگونه تزئینی (Circuit Style Graphics) */}
      {showCircuit && (
        <svg className="absolute inset-0 w-full h-full opacity-10 group-hover:opacity-30 transition-opacity duration-500 pointer-events-none" viewBox="0 0 400 200" fill="none">
          <path d="M0 100 Q100 50, 200 100 T400 50" stroke="currentColor" strokeWidth="1" className="text-purple-500" />
          <path d="M50 150 Q150 120, 250 150 T450 120" stroke="currentColor" strokeWidth="0.5" className="text-blue-400" />
          {isLarge && (
            <>
              <circle cx="350" cy="30" r="20" stroke="currentColor" strokeWidth="0.5" className="text-purple-400" />
              <circle cx="50" cy="170" r="15" stroke="currentColor" strokeWidth="0.5" className="text-blue-400" />
            </>
          )}
        </svg>
      )}

      {/* هایلایت مرزی (Border Highlight) */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-blue-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

      {/* المان تزئینی رعد و برق (انرژی درونی) */}
      <motion.div
        className="absolute top-5 right-5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        initial={{ scale: 0 }}
        whileHover={{ scale: 1 }}
      >
        <Sparkles className="w-5 h-5 text-purple-400 drop-shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
      </motion.div>

      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

// ==========================================
// Main Instructions Page
// ==========================================
const Instructions = () => {
  const [activeSection, setActiveSection] = useState('overview');
  const mainContentRef = useRef(null);
  const sidebarRef = useRef(null);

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
    { 
      title: 'Quick Setup', 
      description: 'Get your enterprise environment running in under 5 minutes with our streamlined configuration wizard.', 
      icon: Rocket, 
      gradient: 'from-purple-600/30 to-blue-600/20',
      section: 'getting-started',
      isLarge: true
    },
    { 
      title: 'Database Guide', 
      description: 'Deep dive into enterprise-grade infrastructure setup, replication, and optimization.', 
      icon: Database, 
      gradient: 'from-blue-600/30 to-purple-600/20',
      section: 'database-infrastructure',
      isLarge: false
    },
    { 
      title: 'API Reference', 
      description: 'Explore our complete REST and GraphQL API endpoints with interactive documentation.', 
      icon: Code, 
      gradient: 'from-purple-500/30 to-blue-500/20',
      section: 'api-reference',
      isLarge: false
    },
    { 
      title: 'CLI Tools', 
      description: 'Master the command line with powerful tools for automation, deployment, and management.', 
      icon: Terminal, 
      gradient: 'from-blue-500/30 to-purple-500/20',
      section: 'cli-tools',
      isLarge: false
    }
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

  const handleSectionChange = (id) => {
    setActiveSection(id);
    // اسکرول به بالای محتوای اصلی
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    // کانتینر اصلی با ارتفاع کامل صفحه و overflow پنهان
    <div className="absolute inset-0 w-full bg-[#050505] overflow-hidden ">
      {/* Ambient Background Orbs */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-purple-600/20 to-blue-600/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-purple-500/20 to-blue-500/20 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      {/* 
        لایه اسکرول اصلی - فقط این لایه overflow-y-auto داره
        نکته مهم: sticky فقط توی کانتینری کار میکنه که overflow visible باشه
        و parent مستقیمش اسکرول داشته باشه
      */}
      <div className="h-full w-full overflow-y-auto relative z-10  " ref={mainContentRef}>
        <div className="w-full max-w-[1800px] mx-auto p-6 sm:p-8 min-h-full mt-18">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
            className="flex items-center gap-4 mb-8"
          >
            <div className="w-14 h-14 bg-white/[0.03] border border-purple-500/30 rounded-2xl flex items-center justify-center backdrop-blur-md shadow-[0_0_20px_rgba(168,85,247,0.2)]">
              <BookOpen className="w-7 h-7 text-purple-400" />
            </div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight flex items-center gap-2">
                Instructions
                <Sparkles className="w-5 h-5 text-purple-400" />
              </h1>
              <p className="text-sm text-white/60 mt-1">
                Enterprise Platform Documentation — Complete guides, tutorials & API references
              </p>
            </div>
          </motion.div>

          <div className="mb-8" />

          {/* Main Grid with Sticky Sidebar */}
          <div className="grid grid-cols-12 gap-6">
            {/* 
              سایدبار استیکی
              - parent مستقیم (grid container) نباید overflow hidden باشه
              - top-8 فاصله از بالای صفحه موقع اسکرول
              - align-self-start لازمه برای sticky توی grid
            */}
            <div className="col-span-3">
              <div 
                ref={sidebarRef}
                className="sticky top-8"
                style={{ 
                  position: 'sticky',
                  alignSelf: 'start'
                }}
              >
                <motion.div
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2, ...spring }}
                  className="bg-white/[0.01] backdrop-blur-xl border border-purple-500/20 rounded-2xl p-5"
                >
                  <h3 className="text-xs font-semibold text-purple-400/60 uppercase tracking-wider mb-4">
                    Documentation
                  </h3>
                  <DocSidebar
                    sections={sections}
                    activeSection={activeSection}
                    onSelect={handleSectionChange}
                  />
                </motion.div>
              </div>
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
                  {/* Quick Actions (Bento Grid Layout) */}
                  {activeSection === 'overview' && (
                    <div className="grid grid-cols-6 gap-4 mb-6">
                      {quickActions.map((action, i) => {
                        const Icon = action.icon;
                        const layoutClasses = action.isLarge
                          ? 'col-span-3 row-span-3'
                          : 'col-span-3';
                        
                        return (
                          <BentoCard
                            key={i}
                            gradient={action.gradient}
                            isLarge={action.isLarge}
                            span={layoutClasses}
                          >
                            <div
                              onClick={() => handleSectionChange(action.section)}
                              className="cursor-pointer h-full flex flex-col justify-between"
                            >
                              <div>
                                <div className="flex items-center justify-between mb-4">
                                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${action.gradient} flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.4)] backdrop-blur-sm border border-white/20`}>
                                    <Icon className={`w-6 h-6 text-white drop-shadow-lg ${action.isLarge ? 'text-purple-200' : 'text-white'}`} />
                                  </div>
                                  <motion.div
                                    whileHover={{ x: 4 }}
                                    className="bg-white/10 rounded-full p-1.5 group-hover:bg-purple-500/20 transition-colors"
                                  >
                                    <ArrowRight className="w-4 h-4 text-white/70 group-hover:text-purple-300" />
                                  </motion.div>
                                </div>
                                <h3 className={`font-bold text-white/95 mb-2 group-hover:text-transparent group-hover:bg-gradient-to-r group-hover:from-purple-300 group-hover:to-blue-300 group-hover:bg-clip-text transition-all ${action.isLarge ? 'text-xl' : 'text-lg'}`}>
                                  {action.title}
                                </h3>
                                <p className="text-sm text-white/60 group-hover:text-white/80 transition-colors leading-relaxed">
                                  {action.description}
                                </p>
                              </div>
                              {action.isLarge && (
                                <div className="mt-4 flex items-center gap-2 text-xs text-purple-400/80 group-hover:text-purple-300 transition-colors">
                                  <span>Explore documentation</span>
                                  <motion.div
                                    animate={{ x: [0, 4, 0] }}
                                    transition={{ repeat: Infinity, duration: 1.5 }}
                                  >
                                    <ChevronRight className="w-3 h-3" />
                                  </motion.div>
                                </div>
                              )}
                            </div>
                          </BentoCard>
                        );
                      })}
                    </div>
                  )}

                  {/* Content Card */}
                  <div className="bg-white/[0.01] backdrop-blur-xl border border-purple-500/20 rounded-2xl p-8 min-h-[600px] mb-10">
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

export default Instructions;