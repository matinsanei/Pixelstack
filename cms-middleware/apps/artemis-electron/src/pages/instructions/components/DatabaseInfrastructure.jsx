import React, { useState } from 'react';
import {
  Database, Server, Zap, HardDrive, Activity, Shield,
  ChevronRight, Code, Terminal, Settings, AlertTriangle,
  CheckCircle, ArrowRight, Layers, Globe, BarChart3
} from 'lucide-react';

const DatabaseInfrastructure = () => {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', title: 'Architecture Overview', icon: Layers },
    { id: 'postgresql', title: 'PostgreSQL Cluster', icon: Database },
    { id: 'redis', title: 'Redis Sentinel', icon: Zap },
    { id: 'clickhouse', title: 'ClickHouse Analytics', icon: BarChart3 },
    { id: 'minio', title: 'MinIO Storage', icon: HardDrive },
    { id: 'monitoring', title: 'Monitoring & Management', icon: Activity },
    { id: 'operations', title: 'Operations & Maintenance', icon: Settings }
  ];

  const architecture = {
    postgresql: {
      title: 'PostgreSQL 16 Cluster',
      description: 'Production-ready PostgreSQL cluster with streaming replication',
      specs: [
        'Primary + 2 Read Replicas',
        'PgBouncer Connection Pooling (10,000 connections)',
        'Streaming Replication with WAL',
        '4GB Shared Buffers, 12GB Effective Cache',
        'Extensions: uuid-ossp, pgcrypto, pg_trgm, pg_stat_statements'
      ],
      connection: {
        primary: 'postgresql://app_user:password@pgbouncer:6432/pixelstack_db',
        replica: 'postgresql://readonly_user:password@postgres-replica-1:5432/pixelstack_db'
      }
    },
    redis: {
      title: 'Redis Sentinel Cluster',
      description: 'High-availability Redis cluster with automatic failover',
      specs: [
        'Master + 2 Replicas + 3 Sentinels',
        '4GB Memory per node',
        'AOF + RDB Persistence',
        'allkeys-lru Eviction Policy',
        'Use Cases: Caching, Sessions, Queues'
      ],
      connection: {
        sentinel: 'redis-sentinel-1:26379, redis-sentinel-2:26379, redis-sentinel-3:26379',
        direct: 'redis-master:6379'
      }
    },
    clickhouse: {
      title: 'ClickHouse Analytics Cluster',
      description: 'High-performance analytical database for big data',
      specs: [
        '2 Shards with Replication',
        '8GB Memory per node',
        'LZ4 Compression',
        'Columnar Storage Engine',
        'Use Cases: Analytics, Reports, Logs'
      ],
      connection: 'http://clickhouse-shard1:8123'
    },
    minio: {
      title: 'MinIO Distributed Storage',
      description: 'S3-compatible object storage for media and files',
      specs: [
        '4 Nodes in Distributed Mode',
        'Erasure Coding (2+2)',
        '50% Storage Efficiency',
        'Nginx Load Balancer',
        'Use Cases: Images, Videos, Uploads'
      ],
      connection: 'http://minio-lb:9000'
    }
  };

  const quickStart = [
    {
      step: 1,
      title: 'Prerequisites Check',
      commands: [
        'docker --version  # >= 24.0',
        'docker compose version  # >= 2.20',
        '# Hardware: 8+ cores, 32GB+ RAM, 500GB+ SSD'
      ],
      description: 'Ensure Docker and system requirements are met'
    },
    {
      step: 2,
      title: 'Environment Setup',
      commands: [
        'cd database-infrastructure',
        'cp .env.example .env',
        'nano .env  # Edit passwords'
      ],
      description: 'Configure environment variables and passwords'
    },
    {
      step: 3,
      title: 'Launch Infrastructure',
      commands: [
        'docker compose -f docker-compose.db.yml up -d',
        'docker compose -f docker-compose.db.yml ps'
      ],
      description: 'Start all database services and verify status'
    },
    {
      step: 4,
      title: 'Health Checks',
      commands: [
        'docker exec pixelstack_postgres_primary psql -U pixelstack -d pixelstack_db -c "SELECT version();"',
        'docker exec pixelstack_redis_master redis-cli -a "PASSWORD" ping',
        'curl http://localhost:8123/ping',
        'curl http://localhost:9000/minio/health/live'
      ],
      description: 'Verify all services are running correctly'
    }
  ];

  const managementUrls = [
    { name: 'Grafana', url: 'http://localhost:3000', user: 'admin', desc: 'Monitoring dashboards' },
    { name: 'Prometheus', url: 'http://localhost:9090', user: '-', desc: 'Metrics collection' },
    { name: 'pgAdmin', url: 'http://localhost:5050', user: 'admin@pixelstack.com', desc: 'PostgreSQL management' },
    { name: 'Redis Commander', url: 'http://localhost:8081', user: '-', desc: 'Redis GUI' },
    { name: 'MinIO Console', url: 'http://localhost:9001', user: 'minioadmin', desc: 'Object storage management' }
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-8">
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">
                Enterprise Database Architecture
              </h3>
              <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed mb-6">
                Production-ready infrastructure supporting 100,000+ concurrent users with high availability,
                automatic failover, and enterprise-grade performance.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600">100K+</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Concurrent Users</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-green-600">50K+</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Requests/Second</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-purple-600">10K</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">DB Connections</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-orange-600">TB+</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Storage Capacity</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {Object.entries(architecture).map(([key, service]) => (
                <div key={key} className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-6">
                  <h4 className="text-xl font-semibold text-slate-900 dark:text-white mb-3">
                    {service.title}
                  </h4>
                  <p className="text-slate-600 dark:text-slate-400 mb-4">
                    {service.description}
                  </p>
                  <ul className="space-y-2">
                    {service.specs.slice(0, 3).map((spec, index) => (
                      <li key={index} className="flex items-center gap-2 text-sm">
                        <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span className="text-slate-600 dark:text-slate-400">{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        );

      case 'postgresql':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <div className="flex items-center gap-4 mb-6">
                <Database className="w-12 h-12 text-blue-600" />
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                    PostgreSQL 16 Cluster
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">
                    High-performance relational database with advanced features
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Architecture</h4>
                  <ul className="space-y-3">
                    {architecture.postgresql.specs.map((spec, index) => (
                      <li key={index} className="flex items-start gap-3">
                        <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <span className="text-slate-600 dark:text-slate-400">{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Connection Examples</h4>
                  <div className="space-y-4">
                    <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                      <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">Primary (Write via PgBouncer)</div>
                      <code className="text-xs text-slate-600 dark:text-slate-400 break-all">
                        {architecture.postgresql.connection.primary}
                      </code>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                      <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">Replica (Read-only)</div>
                      <code className="text-xs text-slate-600 dark:text-slate-400 break-all">
                        {architecture.postgresql.connection.replica}
                      </code>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-200 dark:border-yellow-800 rounded-2xl p-6">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-yellow-600 flex-shrink-0 mt-1" />
                <div>
                  <h4 className="text-lg font-semibold text-yellow-800 dark:text-yellow-200 mb-2">
                    Performance Optimization
                  </h4>
                  <div className="space-y-2 text-sm text-yellow-700 dark:text-yellow-300">
                    <p>• Use PgBouncer for connection pooling in production</p>
                    <p>• Implement proper indexing for frequently queried columns</p>
                    <p>• Monitor slow queries with pg_stat_statements</p>
                    <p>• Use read replicas for SELECT operations</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'redis':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <div className="flex items-center gap-4 mb-6">
                <Zap className="w-12 h-12 text-red-600" />
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                    Redis Sentinel Cluster
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">
                    High-availability caching and session management
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Cluster Configuration</h4>
                  <ul className="space-y-3">
                    {architecture.redis.specs.map((spec, index) => (
                      <li key={index} className="flex items-start gap-3">
                        <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <span className="text-slate-600 dark:text-slate-400">{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Connection Methods</h4>
                  <div className="space-y-4">
                    <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                      <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">Sentinel (Recommended)</div>
                      <code className="text-xs text-slate-600 dark:text-slate-400">
                        {architecture.redis.connection.sentinel}
                      </code>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                      <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">Direct Connection</div>
                      <code className="text-xs text-slate-600 dark:text-slate-400">
                        {architecture.redis.connection.direct}
                      </code>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'clickhouse':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <div className="flex items-center gap-4 mb-6">
                <BarChart3 className="w-12 h-12 text-orange-600" />
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                    ClickHouse Analytics Cluster
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">
                    Fast analytical database for big data processing
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Technical Specifications</h4>
                  <ul className="space-y-3">
                    {architecture.clickhouse.specs.map((spec, index) => (
                      <li key={index} className="flex items-start gap-3">
                        <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <span className="text-slate-600 dark:text-slate-400">{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">HTTP Endpoint</h4>
                  <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                    <code className="text-sm text-slate-600 dark:text-slate-400">
                      {architecture.clickhouse.connection}
                    </code>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                    Use HTTP interface for queries and data insertion
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      case 'minio':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <div className="flex items-center gap-4 mb-6">
                <HardDrive className="w-12 h-12 text-purple-600" />
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                    MinIO Distributed Storage
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">
                    S3-compatible object storage for media and files
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Storage Configuration</h4>
                  <ul className="space-y-3">
                    {architecture.minio.specs.map((spec, index) => (
                      <li key={index} className="flex items-start gap-3">
                        <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <span className="text-slate-600 dark:text-slate-400">{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">S3 Endpoint</h4>
                  <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                    <code className="text-sm text-slate-600 dark:text-slate-400">
                      {architecture.minio.connection}
                    </code>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                    Compatible with AWS S3 SDK and tools
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      case 'monitoring':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Management Interfaces
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {managementUrls.map((service, index) => (
                  <div key={index} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-2">
                      {service.name}
                    </h4>
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                      <strong>URL:</strong> {service.url}
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                      <strong>User:</strong> {service.user}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-500">
                      {service.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-4">
                Grafana Dashboard IDs
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">9628</div>
                  <div className="text-sm text-blue-700 dark:text-blue-300">PostgreSQL</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">11835</div>
                  <div className="text-sm text-blue-700 dark:text-blue-300">Redis</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">14999</div>
                  <div className="text-sm text-blue-700 dark:text-blue-300">ClickHouse</div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'operations':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Quick Start Guide
              </h3>
              <div className="space-y-6">
                {quickStart.map((step, index) => (
                  <div key={index} className="flex items-start gap-4">
                    <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">{step.step}</span>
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6">
                <h4 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-4">
                  Backup Operations
                </h4>
                <div className="space-y-3 text-sm text-green-700 dark:text-green-300">
                  <div>
                    <strong>PostgreSQL:</strong>
                    <code className="block mt-1 text-xs">pg_dump -U pixelstack pixelstack_db {'>'} backup.sql</code>
                  </div>
                  <div>
                    <strong>Redis:</strong>
                    <code className="block mt-1 text-xs">redis-cli SAVE && docker cp dump.rdb backup/</code>
                  </div>
                </div>
              </div>

              <div className="bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800 rounded-2xl p-6">
                <h4 className="text-lg font-semibold text-red-800 dark:text-red-200 mb-4">
                  Troubleshooting
                </h4>
                <div className="space-y-3 text-sm text-red-700 dark:text-red-300">
                  <div>
                    <strong>Check logs:</strong>
                    <code className="block mt-1 text-xs">docker compose logs -f [service]</code>
                  </div>
                  <div>
                    <strong>Health check:</strong>
                    <code className="block mt-1 text-xs">docker ps && docker stats</code>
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

export default DatabaseInfrastructure;