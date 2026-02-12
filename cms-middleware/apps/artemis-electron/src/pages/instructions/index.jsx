import React, { useState } from 'react';
import {
  BookOpen, Search, ChevronRight, FileText, Code, Settings,
  Zap, Target, Layers, ArrowRight, CheckCircle, Star,
  Clock, Users, Shield, Database, Server, Globe, Rocket, Activity, Terminal
} from 'lucide-react';

// Import modular components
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

const Instructions = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSection, setActiveSection] = useState('overview');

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
    {
      title: 'Quick Setup',
      description: 'Get started in under 5 minutes',
      icon: Rocket,
      color: 'from-blue-600 to-blue-700',
      action: 'quick-start'
    },
    {
      title: 'Database Infrastructure',
      description: 'Enterprise-grade database setup guide',
      icon: Database,
      color: 'from-green-600 to-green-700',
      action: 'database-guide'
    },
    {
      title: 'Components Tutorial',
      description: 'Learn to build custom components',
      icon: Layers,
      color: 'from-purple-600 to-purple-700',
      action: 'components-guide'
    },
    {
      title: 'API Documentation',
      description: 'Complete API and endpoints reference',
      icon: Code,
      color: 'from-orange-600 to-orange-700',
      action: 'api-docs'
    }
  ];

  const features = [
    {
      icon: Zap,
      title: 'High Performance',
      description: 'Fast processing optimized for maximum performance'
    },
    {
      icon: Shield,
      title: 'Advanced Security',
      description: 'Complete data protection with current security standards'
    },
    {
      icon: Globe,
      title: 'Global Scalability',
      description: 'Support for millions of concurrent users'
    },
    {
      icon: Database,
      title: 'Powerful Database',
      description: 'High-performance management of complex data'
    }
  ];

  return (
    <div className="h-full overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/20 to-indigo-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900">
      <div className="h-full overflow-y-auto">
        <div className="p-8 max-w-[1800px] mx-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-2xl">
                <BookOpen className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Instructions
                </h1>
                <p className="text-slate-600 dark:text-slate-400 text-lg mt-2">
                  Complete guide to using the PixelStack Enterprise platform
                </p>
              </div>
            </div>

            {/* Search Bar */}
            <div className="relative mb-8">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search instructions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl text-lg focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-12 gap-8">
            {/* Sidebar Navigation */}
            <div className="col-span-3">
              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 sticky top-8">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Table of Contents</h3>
                <nav className="space-y-2">
                  {sections.map((section) => {
                    const Icon = section.icon;
                    return (
                      <button
                        key={section.id}
                        onClick={() => setActiveSection(section.id)}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all ${
                          activeSection === section.id
                            ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span className="font-medium">{section.title}</span>
                        <ChevronRight className={`w-4 h-4 ml-auto transition-transform ${
                          activeSection === section.id ? 'rotate-90' : ''
                        }`} />
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* Main Content */}
            <div className="col-span-9">
              {/* Quick Actions */}
              <div className="grid grid-cols-2 gap-6 mb-8">
                {quickActions.map((action, index) => {
                  const Icon = action.icon;
                  return (
                    <div
                      key={index}
                      className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-6 hover:shadow-2xl transition-all cursor-pointer group"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className={`w-12 h-12 bg-gradient-to-r ${action.color} rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform`}>
                          <Icon className="w-6 h-6 text-white" />
                        </div>
                        <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
                      </div>
                      <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
                        {action.title}
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400">
                        {action.description}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Content Sections */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-8">
                {activeSection === 'overview' && (
                  <div>
                    <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-6">
                      Platform Overview
                    </h2>
                    <p className="text-lg text-slate-600 dark:text-slate-400 mb-8 leading-relaxed">
                      PixelStack Enterprise is a comprehensive platform for developing and managing modern applications, offering an unparalleled development experience through a combination of advanced tools and scalable architecture.
                    </p>

                    {/* Features Grid */}
                    <div className="grid grid-cols-2 gap-6 mb-8">
                      {features.map((feature, index) => {
                        const Icon = feature.icon;
                        return (
                          <div key={index} className="flex items-start gap-4 p-6 bg-slate-50 dark:bg-slate-700 rounded-xl">
                            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-xl flex items-center justify-center flex-shrink-0">
                              <Icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                                {feature.title}
                              </h4>
                              <p className="text-slate-600 dark:text-slate-400">
                                {feature.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Getting Started CTA */}
                    <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-8 text-white">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-2xl font-bold mb-2">Ready to get started?</h3>
                          <p className="text-blue-100 mb-4">
                            With quick setup, create your first project in under 5 minutes.
                          </p>
                          <button className="bg-white text-blue-600 px-6 py-3 rounded-xl font-semibold hover:bg-blue-50 transition-colors">
                            Get Started
                          </button>
                        </div>
                        <Rocket className="w-16 h-16 text-blue-200" />
                      </div>
                    </div>
                  </div>
                )}

                {activeSection === 'getting-started' && <GettingStarted />}
                {activeSection === 'architecture' && <ArchitectureOverview />}
                {activeSection === 'database-infrastructure' && <DatabaseInfrastructure />}
                {activeSection === 'project-structure' && <ProjectStructure />}
                {activeSection === 'docker-compose' && <DockerCompose />}
                {activeSection === 'api-reference' && <APIReference />}
                {activeSection === 'cli-usage' && <CLIUsage />}
                {activeSection === 'cli-tools' && <CLITools />}
                {activeSection === 'performance-monitoring' && <PerformanceMonitoring />}
                {activeSection === 'troubleshooting' && <Troubleshooting />}

                {/* Placeholder for other sections */}
                {['components', 'api', 'deployment'].includes(activeSection) && (
                  <div className="text-center py-16">
                    <FileText className="w-16 h-16 text-slate-400 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
                      Under development
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400">
                      This section will be completed soon.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Instructions;