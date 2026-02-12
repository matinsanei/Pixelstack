import React, { useState } from 'react';
import { Terminal, FileText, Download, Play, Settings, Activity, BarChart3, Zap, Code, CheckCircle, ArrowRight, Layers, Database, Globe, Shield } from 'lucide-react';

const CLITools = () => {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', title: 'Overview', icon: Terminal },
    { id: 'summary', title: 'CLI Summary', icon: FileText },
    { id: 'changelog', title: 'Changelog', icon: Activity },
    { id: 'scripts', title: 'Scripts', icon: Play },
    { id: 'installation', title: 'Installation', icon: Settings }
  ];

  const cliFeatures = [
    {
      icon: Terminal,
      title: 'Interactive Interface',
      description: 'Beautiful menu-driven CLI with colors and emojis',
      benefits: ['Visual navigation', 'Contextual help', 'Progress indicators']
    },
    {
      icon: Activity,
      title: 'Service Management',
      description: 'Complete control over all Docker services',
      benefits: ['Start/Stop/Restart', 'Health monitoring', 'Individual service control']
    },
    {
      icon: Database,
      title: 'Database Operations',
      description: 'MongoDB, PostgreSQL, and Redis management',
      benefits: ['Shell access', 'Backup creation', 'Status monitoring']
    },
    {
      icon: Shield,
      title: 'Safety Features',
      description: 'Confirmation prompts and graceful handling',
      benefits: ['Error rollback', 'Resource monitoring', 'Backup before operations']
    }
  ];

  const menuStructure = [
    {
      category: 'Core Operations',
      items: [
        '🚀 Start All Services',
        '🛑 Stop All Services',
        '⚙️ Restart All Services',
        '📊 Status Dashboard'
      ]
    },
    {
      category: 'Monitoring',
      items: [
        '🔍 Live Logs (all/individual)',
        '📈 Service Health Checks',
        '🔧 Container Inspection',
        '📊 Resource Monitoring'
      ]
    },
    {
      category: 'Database',
      items: [
        '🗄️ MongoDB Shell Access',
        '🐘 PostgreSQL Shell Access',
        '💾 Database Backups',
        '📊 Database Status'
      ]
    },
    {
      category: 'Maintenance',
      items: [
        '🧹 Docker Cache Cleaning',
        '🗑️ Resource Cleanup',
        '💾 Disk Usage Analysis',
        '⚡ System Optimization'
      ]
    }
  ];

  const changelogVersions = [
    {
      version: '2.1.0',
      date: 'October 23, 2025',
      title: 'Fast Boot Update',
      features: [
        'Added cached start options (3-5x faster)',
        'Skip image rebuilding for development',
        'New menu options for fast boot',
        'Performance optimizations'
      ],
      type: 'feature'
    }
  ];

  const scripts = [
    {
      name: 'ignite-cli.sh',
      description: 'Main CLI script with 2000+ lines',
      features: ['Interactive menu', 'Service management', 'Database operations', 'Monitoring'],
      usage: './ignite-cli.sh'
    },
    {
      name: 'demo-cli.sh',
      description: 'Feature demonstration script',
      features: ['Show capabilities', 'Usage examples', 'Quick start guide'],
      usage: './demo-cli.sh'
    },
    {
      name: 'start-performance.sh',
      description: 'Performance infrastructure starter',
      features: ['System optimization', '700K user setup', 'Health checks', 'Load testing ready'],
      usage: './start-performance.sh'
    },
    {
      name: 'install-cli.sh',
      description: 'Global CLI installation',
      features: ['Symlink/copy options', 'PATH setup', 'Alias creation'],
      usage: './install-cli.sh'
    },
    {
      name: 'setup-aliases.sh',
      description: 'Shell aliases setup',
      features: ['Quick commands', 'ig, igs, igx aliases', 'Global access'],
      usage: './setup-aliases.sh'
    }
  ];

  const installationPhases = [
    {
      phase: 'Phase 26',
      title: 'Reverse-Plugin Engine',
      script: 'install-phase-26.sh',
      description: 'Plugin system installation with Docker volumes',
      features: ['Dependency installation', 'Plugin directories', 'Service validation']
    },
    {
      phase: 'Phase 26 Frontend',
      title: 'Frontend Dependencies',
      script: 'install-phase-26-frontend.sh',
      description: 'Socket.io and frontend setup',
      features: ['socket.io-client install', 'Backend verification', 'Hot-sync UI setup']
    }
  ];

  const quickCommands = [
    { cmd: './ignite-cli.sh', desc: 'Interactive mode' },
    { cmd: './ignite-cli.sh start', desc: 'Start all services' },
    { cmd: './ignite-cli.sh status', desc: 'Status dashboard' },
    { cmd: './ignite-cli.sh logs nginx', desc: 'Service logs' },
    { cmd: './ignite-cli.sh cleanup', desc: 'Docker cleanup' },
    { cmd: 'ig', desc: 'Launch CLI (alias)' },
    { cmd: 'igs', desc: 'Start services (alias)' },
    { cmd: 'igx', desc: 'Stop services (alias)' }
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-8">
            <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-2xl p-8">
              <div className="flex items-center gap-4 mb-6">
                <Terminal className="w-12 h-12 text-blue-600" />
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                    CLI Tools & Scripts
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">
                    Comprehensive command-line interface for IgniteStack management
                  </p>
                </div>
              </div>
              <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed">
                Professional CLI tools with interactive menus, service management, database operations,
                and automation scripts for complete development workflow control.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {cliFeatures.map((feature, index) => (
                <div key={index} className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <feature.icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                    <h4 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {feature.title}
                    </h4>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 mb-4">
                    {feature.description}
                  </p>
                  <ul className="space-y-2">
                    {feature.benefits.map((benefit, benefitIndex) => (
                      <li key={benefitIndex} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                        <div className="w-1.5 h-1.5 bg-blue-500 rounded-full flex-shrink-0"></div>
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-4">
                Quick Start Commands
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {quickCommands.map((command, index) => (
                  <div key={index} className="bg-white dark:bg-slate-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Terminal className="w-4 h-4 text-green-600" />
                      <code className="text-sm font-mono text-slate-900 dark:text-white">
                        {command.cmd}
                      </code>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {command.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'summary':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                CLI Summary - Ultra Features
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                    Core Files
                  </h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                      <FileText className="w-5 h-5 text-blue-600" />
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">ignite-cli.sh</div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">2000+ lines main script</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                      <FileText className="w-5 h-5 text-green-600" />
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">CLI-README.md</div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">Comprehensive docs</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                      <Settings className="w-5 h-5 text-purple-600" />
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">.ignite-cli.conf</div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">Configuration file</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                    Installation Tools
                  </h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                      <Download className="w-5 h-5 text-orange-600" />
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">install-cli.sh</div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">Global installer</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                      <Settings className="w-5 h-5 text-indigo-600" />
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">setup-aliases.sh</div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">Shell aliases</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                      <Play className="w-5 h-5 text-pink-600" />
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">demo-cli.sh</div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">Feature demo</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                  Menu Structure
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {menuStructure.map((category, index) => (
                    <div key={index} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                      <h5 className="font-semibold text-slate-900 dark:text-white mb-3">
                        {category.category}
                      </h5>
                      <ul className="space-y-2">
                        {category.items.map((item, itemIndex) => (
                          <li key={itemIndex} className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                            <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-4">
                Statistics & Capabilities
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">2000+</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Lines of Code</div>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">50+</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Functions</div>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">13</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Main Menu Options</div>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">14</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Services Managed</div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'changelog':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                CLI Changelog
              </h3>

              <div className="space-y-6">
                {changelogVersions.map((version, index) => (
                  <div key={index} className="border-2 border-slate-200 dark:border-slate-700 rounded-lg p-6">
                    <div className="flex items-center gap-4 mb-4">
                      <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                        version.type === 'feature' ? 'bg-green-100 dark:bg-green-900' : 'bg-blue-100 dark:bg-blue-900'
                      }`}>
                        {version.type === 'feature' ? (
                          <Zap className="w-6 h-6 text-green-600 dark:text-green-400" />
                        ) : (
                          <Settings className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-xl font-semibold text-slate-900 dark:text-white">
                          Version {version.version}
                        </h4>
                        <p className="text-slate-600 dark:text-slate-400">
                          {version.date} - {version.title}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {version.features.map((feature, featureIndex) => (
                        <div key={featureIndex} className="flex items-start gap-3">
                          <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                          <span className="text-slate-700 dark:text-slate-300">
                            {feature}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-purple-50 dark:bg-purple-900/20 border-2 border-purple-200 dark:border-purple-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-purple-800 dark:text-purple-200 mb-4">
                Performance Improvements
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                    Full Start Mode
                  </h5>
                  <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                    <div>• Complete rebuild</div>
                    <div>• Fresh images download</div>
                    <div>• 2-5 minutes startup</div>
                    <div>• Use after code changes</div>
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                    Cached Start Mode ⚡
                  </h5>
                  <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                    <div>• Skip rebuild process</div>
                    <div>• Use existing images</div>
                    <div>• 15-45 seconds startup</div>
                    <div>• Perfect for development</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'scripts':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Automation Scripts
              </h3>

              <div className="space-y-6">
                {scripts.map((script, index) => (
                  <div key={index} className="border-2 border-slate-200 dark:border-slate-700 rounded-lg p-6">
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                        <Terminal className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                          {script.name}
                        </h4>
                        <p className="text-slate-600 dark:text-slate-400 mb-3">
                          {script.description}
                        </p>
                        <div className="bg-slate-50 dark:bg-slate-700 rounded p-3 mb-4">
                          <code className="text-sm text-slate-600 dark:text-slate-400 font-mono">
                            {script.usage}
                          </code>
                        </div>
                        <div>
                          <h5 className="font-medium text-slate-900 dark:text-white mb-2">
                            Features:
                          </h5>
                          <div className="flex flex-wrap gap-2">
                            {script.features.map((feature, featureIndex) => (
                              <span key={featureIndex} className="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded-full text-sm">
                                {feature}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-4">
                Performance Script Features
              </h4>
              <div className="space-y-4">
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-3">
                    System Optimization
                  </h5>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-600 dark:text-slate-400">
                    <div>• File descriptors: 2,000,000</div>
                    <div>• Socket connections: 65,535</div>
                    <div>• TCP optimizations</div>
                    <div>• Network buffer tuning</div>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-3">
                    Health Checks & Validation
                  </h5>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-600 dark:text-slate-400">
                    <div>• HAProxy status check</div>
                    <div>• NGINX metrics validation</div>
                    <div>• Next.js instances health</div>
                    <div>• Service startup verification</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'installation':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Installation & Setup Scripts
              </h3>

              <div className="space-y-6">
                {installationPhases.map((phase, index) => (
                  <div key={index} className="border-2 border-slate-200 dark:border-slate-700 rounded-lg p-6">
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                        <Settings className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                          {phase.phase}: {phase.title}
                        </h4>
                        <p className="text-slate-600 dark:text-slate-400 mb-3">
                          {phase.description}
                        </p>
                        <div className="bg-slate-50 dark:bg-slate-700 rounded p-3 mb-4">
                          <code className="text-sm text-slate-600 dark:text-slate-400 font-mono">
                            ./{phase.script}
                          </code>
                        </div>
                        <div>
                          <h5 className="font-medium text-slate-900 dark:text-white mb-2">
                            Capabilities:
                          </h5>
                          <div className="flex flex-wrap gap-2">
                            {phase.features.map((feature, featureIndex) => (
                              <span key={featureIndex} className="px-3 py-1 bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 rounded-full text-sm">
                                {feature}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-4">
                Installation Methods
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-3">
                    Manual Setup
                  </h5>
                  <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4" />
                      <code>chmod +x ignite-cli.sh</code>
                    </div>
                    <div className="flex items-center gap-2">
                      <Play className="w-4 h-4" />
                      <code>./ignite-cli.sh</code>
                    </div>
                    <div className="text-xs mt-2">Basic setup for single user</div>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-3">
                    Global Installation
                  </h5>
                  <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <Download className="w-4 h-4" />
                      <code>./install-cli.sh</code>
                    </div>
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4" />
                      <code>./setup-aliases.sh</code>
                    </div>
                    <div className="text-xs mt-2">System-wide with aliases</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-orange-50 dark:bg-orange-900/20 border-2 border-orange-200 dark:border-orange-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-orange-800 dark:text-orange-200 mb-4">
                Quick Aliases Setup
              </h4>
              <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                  <div>
                    <code className="block text-lg font-mono text-orange-600 dark:text-orange-400 mb-1">ig</code>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Launch CLI</div>
                  </div>
                  <div>
                    <code className="block text-lg font-mono text-orange-600 dark:text-orange-400 mb-1">igs</code>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Start services</div>
                  </div>
                  <div>
                    <code className="block text-lg font-mono text-orange-600 dark:text-orange-400 mb-1">igx</code>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Stop services</div>
                  </div>
                  <div>
                    <code className="block text-lg font-mono text-orange-600 dark:text-orange-400 mb-1">igr</code>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Restart services</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-6">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {renderTabContent()}
    </div>
  );
};

export default CLITools;