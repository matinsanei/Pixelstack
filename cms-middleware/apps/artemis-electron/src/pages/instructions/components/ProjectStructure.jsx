import React from 'react';
import { Folder, FileText, Database, Server, Globe, Settings, Code, Layers, Activity } from 'lucide-react';

const ProjectStructure = () => {
  const projectStructure = [
    {
      path: 'docker-compose.yml',
      description: 'The Central Brain - Orchestrates all 45+ services',
      type: 'config',
      icon: Settings
    },
    {
      path: '.env.example',
      description: 'Template for environment variables and secrets',
      type: 'config',
      icon: FileText
    },
    {
      path: 'database-infrastructure/',
      description: 'The Heavy Lifting Layer',
      type: 'directory',
      icon: Folder,
      children: [
        { path: 'clickhouse/', description: 'Analytics DB configs & users.xml', icon: Database },
        { path: 'minio/', description: 'Object Storage configuration & nginx load balancer', icon: Server },
        { path: 'monitoring/', description: 'Prometheus rules, Grafana dashboards & datasources', icon: Activity },
        { path: 'postgres/', description: 'HA Cluster configs (Primary, Replica) & Init scripts', icon: Database },
        { path: 'redis/', description: 'Sentinel & Master/Slave replication settings', icon: Server }
      ]
    },
    {
      path: 'serverfrontend/',
      description: 'Internal Control Panel (React/Vite)',
      type: 'directory',
      icon: Folder
    },
    {
      path: 'platform/',
      description: 'Business Logic Application Layer',
      type: 'directory',
      icon: Folder,
      children: [
        { path: 'apps/', description: 'Application services', children: [
          { path: 'api/', description: 'Custom Node.js Orchestrator & Logic', icon: Server },
          { path: 'admin-vip/', description: 'The Advanced Admin Dashboard (Vite)', icon: Globe },
          { path: 'web/', description: 'The Public Storefront (Next.js 14+)', icon: Globe }
        ]},
        { path: 'packages/', description: 'Shared libraries (UI Kit, ESLint configs)', icon: Code }
      ]
    },
    {
      path: 'cms-enterprise/',
      description: 'Headless CMS Layer',
      type: 'directory',
      icon: Folder,
      children: [
        { path: 'src/', description: 'Content Types & APIs', icon: Code },
        { path: 'config/', description: 'Environment specific configs', icon: Settings },
        { path: 'Dockerfile', description: 'Optimized multi-stage build definition', icon: FileText },
        { path: 'package.json', description: 'Strapi v5 Dependencies', icon: FileText }
      ]
    }
  ];

  const serviceAccess = [
    {
      category: 'Application Layer',
      icon: Globe,
      services: [
        { name: 'Storefront', url: 'http://pixelstack.cloud', desc: 'Public-facing Next.js e-commerce frontend' },
        { name: 'Admin Panel', url: 'http://admin.pixelstack.cloud', desc: 'Custom-built operational dashboard (React/Vite)' },
        { name: 'Control Center', url: 'http://control.pixelstack.cloud', desc: 'Server management interface' }
      ]
    },
    {
      category: 'Backend & API',
      icon: Server,
      services: [
        { name: 'Orchestrator API', url: 'http://api.pixelstack.cloud', desc: 'Main REST/GraphQL gateway' },
        { name: 'Strapi CMS', url: 'http://cms.pixelstack.cloud/admin', desc: 'Content Management System login' },
        { name: 'Saleor Dashboard', url: 'http://dashboard.pixelstack.cloud', desc: 'Commerce management (Products/Orders)' },
        { name: 'Saleor GraphQL', url: 'http://api-saleor.pixelstack.cloud/graphql/', desc: 'GraphQL Playground' }
      ]
    },
    {
      category: 'DevOps & Observability',
      icon: Database,
      services: [
        { name: 'Grafana', url: 'http://monitor.pixelstack.cloud', desc: 'Infrastructure & DB Metrics (User: admin)' },
        { name: 'Traefik Dashboard', url: 'http://traefik.pixelstack.cloud', desc: 'Routing health & load balancing status' },
        { name: 'PgAdmin 4', url: 'http://db.pixelstack.cloud', desc: 'GUI for PostgreSQL Cluster management' },
        { name: 'Redis Commander', url: 'http://localhost:8081', desc: 'Visual Redis cache management & monitoring' },
        { name: 'Jaeger UI', url: 'http://tracing.pixelstack.cloud', desc: 'Distributed tracing waterfall views' },
        { name: 'Mailpit', url: 'http://mail.pixelstack.cloud', desc: 'Local email testing tool' }
      ]
    }
  ];

  const defaultCredentials = [
    { service: 'PostgreSQL (System)', username: 'pixelstack', password: 'pixelstack_secure_password_2025', context: 'DB Internal Access' },
    { service: 'Grafana', username: 'admin', password: 'grafana_secure_password', context: 'Monitoring Access' },
    { service: 'PgAdmin 4', username: 'admin@pixelstack.com', password: 'pgadmin_secure_password', context: 'DB Admin UI' },
    { service: 'MinIO', username: 'minioadmin', password: 'minio_secure_password_2025', context: 'Object Storage Root' },
    { service: 'Redis', username: 'default', password: 'redis_secure_password_2025', context: 'Cache Access' },
    { service: 'Strapi', username: '(First Run)', password: '(User defined)', context: 'Creates first admin on launch' },
    { service: 'Saleor', username: 'admin@example.com', password: 'admin', context: 'Seeding required (see docs)' }
  ];

  const renderStructureItem = (item, level = 0) => {
    const Icon = item.icon || FileText; // Default to FileText if no icon is provided
    const indent = level * 20;

    return (
      <div key={item.path} className="mb-2">
        <div className="flex items-start gap-3" style={{ marginLeft: `${indent}px` }}>
          <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
            item.type === 'directory' ? 'text-blue-600 dark:text-blue-400' :
            item.type === 'config' ? 'text-purple-600 dark:text-purple-400' :
            'text-slate-600 dark:text-slate-400'
          }`} />
          <div className="flex-1">
            <code className="text-sm font-mono text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">
              {item.path}
            </code>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {item.description}
            </p>
          </div>
        </div>
        {item.children && (
          <div className="mt-2">
            {item.children.map(child => renderStructureItem(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-slate-50 to-blue-50 dark:from-slate-950/20 dark:to-blue-950/20 rounded-2xl p-6 border border-slate-200 dark:border-slate-700">
        <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">
          Project Structure
        </h3>
        <p className="text-slate-600 dark:text-slate-400">
          PixelStack follows a strict modular structure to separate infrastructure definition from application logic.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
        <h4 className="text-xl font-semibold text-slate-900 dark:text-white mb-6">
          Directory Layout
        </h4>
        <div className="space-y-4">
          {projectStructure.map(item => renderStructureItem(item))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {serviceAccess.map((category, index) => {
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
                {category.services.map((service, serviceIndex) => (
                  <div key={serviceIndex} className="p-3 bg-slate-50 dark:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-600">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-slate-900 dark:text-white text-sm">
                        {service.name}
                      </span>
                      <a
                        href={service.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {service.url.replace('http://', '')}
                      </a>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {service.desc}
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
          Default Credentials
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-600">
                <th className="text-left py-2 px-3 font-semibold text-slate-900 dark:text-white">Service</th>
                <th className="text-left py-2 px-3 font-semibold text-slate-900 dark:text-white">Username</th>
                <th className="text-left py-2 px-3 font-semibold text-slate-900 dark:text-white">Password</th>
                <th className="text-left py-2 px-3 font-semibold text-slate-900 dark:text-white">Context</th>
              </tr>
            </thead>
            <tbody>
              {defaultCredentials.map((cred, index) => (
                <tr key={index} className="border-b border-slate-100 dark:border-slate-700">
                  <td className="py-2 px-3 text-slate-900 dark:text-white font-medium">{cred.service}</td>
                  <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                    <code className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded text-xs">
                      {cred.username}
                    </code>
                  </td>
                  <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                    <code className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded text-xs">
                      {cred.password}
                    </code>
                  </td>
                  <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{cred.context}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg">
          <div className="flex items-center gap-2 text-red-700 dark:text-red-400">
            <Settings className="w-5 h-5" />
            <span className="font-semibold">Security Notice:</span>
          </div>
          <p className="text-red-600 dark:text-red-400 text-sm mt-1">
            Change these credentials immediately in the .env file before deploying to a public server.
          </p>
        </div>
      </div>

      <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-2xl p-8 text-white">
        <div className="text-center">
          <Layers className="w-16 h-16 mx-auto mb-4 text-green-200" />
          <h3 className="text-2xl font-bold mb-2">Modular Architecture</h3>
          <p className="text-green-100 mb-6 max-w-2xl mx-auto">
            Clean separation of concerns with dedicated directories for infrastructure, applications, and configuration management.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold">45+</div>
              <div className="text-green-200 text-sm">Services</div>
            </div>
            <div>
              <div className="text-2xl font-bold">6</div>
              <div className="text-green-200 text-sm">Main Directories</div>
            </div>
            <div>
              <div className="text-2xl font-bold">HA</div>
              <div className="text-green-200 text-sm">Infrastructure</div>
            </div>
            <div>
              <div className="text-2xl font-bold">Docker</div>
              <div className="text-green-200 text-sm">Orchestrated</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectStructure;