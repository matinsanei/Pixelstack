import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Code, Palette, BarChart, ArrowRight, Zap, Layers, Rocket, Globe, Briefcase, LayoutDashboard } from 'lucide-react';

/**
 * Quick Start Page
 * Compact landing page optimized for desktop application
 */
const QuickStart = () => {
  const navigate = useNavigate();

  const quickActions = [
    {
      icon: <Sparkles size={20} />,
      title: 'Browse Templates',
      description: 'Start with a premium template',
      color: 'bg-blue-500',
      action: () => navigate('/template-gallery'),
    },
    {
      icon: <Code size={20} />,
      title: 'Component Playground',
      description: 'Experiment with components',
      color: 'bg-purple-500',
      action: () => navigate('/component-playground'),
    },
    {
      icon: <Palette size={20} />,
      title: 'Visual Editor',
      description: 'Design your project visually',
      color: 'bg-green-500',
      action: () => navigate('/main-visual-editor'),
    },
    {
      icon: <BarChart size={20} />,
      title: 'Project Dashboard',
      description: 'Manage your projects',
      color: 'bg-orange-500',
      action: () => navigate('/project-dashboard'),
    },
  ];

  const features = [
    {
      icon: <Zap className="text-yellow-600 dark:text-yellow-400" size={20} />,
      title: 'Lightning Fast',
      description: 'Build apps 10x faster',
    },
    {
      icon: <Layers className="text-blue-600 dark:text-blue-400" size={20} />,
      title: 'Component Library',
      description: 'Rich UI components',
    },
    {
      icon: <Rocket className="text-purple-600 dark:text-purple-400" size={20} />,
      title: 'Export Ready',
      description: 'Clean production code',
    },
  ];

  return (
    <div className="h-screen bg-gray-50 dark:bg-gray-900 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Compact Hero Section */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full text-xs font-medium mb-4">
            <Sparkles size={14} />
            Welcome to Artemis
          </div>
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-3">
            Build Stunning Apps{' '}
            <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              In Minutes
            </span>
          </h1>
          <p className="text-base text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Visual development platform for creating production-ready React applications
          </p>
        </div>

        {/* Quick Actions Grid */}
        <div className="grid grid-cols-4 gap-4 mb-10">
          {quickActions.map((action, index) => (
            <button
              key={index}
              onClick={action.action}
              className="group p-4 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 hover:shadow-md transition-all text-left"
            >
              <div className={`w-10 h-10 ${action.color} rounded-lg flex items-center justify-center text-white mb-3`}>
                {action.icon}
              </div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">{action.title}</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">{action.description}</p>
            </button>
          ))}
        </div>

        {/* Two Column Layout */}
        <div className="grid grid-cols-3 gap-6">
          {/* Left: Templates */}
          <div className="col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Premium Templates</h2>
              <button
                onClick={() => navigate('/template-gallery')}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium flex items-center gap-1"
              >
                View All
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { name: 'Landing Page', icon: Globe },
                { name: 'Portfolio', icon: Briefcase },
                { name: 'Dashboard', icon: LayoutDashboard }
              ].map((template, index) => (
                <button
                  key={index}
                  onClick={() => navigate('/template-gallery')}
                  className="group bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 hover:shadow-md transition-all overflow-hidden"
                >
                  <div className="aspect-video bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 flex items-center justify-center">
                    <template.icon className="text-blue-500 dark:text-blue-400 opacity-40 group-hover:opacity-60 transition-opacity" size={32} />
                  </div>
                  <div className="p-3">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{template.name}</h3>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Features + CTA */}
          <div className="space-y-4">
            {/* Features */}
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Why Artemis?</h3>
              <div className="space-y-3">
                {features.map((feature, index) => (
                  <div key={index} className="flex gap-3">
                    <div className="flex-shrink-0">{feature.icon}</div>
                    <div>
                      <h4 className="text-xs font-semibold text-gray-900 dark:text-white">{feature.title}</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{feature.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* CTA */}
            <div className="bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl p-5 text-white">
              <h3 className="text-base font-bold mb-2">Ready to Start?</h3>
              <p className="text-xs text-blue-100 mb-4">
                Choose a template or start from scratch
              </p>
              <div className="space-y-2">
                <button
                  onClick={() => navigate('/template-gallery')}
                  className="w-full px-4 py-2 bg-white text-blue-600 rounded-lg hover:bg-gray-100 transition-all font-semibold text-sm"
                >
                  Browse Templates
                </button>
                <button
                  onClick={() => navigate('/main-visual-editor')}
                  className="w-full px-4 py-2 bg-transparent border border-white text-white rounded-lg hover:bg-white/10 transition-all font-semibold text-sm"
                >
                  Start from Scratch
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuickStart;