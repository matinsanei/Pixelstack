import React, { useState } from 'react';
import { Server, Database, Globe, Activity, Shield, Zap, Layers, Settings, Terminal, Code, Eye, BarChart3, Network, HardDrive, Cpu, Monitor } from 'lucide-react';

const DockerCompose = () => {
  const [activeCategory, setActiveCategory] = useState('overview');

  const serviceCategories = [
    {
      id: 'overview',
      title: 'Overview',
      icon: Server,
      description: 'Complete introduction to the main docker-compose.yml and overall system architecture',
      color: 'blue'
    },
    {
      id: 'infrastructure',
      title: 'Infrastructure',
      icon: Database,
      description: 'Database, cache, storage and core infrastructure services',
      color: 'green'
    },
    {
      id: 'applications',
      title: 'Applications',
      icon: Globe,
      description: 'Application services, APIs and frontend applications',
      color: 'purple'
    },
    {
      id: 'monitoring',
      title: 'Monitoring',
      icon: Activity,
      description: 'Monitoring, observability and alerting systems',
      color: 'orange'
    },
    {
      id: 'networking',
      title: 'Networking',
      icon: Network,
      description: 'Reverse proxy, load balancers and networking infrastructure',
      color: 'cyan'
    },
    {
      id: 'development',
      title: 'Development',
      icon: Code,
      description: 'Development tools, debugging utilities and CI/CD services',
      color: 'indigo'
    },
    {
      id: 'additional',
      title: 'Additional Services',
      icon: Settings,
      description: 'Supporting services, utilities and auxiliary systems',
      color: 'gray'
    }
  ];

  const infrastructureServices = [
    {
      name: 'PostgreSQL HA Cluster',
      services: ['postgres-primary', 'postgres-replica-1', 'postgres-replica-2', 'pgbouncer', 'postgres-backup'],
      description: 'High-availability PostgreSQL cluster with streaming replication, connection pooling, and automated backups',
      ports: ['5432', '5433', '5434', '6432', '5432'],
      features: ['Streaming Replication', 'Automatic Failover', 'Connection Pooling (PgBouncer)', 'Automated Backups', 'Health Monitoring'],
      icon: Database,
      status: 'production'
    },
    {
      name: 'Redis Cluster',
      services: ['redis-master'],
      description: 'Redis master instance with persistence and high availability',
      ports: ['6379'],
      features: ['Master-Slave Setup', 'Persistence (RDB/AOF)', 'Pub/Sub', 'Caching Layer'],
      icon: Zap,
      status: 'production'
    },
    {
      name: 'MinIO Object Storage',
      services: ['minio-lb', 'createbuckets'],
      description: 'S3-compatible object storage with load balancing and automated bucket creation',
      ports: ['9000', '9001'],
      features: ['S3 API Compatible', 'Load Balancing', 'Automated Bucket Setup', 'Multi-tenant Storage'],
      icon: HardDrive,
      status: 'production'
    }
  ];

  const applicationServices = [
    {
      name: 'Artemis Platform',
      services: ['artemis-api', 'artemis-frontend'],
      description: 'Visual development platform with code generation and project management',
      ports: ['3100', '3200'],
      features: ['Visual Editor', 'Code Generation', 'Project Management', 'Real-time Collaboration', 'Plugin System'],
      icon: Code,
      status: 'development'
    },
    {
      name: 'Frontend Applications',
      services: ['web-frontend', 'admin-frontend'],
      description: 'Customer-facing web application and admin dashboard',
      ports: ['3001', '3002'],
      features: ['React SPA', 'Admin Dashboard', 'User Authentication', 'Responsive Design'],
      icon: Globe,
      status: 'development'
    },
    {
      name: 'Saleor E-commerce',
      services: ['saleor-api', 'saleor-dashboard', 'saleor-worker', 'saleor-db', 'saleor-redis'],
      description: 'Complete e-commerce platform with GraphQL API and admin dashboard',
      ports: ['8000', '9000'],
      features: ['GraphQL API', 'Admin Dashboard', 'Payment Integration', 'Order Management', 'Product Catalog'],
      icon: Globe,
      status: 'production'
    },
    {
      name: 'Strapi CMS',
      services: ['strapi-enterprise'],
      description: 'Enterprise headless content management system',
      ports: ['1337'],
      features: ['Content Types', 'API Generation', 'Admin Panel', 'Plugin System', 'Multi-environment'],
      icon: Layers,
      status: 'production'
    },
    {
      name: 'Custom API',
      services: ['custom-api'],
      description: 'Custom REST API for business logic and integrations',
      ports: ['3000'],
      features: ['REST API', 'Business Logic', 'Third-party Integrations', 'Authentication', 'Rate Limiting'],
      icon: Server,
      status: 'development'
    }
  ];

  const monitoringServices = [
    {
      name: 'Prometheus Monitoring',
      services: ['prometheus', 'alertmanager', 'grafana'],
      description: 'Complete monitoring stack with metrics collection, alerting, and visualization',
      ports: ['9090', '9093', '3002'],
      features: ['Metrics Collection', 'Alerting Rules', 'Grafana Dashboards', 'Service Discovery'],
      icon: Monitor,
      status: 'production'
    },
    {
      name: 'Exporters & Collectors',
      services: ['node-exporter', 'postgres-exporter', 'redis-exporter', 'cadvisor', 'blackbox-exporter'],
      description: 'Metrics exporters for system, database, and application monitoring',
      ports: ['9100', '9187', '9121', '8080', '9115'],
      features: ['System Metrics', 'Database Monitoring', 'Container Metrics', 'Blackbox Probing'],
      icon: Activity,
      status: 'production'
    },
    {
      name: 'Tracing & Observability',
      services: ['jaeger'],
      description: 'Distributed tracing system for request tracking and performance analysis',
      ports: ['16686'],
      features: ['Distributed Tracing', 'Performance Monitoring', 'Request Correlation', 'Service Dependencies'],
      icon: Eye,
      status: 'production'
    }
  ];

  const networkingServices = [
    {
      name: 'Traefik Reverse Proxy',
      services: ['traefik'],
      description: 'Modern reverse proxy with automatic service discovery and SSL termination',
      ports: ['80', '443', '8089'],
      features: ['Auto SSL', 'Load Balancing', 'Service Discovery', 'Dashboard', 'Middleware Support'],
      icon: Network,
      status: 'production'
    },
    {
      name: 'Load Balancers',
      services: ['haproxy-lb'],
      description: 'High-performance TCP/HTTP load balancer with health checks',
      ports: ['8080'],
      features: ['Layer 4/7 Balancing', 'SSL Termination', 'Health Checks', 'Session Persistence'],
      icon: Shield,
      status: 'production'
    },
    {
      name: 'Caching Layer',
      services: ['varnish-cache', 'nginx-static'],
      description: 'HTTP caching and static file serving optimization',
      ports: ['80'],
      features: ['HTTP Caching', 'ESI Support', 'Static File Serving', 'Performance Optimization'],
      icon: Zap,
      status: 'production'
    }
  ];

  const developmentServices = [
    {
      name: 'Development Tools',
      services: ['verdaccio', 'ops-center', 'pgadmin', 'redis-commander', 'mailpit'],
      description: 'Complete development toolkit for local development and debugging',
      ports: ['4873', '10101', '5050', '8081', '1025/8025'],
      features: ['Private NPM Registry', 'Operations CLI/API', 'Database GUI', 'Redis Management', 'Email Testing'],
      icon: Terminal,
      status: 'development'
    }
  ];

  const additionalServices = [
    {
      name: 'Operations Center',
      services: ['ops-center'],
      description: 'Rust-based operations and management CLI/API for system administration',
      ports: ['10101'],
      features: ['System Management', 'Health Monitoring', 'Configuration Management', 'Troubleshooting Tools'],
      icon: Settings,
      status: 'production'
    },
    {
      name: 'Email Testing',
      services: ['mailpit'],
      description: 'Local email testing server for development and debugging',
      ports: ['1025', '8025'],
      features: ['SMTP Server', 'Web Interface', 'Email Capture', 'Development Testing'],
      icon: Terminal,
      status: 'development'
    }
  ];

  const renderServiceCard = (service) => (
    <div key={service.name} className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-lg transition-all duration-300">
      <div className="flex items-start gap-4 mb-4">
        <div className={`p-3 rounded-xl ${
          service.status === 'production' ? 'bg-green-100 dark:bg-green-900/20' : 'bg-blue-100 dark:bg-blue-900/20'
        }`}>
          <service.icon className={`w-6 h-6 ${
            service.status === 'production' ? 'text-green-600 dark:text-green-400' : 'text-blue-600 dark:text-blue-400'
          }`} />
        </div>
        <div className="flex-1">
          <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">
            {service.name}
          </h4>
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
              service.status === 'production'
                ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400'
                : 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400'
            }`}>
              {service.status === 'production' ? 'Production' : 'Development'}
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
            {service.description}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">Services:</div>
          <div className="flex flex-wrap gap-2">
            {service.services.map(svc => (
              <code key={svc} className="px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded text-xs font-mono">
                {svc}
              </code>
            ))}
          </div>
        </div>

        <div>
          <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">Ports:</div>
          <div className="flex flex-wrap gap-2">
            {service.ports.map(port => (
              <span key={port} className="px-2 py-1 bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400 rounded text-xs font-mono">
                {port}
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">Features:</div>
          <div className="flex flex-wrap gap-2">
            {service.features.map(feature => (
              <span key={feature} className="px-2 py-1 bg-purple-100 dark:bg-purple-900/20 text-purple-800 dark:text-purple-400 rounded text-xs">
                {feature}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-slate-950/20 dark:to-blue-950/20 rounded-2xl p-8 border border-blue-200 dark:border-blue-800">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 bg-blue-100 dark:bg-blue-900/20 rounded-xl">
            <Server className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
              Main Docker Compose
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Complete system architecture with 40+ containerized services
            </p>
          </div>
        </div>
        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
          The main docker-compose.yml file for PixelStack includes all the services required to run a complete
          software development platform. This file organizes more than 40 services and provides the complete infrastructure.
        </p>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
        {serviceCategories.map(category => (
          <button
            key={category.id}
            onClick={() => setActiveCategory(category.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
              activeCategory === category.id
                ? `bg-white dark:bg-slate-700 text-${category.color}-600 dark:text-${category.color}-400 shadow-sm`
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <category.icon className="w-4 h-4" />
            {category.title}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="space-y-8">
        {activeCategory === 'overview' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">
                Overall System Architecture
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">40+</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Services</div>
                </div>
                <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">6</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Databases</div>
                </div>
                <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">15+</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Ports</div>
                </div>
                <div className="text-center p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">100%</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">HA</div>
                </div>
              </div>
              <div className="prose dark:prose-invert max-w-none">
                <p>
                  The main docker-compose.yml file for PixelStack defines a complete cloud-native infrastructure that includes:
                </p>
                <ul>
                  <li><strong>Data Infrastructure:</strong> PostgreSQL HA Cluster (Primary + 2 Replicas), Redis, MinIO S3 Storage, PgBouncer Connection Pooling, Automated Backups</li>
                  <li><strong>Applications:</strong> Artemis Visual Development Platform, Saleor E-commerce Suite, Strapi Enterprise CMS, Custom APIs, Frontend Applications</li>
                  <li><strong>Monitoring & Observability:</strong> Prometheus, Grafana, Jaeger Tracing, AlertManager, Multiple Exporters (Node, Postgres, Redis, cAdvisor, Blackbox)</li>
                  <li><strong>Networking & Load Balancing:</strong> Traefik Reverse Proxy, HAProxy Load Balancer, Varnish Cache, Nginx Static Server</li>
                  <li><strong>Development Tools:</strong> Verdaccio Private Registry, Operations Center (Rust), PgAdmin, Redis Commander, Mailpit</li>
                  <li><strong>Supporting Services:</strong> Health Checks, Service Discovery, SSL Termination, Email Testing, Operations CLI</li>
                </ul>
                <p>
                  All services are configured with health checks, proper resource limits, restart policies, and comprehensive logging for production deployment.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeCategory === 'infrastructure' && (
          <div className="space-y-6">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Data Infrastructure and Storage</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {infrastructureServices.map(renderServiceCard)}
            </div>
          </div>
        )}

        {activeCategory === 'applications' && (
          <div className="space-y-6">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Applications and APIs</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {applicationServices.map(renderServiceCard)}
            </div>
          </div>
        )}

        {activeCategory === 'monitoring' && (
          <div className="space-y-6">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Monitoring and Observability</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {monitoringServices.map(renderServiceCard)}
            </div>
          </div>
        )}

        {activeCategory === 'networking' && (
          <div className="space-y-6">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Networking and Load Balancing</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {networkingServices.map(renderServiceCard)}
            </div>
          </div>
        )}

        {activeCategory === 'development' && (
          <div className="space-y-6">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Development Tools</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {developmentServices.map(renderServiceCard)}
            </div>
          </div>
        )}

        {activeCategory === 'additional' && (
          <div className="space-y-6">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Additional Services</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {additionalServices.map(renderServiceCard)}
            </div>
          </div>
        )}
      </div>

      {/* Quick Commands */}
      <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-6 border border-slate-200 dark:border-slate-700">
        <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
          Useful Commands
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <code className="text-sm text-slate-800 dark:text-slate-200">
              docker-compose up -d
            </code>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Start all services</p>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <code className="text-sm text-slate-800 dark:text-slate-200">
              docker-compose ps
            </code>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">View service status</p>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <code className="text-sm text-slate-800 dark:text-slate-200">
              docker-compose logs -f [service]
            </code>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">View service logs</p>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <code className="text-sm text-slate-800 dark:text-slate-200">
              docker-compose down
            </code>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Stop all services</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DockerCompose;