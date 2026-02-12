import React, { useState } from 'react';
import { Server, Settings, Database, Globe, Shield, Zap, Code, FileText, CheckCircle, ArrowRight, Layers, Download, Play, AlertTriangle, Monitor, Lock, Backup, TrendingUp } from 'lucide-react';

const StrapiManagement = () => {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', title: 'Overview', icon: Server },
    { id: 'quickstart', title: 'Quick Start', icon: Zap },
    { id: 'deployment', title: 'Deployment', icon: Settings },
    { id: 'architecture', title: 'Architecture', icon: Layers },
    { id: 'management', title: 'Management', icon: Globe },
    { id: 'troubleshooting', title: 'Troubleshooting', icon: AlertTriangle }
  ];

  const features = [
    {
      icon: Server,
      title: 'Multi-Deployment Support',
      description: 'Manage dev, staging, and production environments independently'
    },
    {
      icon: Download,
      title: 'Template-Based Setup',
      description: 'Clean Strapi template for consistent deployments'
    },
    {
      icon: Shield,
      title: 'Docker-Ready',
      description: 'Complete Docker configuration with security best practices'
    },
    {
      icon: Database,
      title: 'Database Flexibility',
      description: 'Support for SQLite, PostgreSQL with automatic configuration'
    }
  ];

  const quickStartSteps = [
    {
      step: 1,
      title: 'Clone Repository',
      commands: ['git clone https://github.com/yourusername/ignitestack.git', 'cd ignitestack'],
      description: 'Get the IgniteStack repository'
    },
    {
      step: 2,
      title: 'Launch CLI',
      commands: ['./ignite-cli.sh'],
      description: 'Start the interactive CLI interface'
    },
    {
      step: 3,
      title: 'Choose Strapi Manager',
      commands: ['Select option 17: Strapi Manager'],
      description: 'Navigate to Strapi management section'
    },
    {
      step: 4,
      title: 'Download Fresh Strapi',
      commands: ['Option 1: Download Fresh Strapi', 'Version: [Enter for 5.6.0]', 'TypeScript: yes'],
      description: 'Get the latest Strapi version'
    },
    {
      step: 5,
      title: 'Create Deployment',
      commands: ['Option 3: Create Deployment', 'Name: dev', 'Port: 1337', 'Database: strapi_dev'],
      description: 'Set up your development environment'
    },
    {
      step: 6,
      title: 'Configure for Docker',
      commands: ['Option 5: Configure for Docker'],
      description: 'Generate Docker configuration'
    },
    {
      step: 7,
      title: 'Add to Compose',
      commands: ['Option 6: Add to docker-compose'],
      description: 'Integrate with docker-compose.yml'
    },
    {
      step: 8,
      title: 'Build & Start',
      commands: ['Option 7: Build & Start'],
      description: 'Launch your Strapi instance'
    }
  ];

  const architecture = {
    directoryStructure: [
      {
        name: 'strapi-fresh/',
        type: 'template',
        desc: 'Clean Strapi template (READ-ONLY)',
        contents: ['package.json', 'src/', 'config/']
      },
      {
        name: 'strapi-deployments/',
        type: 'deployments',
        desc: 'Your custom deployments',
        contents: ['dev/', 'prod/', 'staging/']
      },
      {
        name: 'nginx/',
        type: 'proxy',
        desc: 'Reverse proxy configuration',
        contents: ['nginx.conf']
      },
      {
        name: 'docker-compose.yml',
        type: 'orchestration',
        desc: 'Main service orchestration',
        contents: []
      }
    ],
    dockerStages: [
      { stage: 'deps', desc: 'Install dependencies' },
      { stage: 'builder', desc: 'Build admin panel' },
      { stage: 'runner', desc: 'Production runtime' }
    ]
  };

  const managementFeatures = [
    {
      title: 'Content Types',
      description: 'Create and manage content types, fields, and relations',
      icon: FileText
    },
    {
      title: 'User Management',
      description: 'Manage administrators, roles, and permissions',
      icon: Shield
    },
    {
      title: 'Media Library',
      description: 'Upload and organize images, videos, and documents',
      icon: Database
    },
    {
      title: 'API Access',
      description: 'REST and GraphQL API endpoints with authentication',
      icon: Code
    }
  ];

  const troubleshooting = [
    {
      issue: 'White Page (Blank Admin)',
      symptoms: ['Admin panel shows blank page', 'No console errors visible'],
      solution: [
        'Check ADMIN_URL in docker-compose.yml (should be /strapi/admin)',
        'Rebuild container: docker compose down strapi && docker compose up -d --build strapi'
      ]
    },
    {
      issue: '404 Not Found',
      symptoms: ['Cannot access /strapi/admin', 'Nginx returns 404'],
      solution: [
        'Check nginx.conf location block: location /strapi/ { proxy_pass http://strapi/strapi/; }',
        'Restart nginx: docker compose restart nginx'
      ]
    },
    {
      issue: 'Permission Denied',
      symptoms: ['Container fails to start', 'File permission errors'],
      solution: [
        'Fix ownership: docker exec -u root ignitestack_strapi chown -R strapi:nodejs /app/.tmp /app/public',
        'Restart container: docker compose restart strapi'
      ]
    },
    {
      issue: 'Build Failed',
      symptoms: ['Docker build fails', 'Network timeout errors'],
      solution: [
        'Retry build: docker compose build strapi',
        'Check network connectivity and retry'
      ]
    }
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-8">
            <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-2xl p-8">
              <div className="flex items-center gap-4 mb-6">
                <Server className="w-12 h-12 text-purple-600" />
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                    Strapi CMS Management
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">
                    Professional content management system for IgniteStack
                  </p>
                </div>
              </div>
              <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed">
                Comprehensive Strapi CMS management with multi-deployment support, Docker integration,
                and enterprise-grade features for content creation and API management.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {features.map((feature, index) => (
                <div key={index} className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <feature.icon className="w-6 h-6 text-purple-600 dark:text-purple-400" />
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

            <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-4">
                Why Choose Strapi?
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-blue-700 dark:text-blue-300">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Open-source headless CMS</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>REST and GraphQL APIs</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Plugin ecosystem</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Admin panel included</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>TypeScript support</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Database flexibility</span>
                </div>
              </div>
            </div>
          </div>
        );

      case 'quickstart':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Quick Start Guide - 5 Minutes Setup
              </h3>
              <div className="space-y-6">
                {quickStartSteps.map((step, index) => (
                  <div key={index} className="flex items-start gap-4">
                    <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <span className="text-purple-600 dark:text-purple-400 font-semibold">{step.step}</span>
                    </div>
                    <div className="flex-1">
                      <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                        {step.title}
                      </h4>
                      <p className="text-slate-600 dark:text-slate-400 mb-3">
                        {step.description}
                      </p>
                      <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                        <div className="space-y-1">
                          {step.commands.map((cmd, cmdIndex) => (
                            <code key={cmdIndex} className="block text-sm text-slate-600 dark:text-slate-400 font-mono">
                              {cmd}
                            </code>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <Globe className="w-6 h-6 text-green-600" />
                <h4 className="text-lg font-semibold text-green-800 dark:text-green-200">
                  Access Your Strapi Instance
                </h4>
              </div>
              <div className="space-y-3 text-sm text-green-700 dark:text-green-300">
                <div>
                  <strong>Admin Panel:</strong> <code className="bg-green-100 dark:bg-green-800 px-2 py-1 rounded">http://192.168.183.128/strapi/admin</code>
                </div>
                <div>
                  <strong>API Base:</strong> <code className="bg-green-100 dark:bg-green-800 px-2 py-1 rounded">http://192.168.183.128/strapi/api</code>
                </div>
                <div className="mt-4">
                  <strong>First Login:</strong> Create your administrator account when prompted
                </div>
              </div>
            </div>
          </div>
        );

      case 'deployment':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Deployment Management
              </h3>
              <div className="space-y-6">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Environment Types</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-lg p-4">
                      <h5 className="font-medium text-blue-800 dark:text-blue-200 mb-2">Development</h5>
                      <div className="text-sm text-blue-700 dark:text-blue-300 space-y-1">
                        <div>• Hot reload enabled</div>
                        <div>• Debug logging</div>
                        <div>• Local database</div>
                      </div>
                    </div>
                    <div className="bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                      <h5 className="font-medium text-yellow-800 dark:text-yellow-200 mb-2">Staging</h5>
                      <div className="text-sm text-yellow-700 dark:text-yellow-300 space-y-1">
                        <div>• Production build</div>
                        <div>• Test data</div>
                        <div>• Pre-deployment validation</div>
                      </div>
                    </div>
                    <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-lg p-4">
                      <h5 className="font-medium text-green-800 dark:text-green-200 mb-2">Production</h5>
                      <div className="text-sm text-green-700 dark:text-green-300 space-y-1">
                        <div>• Optimized build</div>
                        <div>• Production database</div>
                        <div>• Security hardening</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Deployment Commands</h4>
                  <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <strong className="text-slate-900 dark:text-white">Create New Deployment:</strong>
                        <code className="block mt-1 text-slate-600 dark:text-slate-400">./ignite-cli.sh → 17 → 3</code>
                      </div>
                      <div>
                        <strong className="text-slate-900 dark:text-white">Configure Docker:</strong>
                        <code className="block mt-1 text-slate-600 dark:text-slate-400">./ignite-cli.sh → 17 → 5</code>
                      </div>
                      <div>
                        <strong className="text-slate-900 dark:text-white">Update Compose:</strong>
                        <code className="block mt-1 text-slate-600 dark:text-slate-400">./ignite-cli.sh → 17 → 6</code>
                      </div>
                      <div>
                        <strong className="text-slate-900 dark:text-white">Build & Deploy:</strong>
                        <code className="block mt-1 text-slate-600 dark:text-slate-400">./ignite-cli.sh → 17 → 7</code>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'architecture':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                System Architecture
              </h3>

              <div className="space-y-6">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Directory Structure</h4>
                  <div className="space-y-4">
                    {architecture.directoryStructure.map((dir, index) => (
                      <div key={index} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                        <div className="flex items-center gap-3 mb-2">
                          <code className="font-mono text-slate-900 dark:text-white">{dir.name}</code>
                          <span className={`px-2 py-1 rounded text-xs ${
                            dir.type === 'template' ? 'bg-blue-100 text-blue-800' :
                            dir.type === 'deployments' ? 'bg-green-100 text-green-800' :
                            dir.type === 'proxy' ? 'bg-purple-100 text-purple-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {dir.type}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">{dir.desc}</p>
                        {dir.contents.length > 0 && (
                          <div className="text-xs text-slate-500 dark:text-slate-500">
                            Contains: {dir.contents.join(', ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Docker Build Process</h4>
                  <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                    <div className="space-y-3">
                      {architecture.dockerStages.map((stage, index) => (
                        <div key={index} className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                            <span className="text-blue-600 dark:text-blue-400 font-semibold">{index + 1}</span>
                          </div>
                          <div>
                            <div className="font-medium text-slate-900 dark:text-white">{stage.stage}</div>
                            <div className="text-sm text-slate-600 dark:text-slate-400">{stage.desc}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-purple-50 dark:bg-purple-900/20 border-2 border-purple-200 dark:border-purple-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-purple-800 dark:text-purple-200 mb-4">
                Data Flow Architecture
              </h4>
              <div className="text-sm text-purple-700 dark:text-purple-300">
                <div className="mb-4">
                  <strong>Request Flow:</strong> Browser → Nginx → Strapi Container → Database
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <strong>Admin Panel:</strong> Content management interface
                  </div>
                  <div>
                    <strong>API Layer:</strong> REST and GraphQL endpoints
                  </div>
                  <div>
                    <strong>Database:</strong> SQLite/PostgreSQL with migrations
                  </div>
                  <div>
                    <strong>Media:</strong> File upload and management
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'management':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Content Management
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {managementFeatures.map((feature, index) => (
                  <div key={index} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <feature.icon className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                      <h4 className="font-semibold text-slate-900 dark:text-white">
                        {feature.title}
                      </h4>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {feature.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-4">
                Strapi Admin Features
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-blue-700 dark:text-blue-300">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Content-Types Builder</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Media Library</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Plugin Manager</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Internationalization</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Role-Based Access</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>API Documentation</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Webhook Support</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Custom Plugins</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-4">
                API Capabilities
              </h4>
              <div className="space-y-3 text-sm text-green-700 dark:text-green-300">
                <div>
                  <strong>REST API:</strong> Full CRUD operations with filtering, sorting, and pagination
                </div>
                <div>
                  <strong>GraphQL:</strong> Flexible queries with relations and custom resolvers
                </div>
                <div>
                  <strong>Authentication:</strong> JWT tokens, API tokens, and custom auth providers
                </div>
                <div>
                  <strong>Upload:</strong> File and image upload with transformation capabilities
                </div>
              </div>
            </div>
          </div>
        );

      case 'troubleshooting':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Common Issues & Solutions
              </h3>
              <div className="space-y-6">
                {troubleshooting.map((item, index) => (
                  <div key={index} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <AlertTriangle className="w-6 h-6 text-red-500" />
                      <h4 className="text-lg font-semibold text-slate-900 dark:text-white">
                        {item.issue}
                      </h4>
                    </div>
                    <div className="mb-4">
                      <h5 className="font-medium text-slate-700 dark:text-slate-300 mb-2">Symptoms:</h5>
                      <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                        {item.symptoms.map((symptom, symIndex) => (
                          <li key={symIndex} className="flex items-center gap-2">
                            <div className="w-1.5 h-1.5 bg-red-400 rounded-full"></div>
                            <span>{symptom}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h5 className="font-medium text-slate-700 dark:text-slate-300 mb-2">Solutions:</h5>
                      <div className="bg-white dark:bg-slate-600 rounded p-3">
                        <div className="space-y-2">
                          {item.solution.map((solution, solIndex) => (
                            <div key={solIndex} className="flex items-start gap-2 text-sm">
                              <ArrowRight className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                              <span className="text-slate-600 dark:text-slate-400">{solution}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-200 dark:border-yellow-800 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <Monitor className="w-6 h-6 text-yellow-600" />
                <h4 className="text-lg font-semibold text-yellow-800 dark:text-yellow-200">
                  Monitoring & Health Checks
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-yellow-700 dark:text-yellow-300">
                <div>
                  <strong>Health Check:</strong>
                  <code className="block mt-1 bg-yellow-100 dark:bg-yellow-800 px-2 py-1 rounded">
                    curl http://192.168.183.128/strapi/_health
                  </code>
                </div>
                <div>
                  <strong>View Logs:</strong>
                  <code className="block mt-1 bg-yellow-100 dark:bg-yellow-800 px-2 py-1 rounded">
                    docker logs -f ignitestack_strapi
                  </code>
                </div>
                <div>
                  <strong>Container Stats:</strong>
                  <code className="block mt-1 bg-yellow-100 dark:bg-yellow-800 px-2 py-1 rounded">
                    docker stats ignitestack_strapi
                  </code>
                </div>
                <div>
                  <strong>CLI Health Check:</strong>
                  <code className="block mt-1 bg-yellow-100 dark:bg-yellow-800 px-2 py-1 rounded">
                    ./ignite-cli.sh → 17 → 11
                  </code>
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
                    ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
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

export default StrapiManagement;