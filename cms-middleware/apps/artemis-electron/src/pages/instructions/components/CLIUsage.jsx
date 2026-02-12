import React, { useState } from 'react';
import { Terminal, Play, Square, RotateCcw, Database, HardDrive, Activity, Zap, Settings, Monitor, Shield, Globe, Menu, Code, CheckCircle } from 'lucide-react';

const CLIUsage = () => {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', title: 'Overview', icon: Activity },
    { id: 'commands', title: 'CLI Commands', icon: Terminal },
    { id: 'interface', title: 'Interface Features', icon: Monitor },
    { id: 'services', title: 'Service Management', icon: Settings },
    { id: 'access', title: 'Access Points', icon: Globe }
  ];

  const accessPoints = [
    { name: 'Main Website', url: 'http://localhost', desc: 'Primary application interface' },
    { name: 'Admin Panel', url: 'http://localhost/admin', desc: 'Administrative dashboard' },
    { name: 'Saleor API', url: 'http://localhost/saleor/graphql/', desc: 'GraphQL API endpoint' },
    { name: 'Strapi CMS', url: 'http://localhost/strapi', desc: 'Content management system' },
    { name: 'Server Control', url: 'http://localhost/control', desc: 'Service management interface' },
    { name: 'Jaeger Tracing', url: 'http://localhost:16686', desc: 'Distributed tracing UI' },
    { name: 'Mail Testing', url: 'http://localhost:8025', desc: 'Email testing interface' }
  ];

  const menuStructure = [
    { number: 1, title: 'Start All Services', icon: '🚀', desc: 'Launch complete platform' },
    { number: 2, title: 'Stop All Services', icon: '🛑', desc: 'Graceful shutdown' },
    { number: 3, title: 'Restart All Services', icon: '⚙️', desc: 'Restart platform' },
    { number: 4, title: 'Show Status Dashboard', icon: '📊', desc: 'Real-time monitoring' },
    { number: 5, title: 'View Logs Menu', icon: '🔍', desc: 'Log management' },
    { number: 6, title: 'Service Management', icon: '🔧', desc: 'Individual service control' },
    { number: 7, title: 'Database Operations', icon: '🗄️', desc: 'Database management' },
    { number: 8, title: 'Cleanup & Maintenance', icon: '🧹', desc: 'System maintenance' },
    { number: 9, title: 'Build & Deploy', icon: '📦', desc: 'Deployment tools' },
    { number: 10, title: 'Development Tools', icon: '🛠️', desc: 'Developer utilities' },
    { number: 11, title: 'Backup & Restore', icon: '💾', desc: 'Data backup tools' },
    { number: 12, title: 'Quick Actions', icon: '🪄', desc: 'Common operations' },
    { number: 13, title: 'System Information', icon: '🤖', desc: 'System diagnostics' }
  ];

  const cliCommands = [
    {
      category: 'Interactive Mode',
      icon: Menu,
      commands: [
        { cmd: './ignite-cli.sh', desc: 'Launch the beautiful interactive menu system with full navigation', type: 'primary' }
      ]
    },
    {
      category: 'Command Line Mode',
      icon: Terminal,
      commands: [
        { cmd: './ignite-cli.sh start', desc: 'Start all services with beautiful animations', type: 'primary' },
        { cmd: './ignite-cli.sh stop', desc: 'Stop all services gracefully', type: 'secondary' },
        { cmd: './ignite-cli.sh restart', desc: 'Restart all services', type: 'secondary' },
        { cmd: './ignite-cli.sh status', desc: 'Show real-time status dashboard with health monitoring', type: 'info' },
        { cmd: './ignite-cli.sh logs', desc: 'Show all service logs with filtering options', type: 'info' },
        { cmd: './ignite-cli.sh logs nginx', desc: 'Stream specific service logs in real-time', type: 'info' },
        { cmd: './ignite-cli.sh cleanup', desc: 'Full system cleanup with safety confirmations', type: 'warning' },
        { cmd: './ignite-cli.sh info', desc: 'Show comprehensive system information', type: 'info' }
      ]
    }
  ];

  const features = [
    {
      icon: Terminal,
      title: 'Beautiful UI Elements',
      description: 'Colorful headers with Unicode art, status indicators with emojis and colors, progress animations'
    },
    {
      icon: Shield,
      title: 'Smart Interactions',
      description: 'Intelligent defaults, safety confirmations for risky actions, graceful error handling'
    },
    {
      icon: Activity,
      title: 'Real-time Monitoring',
      description: 'Live status dashboard, health monitoring, service inspection tools'
    },
    {
      icon: Zap,
      title: 'Quick Actions',
      description: 'Fast boot options, one-click operations, common task shortcuts'
    }
  ];

  const getCommandTypeColor = (type) => {
    switch (type) {
      case 'primary': return 'border-blue-500 bg-blue-50 dark:bg-blue-950/20';
      case 'secondary': return 'border-slate-300 bg-slate-50 dark:bg-slate-800';
      case 'info': return 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/20';
      case 'warning': return 'border-orange-500 bg-orange-50 dark:bg-orange-950/20';
      case 'danger': return 'border-red-500 bg-red-50 dark:bg-red-950/20';
      default: return 'border-slate-300 bg-slate-50 dark:bg-slate-800';
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-8">
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">
                IgniteStack Ultra CLI
              </h3>
              <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed">
                The ultimate developer experience for managing your IgniteStack platform! A powerful, beautiful,
                and feature-rich command-line interface that makes container orchestration a breeze.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">13</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Menu Options</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">20+</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">CLI Commands</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">100%</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Interactive</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">Ultra</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Experience</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {features.map((feature, index) => (
                <div key={index} className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <feature.icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                    <h4 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {feature.title}
                    </h4>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        );

      case 'commands':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                CLI Command Reference
              </h3>
              <div className="space-y-6">
                {cliCommands.map((category, index) => {
                  const Icon = category.icon;
                  return (
                    <div key={index}>
                      <div className="flex items-center gap-3 mb-4">
                        <Icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                        <h4 className="text-lg font-semibold text-slate-900 dark:text-white">
                          {category.category}
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 gap-3">
                        {category.commands.map((command, cmdIndex) => (
                          <div key={cmdIndex} className={`p-4 rounded-lg border-2 ${getCommandTypeColor(command.type)}`}>
                            <code className="block text-sm font-mono text-slate-800 dark:text-slate-200 mb-2">
                              {command.cmd}
                            </code>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                              {command.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-200 dark:border-yellow-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-yellow-800 dark:text-yellow-200 mb-4">
                Quick Start Guide
              </h4>
              <div className="space-y-3 text-sm text-yellow-700 dark:text-yellow-300">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span><code>chmod +x ignite-cli.sh</code> - Make executable</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span><code>./ignite-cli.sh</code> - Launch interactive mode</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Choose option 1 to start all services</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Choose option 4 to see status dashboard</span>
                </div>
              </div>
            </div>
          </div>
        );

      case 'interface':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Interactive Menu Structure
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {menuStructure.map((item, index) => (
                  <div key={index} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4 border border-slate-200 dark:border-slate-600">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-lg">{item.icon}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">[{item.number}]</span>
                    </div>
                    <h5 className="font-medium text-slate-900 dark:text-white mb-1">
                      {item.title}
                    </h5>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-4">
                UI Features & Symbols
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="text-center">
                  <div className="text-2xl mb-2">🔥</div>
                  <div className="font-medium text-blue-700 dark:text-blue-300">Fire</div>
                  <div className="text-blue-600 dark:text-blue-400">Main branding</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl mb-2">🚀</div>
                  <div className="font-medium text-blue-700 dark:text-blue-300">Rocket</div>
                  <div className="text-blue-600 dark:text-blue-400">Start operations</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl mb-2">📊</div>
                  <div className="font-medium text-blue-700 dark:text-blue-300">Chart</div>
                  <div className="text-blue-600 dark:text-blue-400">Status/monitoring</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl mb-2">🧹</div>
                  <div className="font-medium text-blue-700 dark:text-blue-300">Broom</div>
                  <div className="text-blue-600 dark:text-blue-400">Cleanup operations</div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'services':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Service Management
              </h3>
              <div className="space-y-6">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Individual Service Control</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-lg p-4">
                      <h5 className="font-medium text-green-800 dark:text-green-200 mb-2">Start Services</h5>
                      <div className="space-y-2 text-sm text-green-700 dark:text-green-300">
                        <div><code>./ignite-cli.sh service start nginx</code></div>
                        <div><code>./ignite-cli.sh service start custom-api</code></div>
                        <div><code>docker compose up -d strapi-enterprise</code></div>
                      </div>
                    </div>
                    <div className="bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800 rounded-lg p-4">
                      <h5 className="font-medium text-red-800 dark:text-red-200 mb-2">Stop Services</h5>
                      <div className="space-y-2 text-sm text-red-700 dark:text-red-300">
                        <div><code>./ignite-cli.sh service stop redis</code></div>
                        <div><code>./ignite-cli.sh service stop saleor-api</code></div>
                        <div><code>docker compose stop postgres</code></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Service Health & Monitoring</h4>
                  <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <strong className="text-slate-900 dark:text-white">Check Status:</strong>
                        <code className="block mt-1 text-slate-600 dark:text-slate-400">docker compose ps</code>
                      </div>
                      <div>
                        <strong className="text-slate-900 dark:text-white">View Logs:</strong>
                        <code className="block mt-1 text-slate-600 dark:text-slate-400">docker compose logs -f [service]</code>
                      </div>
                      <div>
                        <strong className="text-slate-900 dark:text-white">Resource Usage:</strong>
                        <code className="block mt-1 text-slate-600 dark:text-slate-400">docker stats</code>
                      </div>
                      <div>
                        <strong className="text-slate-900 dark:text-white">Health Check:</strong>
                        <code className="block mt-1 text-slate-600 dark:text-slate-400">./ignite-cli.sh health</code>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'access':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Service Access Points
              </h3>
              <p className="text-slate-600 dark:text-slate-400 mb-6">
                After starting services, access your platform through these endpoints:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {accessPoints.map((service, index) => (
                  <div key={index} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4 border border-slate-200 dark:border-slate-600">
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-2">
                      {service.name}
                    </h4>
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                      <strong>URL:</strong> <code className="bg-slate-200 dark:bg-slate-800 px-2 py-1 rounded text-xs">{service.url}</code>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {service.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-4">
                System Requirements
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-green-700 dark:text-green-300">
                <div>
                  <strong>Docker:</strong> {">="} 20.10
                </div>
                <div>
                  <strong>Docker Compose:</strong> {">="} 2.0
                </div>
                <div>
                  <strong>Shell:</strong> Bash (Linux/macOS)
                </div>
                <div>
                  <strong>Access:</strong> Root/sudo for Docker
                </div>
                <div>
                  <strong>Terminal:</strong> Color support required
                </div>
                <div>
                  <strong>Memory:</strong> 8GB+ recommended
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

export default CLIUsage;