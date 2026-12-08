import React, { useState } from 'react';
import { Terminal, Play, Square, RotateCcw, Database, HardDrive, Activity, Zap, Settings, Monitor, Shield, Globe } from 'lucide-react';

const CLIUsage = () => {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', title: 'Overview', icon: Activity },
    { id: 'commands', title: 'CLI Commands', icon: Terminal },
    { id: 'interface', title: 'Interface Features', icon: Monitor },
    { id: 'services', title: 'Service Management', icon: Settings },
    { id: 'access', title: 'Access Points', icon: Globe }
  ];

  const cliCommands = [
    {
      category: 'Core Operations',
      icon: Activity,
      commands: [
        { cmd: './ignite-cli.sh', desc: 'Launch the beautiful interactive menu system', type: 'primary' },
        { cmd: './ignite-cli.sh start', desc: 'Start all services with animations', type: 'primary' },
        { cmd: './ignite-cli.sh stop', desc: 'Stop all services gracefully', type: 'secondary' },
        { cmd: './ignite-cli.sh restart', desc: 'Restart all services', type: 'secondary' },
        { cmd: './ignite-cli.sh status', desc: 'Show real-time status dashboard', type: 'info' }
      ]
    },
    {
      category: 'Log Management',
      icon: Monitor,
      commands: [
        { cmd: './ignite-cli.sh logs', desc: 'Show all service logs with filtering', type: 'primary' },
        { cmd: './ignite-cli.sh logs nginx', desc: 'Stream specific service logs', type: 'info' },
        { cmd: 'docker compose logs -f saleor-api', desc: 'Live Saleor API log streaming', type: 'info' },
        { cmd: 'docker compose logs --tail 100 strapi', desc: 'Last 100 lines of Strapi logs', type: 'info' }
      ]
    },
    {
      category: 'Service Control',
      icon: Play,
      commands: [
        { cmd: './ignite-cli.sh service start nginx', desc: 'Start individual service', type: 'primary' },
        { cmd: './ignite-cli.sh service stop redis', desc: 'Stop specific service', type: 'secondary' },
        { cmd: './ignite-cli.sh service restart custom-api', desc: 'Restart single service', type: 'secondary' },
        { cmd: 'docker compose up -d strapi-enterprise', desc: 'Start Strapi CMS service', type: 'primary' }
      ]
    },
    {
      category: 'Database Operations',
      icon: Database,
      commands: [
        { cmd: './ignite-cli.sh database shell postgres', desc: 'Access PostgreSQL shell', type: 'primary' },
        { cmd: './ignite-cli.sh database shell mongo', desc: 'Access MongoDB shell', type: 'primary' },
        { cmd: './ignite-cli.sh database backup', desc: 'Create full database backup', type: 'warning' },
        { cmd: './ignite-cli.sh database status', desc: 'Check database health', type: 'info' }
      ]
    },
    {
      category: 'Maintenance & Cleanup',
      icon: HardDrive,
      commands: [
        { cmd: './ignite-cli.sh cleanup', desc: 'Full system cleanup with warnings', type: 'warning' },
        { cmd: 'docker system prune -f', desc: 'Remove unused containers and images', type: 'warning' },
        { cmd: 'docker volume prune -f', desc: 'Clean up unused volumes', type: 'warning' },
        { cmd: 'docker compose build --no-cache', desc: 'Rebuild all services without cache', type: 'danger' }
      ]
    }
  ];

  const quickActions = [
    {
      title: 'Fast Boot',
      description: 'Start only core services for development',
      command: 'docker compose up -d postgres redis traefik',
      icon: Zap,
      color: 'from-green-600 to-emerald-600'
    },
    {
      title: 'Health Check',
      description: 'Verify all services are running properly',
      command: 'docker compose ps',
      icon: Activity,
      color: 'from-blue-600 to-indigo-600'
    },
    {
      title: 'Log Export',
      description: 'Export logs for debugging',
      command: 'docker compose logs > debug.log',
      icon: Terminal,
      color: 'from-purple-600 to-pink-600'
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

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-slate-50 to-gray-50 dark:from-slate-950/20 dark:to-gray-950/20 rounded-2xl p-6 border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-3 mb-4">
          <Terminal className="w-8 h-8 text-slate-600 dark:text-slate-400" />
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
            CLI Command Reference
          </h3>
        </div>
        <p className="text-slate-600 dark:text-slate-400">
          Essential commands for managing your PixelStack Enterprise platform. Use the interactive CLI for the best experience.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {cliCommands.map((category, index) => {
          const Icon = category.icon;
          return (
            <div key={index} className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center gap-3 mb-4">
                <Icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                <h4 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {category.category}
                </h4>
              </div>
              <div className="space-y-3">
                {category.commands.map((command, cmdIndex) => (
                  <div key={cmdIndex} className={`p-3 rounded-lg border-2 ${getCommandTypeColor(command.type)}`}>
                    <code className="block text-sm font-mono text-slate-800 dark:text-slate-200 mb-1">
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

      <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
        <h4 className="text-xl font-semibold text-slate-900 dark:text-white mb-6">
          Quick Actions
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <div key={index} className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-700 dark:to-slate-600 rounded-xl p-4 border border-slate-200 dark:border-slate-600">
                <div className={`w-12 h-12 bg-gradient-to-r ${action.color} rounded-lg flex items-center justify-center mb-3`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                  {action.title}
                </h5>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                  {action.description}
                </p>
                <code className="text-xs bg-slate-200 dark:bg-slate-800 px-2 py-1 rounded text-slate-700 dark:text-slate-300">
                  {action.command}
                </code>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-8 text-white">
        <div className="text-center">
          <Terminal className="w-16 h-16 mx-auto mb-4 text-indigo-200" />
          <h3 className="text-2xl font-bold mb-2">Interactive CLI Dashboard</h3>
          <p className="text-indigo-100 mb-6 max-w-2xl mx-auto">
            Launch the beautiful interactive CLI for the ultimate development experience with real-time monitoring, animations, and one-click actions.
          </p>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 inline-block">
            <code className="text-indigo-200 font-mono">./ignite-cli.sh</code>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CLIUsage;