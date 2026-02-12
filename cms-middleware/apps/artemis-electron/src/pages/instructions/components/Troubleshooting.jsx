import React from 'react';
import { AlertTriangle, CheckCircle, XCircle, Info, Database, Server, Globe, Zap } from 'lucide-react';

const Troubleshooting = () => {
  const commonIssues = [
    {
      issue: 'Bad Gateway or 404 Errors',
      cause: 'DNS resolution issues with local domains',
      solution: 'Update /etc/hosts file to map pixelstack.cloud domains to your server IP',
      severity: 'high',
      icon: Globe,
      commands: [
        'echo "YOUR_IP pixelstack.cloud" >> /etc/hosts',
        'ping pixelstack.cloud'
      ]
    },
    {
      issue: 'Database Connection Refused',
      cause: 'PostgreSQL cluster initializing or health checks failing',
      solution: 'Wait for database startup or restart affected services',
      severity: 'medium',
      icon: Database,
      commands: [
        'docker compose logs postgres',
        'docker compose restart strapi-enterprise saleor-api'
      ]
    },
    {
      issue: 'Service Health Check Failures',
      cause: 'Services starting before dependencies are ready',
      solution: 'Use health checks and dependency management',
      severity: 'medium',
      icon: Server,
      commands: [
        'docker compose ps',
        'docker compose up -d --wait'
      ]
    },
    {
      issue: 'Docker Network Conflicts',
      cause: 'Zombie networks from previous deployments',
      solution: 'Clean up Docker networks and restart',
      severity: 'low',
      icon: Zap,
      commands: [
        'docker compose down',
        'docker network prune -f',
        'docker compose up -d'
      ]
    }
  ];

  const diagnosticCommands = [
    {
      category: 'Service Status',
      commands: [
        { cmd: 'docker compose ps', desc: 'Check all service statuses and ports' },
        { cmd: 'docker stats', desc: 'Monitor resource usage in real-time' },
        { cmd: 'docker compose logs --tail=100', desc: 'View recent logs from all services' }
      ]
    },
    {
      category: 'Network Diagnostics',
      commands: [
        { cmd: 'docker network ls', desc: 'List all Docker networks' },
        { cmd: 'docker network inspect pixelstack-network', desc: 'Inspect the main network configuration' },
        { cmd: 'curl -I http://localhost:80', desc: 'Test Traefik connectivity' }
      ]
    },
    {
      category: 'Database Health',
      commands: [
        { cmd: 'docker compose exec postgres pg_isready', desc: 'Check PostgreSQL availability' },
        { cmd: 'docker compose exec redis redis-cli ping', desc: 'Test Redis connectivity' },
        { cmd: 'docker compose run --rm saleor-api python3 manage.py check', desc: 'Run Saleor health checks' }
      ]
    }
  ];

  const performanceTips = [
    {
      title: 'Memory Optimization',
      tips: [
        'Increase Docker memory limit to 8GB+',
        'Use PostgreSQL connection pooling with PgBouncer',
        'Configure Redis memory policies'
      ],
      icon: Database
    },
    {
      title: 'Network Performance',
      tips: [
        'Use host networking for high-throughput services',
        'Configure Traefik with proper timeouts',
        'Enable HTTP/2 and compression'
      ],
      icon: Globe
    },
    {
      title: 'Storage Optimization',
      tips: [
        'Use SSD storage for database volumes',
        'Configure MinIO for distributed storage',
        'Enable Docker volume optimization'
      ],
      icon: Server
    }
  ];

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high': return 'text-red-600 dark:text-red-400';
      case 'medium': return 'text-orange-600 dark:text-orange-400';
      case 'low': return 'text-green-600 dark:text-green-400';
      default: return 'text-slate-600 dark:text-slate-400';
    }
  };

  const getSeverityBg = (severity) => {
    switch (severity) {
      case 'high': return 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800';
      case 'medium': return 'bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800';
      case 'low': return 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800';
      default: return 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20 rounded-2xl p-6 border border-red-200 dark:border-red-800">
        <div className="flex items-center gap-3 mb-4">
          <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
            Troubleshooting Guide
          </h3>
        </div>
        <p className="text-slate-600 dark:text-slate-400">
          Common issues and their solutions for PixelStack Enterprise deployment and operation.
        </p>
      </div>

      <div className="space-y-6">
        {commonIssues.map((issue, index) => {
          const Icon = issue.icon;
          return (
            <div key={index} className={`rounded-2xl border-2 p-6 ${getSeverityBg(issue.severity)}`}>
              <div className="flex items-start gap-4">
                <Icon className={`w-6 h-6 flex-shrink-0 mt-1 ${getSeverityColor(issue.severity)}`} />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {issue.issue}
                    </h4>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                      issue.severity === 'high' ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' :
                      issue.severity === 'medium' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300' :
                      'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                    }`}>
                      {issue.severity.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 mb-3">
                    <strong>Cause:</strong> {issue.cause}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 mb-4">
                    <strong>Solution:</strong> {issue.solution}
                  </p>
                  <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-600">
                    <h5 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Commands to run:</h5>
                    <div className="space-y-1">
                      {issue.commands.map((cmd, cmdIndex) => (
                        <code key={cmdIndex} className="block text-sm font-mono text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">
                          {cmd}
                        </code>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {diagnosticCommands.map((category, index) => (
          <div key={index} className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
            <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
              {category.category}
            </h4>
            <div className="space-y-3">
              {category.commands.map((command, cmdIndex) => (
                <div key={cmdIndex} className="p-3 bg-slate-50 dark:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-600">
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
        ))}
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
        <h4 className="text-xl font-semibold text-slate-900 dark:text-white mb-6">
          Performance Optimization Tips
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {performanceTips.map((tip, index) => {
            const Icon = tip.icon;
            return (
              <div key={index} className="p-4 bg-slate-50 dark:bg-slate-700 rounded-xl border border-slate-200 dark:border-slate-600">
                <div className="flex items-center gap-3 mb-3">
                  <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <h5 className="font-semibold text-slate-900 dark:text-white">
                    {tip.title}
                  </h5>
                </div>
                <ul className="space-y-2">
                  {tip.tips.map((tipItem, tipIndex) => (
                    <li key={tipIndex} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400">
                      <CheckCircle className="w-3 h-3 text-green-500 flex-shrink-0 mt-0.5" />
                      <span>{tipItem}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-8 text-white">
        <div className="text-center">
          <Info className="w-16 h-16 mx-auto mb-4 text-blue-200" />
          <h3 className="text-2xl font-bold mb-2">Need More Help?</h3>
          <p className="text-blue-100 mb-6 max-w-2xl mx-auto">
            Check the logs, verify configurations, and ensure all services are healthy. Most issues resolve with proper environment setup and resource allocation.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-lg font-semibold mb-1">Logs</div>
              <div className="text-blue-200 text-sm">docker compose logs</div>
            </div>
            <div>
              <div className="text-lg font-semibold mb-1">Status</div>
              <div className="text-blue-200 text-sm">docker compose ps</div>
            </div>
            <div>
              <div className="text-lg font-semibold mb-1">Health</div>
              <div className="text-blue-200 text-sm">docker stats</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Troubleshooting;