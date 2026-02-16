import React from 'react';
import { Server, Database, Shield, Zap, Globe, Layers, ArrowRight, CheckCircle } from 'lucide-react';

const ArchitectureOverview = () => {
  const architectureLayers = [
    {
      name: 'Edge & Delivery',
      icon: Globe,
      services: ['Traefik Router', 'HAProxy L7', 'Varnish Cache', 'NGINX Static'],
      description: 'Handles 700k concurrent users with 50Gbps throughput',
      color: 'from-blue-600 to-cyan-600'
    },
    {
      name: 'Application Layer',
      icon: Layers,
      services: ['Next.js Storefront', 'Admin Dashboard', 'Custom API', 'Strapi CMS'],
      description: 'Business logic and user interfaces',
      color: 'from-green-600 to-emerald-600'
    },
    {
      name: 'Core Services',
      icon: Server,
      services: ['Strapi CMS', 'Saleor Commerce', 'Saleor Worker', 'Custom Orchestrator'],
      description: 'Domain logic and API gateways',
      color: 'from-purple-600 to-indigo-600'
    },
    {
      name: 'Data Persistence',
      icon: Database,
      services: ['PostgreSQL Cluster', 'Redis Sentinel', 'ClickHouse Analytics', 'MinIO S3'],
      description: 'HA database cluster with replication and caching',
      color: 'from-orange-600 to-red-600'
    }
  ];

  const keyCapabilities = [
    {
      icon: Database,
      title: 'Fault-Tolerant Database',
      description: 'Write/Read splitting with auto-failover and connection pooling',
      tech: 'PostgreSQL Cluster + PgBouncer'
    },
    {
      icon: Globe,
      title: 'Edge Routing',
      description: 'Dynamic service discovery, load balancing, and SSL termination',
      tech: 'Traefik v2.11'
    },
    {
      icon: Zap,
      title: 'Advanced Caching',
      description: 'Distributed in-memory data store with high availability',
      tech: 'Redis Sentinel Cluster (7.0)'
    },
    {
      icon: Layers,
      title: 'Server-Driven UI',
      description: 'Dynamic block-based rendering engine controlled by CMS',
      tech: 'Next.js + Custom Engine'
    },
    {
      icon: Server,
      title: 'Real-time Analytics',
      description: 'High-speed columnar database for user behavior tracking',
      tech: 'ClickHouse Shards'
    },
    {
      icon: Shield,
      title: 'Asset Storage',
      description: 'S3-compatible decentralized storage for media assets',
      tech: 'MinIO Cluster'
    }
  ];

  const networkTopology = [
    { component: 'Traefik Edge Router', role: 'Load Balancer & SSL', connections: ['All Services'] },
    { component: 'HAProxy L7', role: 'Layer 7 Proxy', connections: ['Varnish', 'NGINX'] },
    { component: 'Varnish Cache', role: 'HTTP Cache', connections: ['Next.js', 'Admin FE', 'Custom API'] },
    { component: 'Custom API', role: 'Orchestrator', connections: ['Strapi', 'Saleor', 'PostgreSQL', 'Redis'] },
    { component: 'PostgreSQL Cluster', role: 'Primary Database', connections: ['Read Replicas', 'PgBouncer'] },
    { component: 'Redis Sentinel', role: 'Cache Cluster', connections: ['Master', 'Slaves', 'Sentinel Nodes'] }
  ];

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-slate-50 to-blue-50 dark:from-slate-950/20 dark:to-blue-950/20 rounded-2xl p-6 border border-slate-200 dark:border-slate-700">
        <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">
          High-Level Architecture
        </h3>
        <p className="text-slate-600 dark:text-slate-400">
          PixelStack Enterprise operates within a secure internal network with Traefik as the exclusive Edge Router and Load Balancer, serving 700k+ concurrent users.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {architectureLayers.map((layer, index) => {
          const Icon = layer.icon;
          return (
            <div key={index} className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <div className={`w-12 h-12 bg-gradient-to-r ${layer.color} rounded-xl flex items-center justify-center mb-4`}>
                <Icon className="w-6 h-6 text-white" />
              </div>
              <h4 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
                {layer.name}
              </h4>
              <p className="text-slate-600 dark:text-slate-400 mb-4">
                {layer.description}
              </p>
              <div className="space-y-2">
                {layer.services.map((service, serviceIndex) => (
                  <div key={serviceIndex} className="flex items-center gap-2 text-sm">
                    <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                    <span className="text-slate-700 dark:text-slate-300">{service}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
        <h4 className="text-xl font-semibold text-slate-900 dark:text-white mb-6">
          Key Capabilities & Technologies
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {keyCapabilities.map((capability, index) => {
            const Icon = capability.icon;
            return (
              <div key={index} className="p-4 bg-slate-50 dark:bg-slate-700 rounded-xl border border-slate-200 dark:border-slate-600">
                <div className="flex items-start gap-3">
                  <Icon className="w-6 h-6 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-1" />
                  <div>
                    <h5 className="font-semibold text-slate-900 dark:text-white mb-1">
                      {capability.title}
                    </h5>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                      {capability.description}
                    </p>
                    <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-1 rounded">
                      {capability.tech}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
        <h4 className="text-xl font-semibold text-slate-900 dark:text-white mb-6">
          Network Topology & Data Flow
        </h4>
        <div className="space-y-4">
          {networkTopology.map((component, index) => (
            <div key={index} className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
              <div className="flex-1">
                <h5 className="font-semibold text-slate-900 dark:text-white">
                  {component.component}
                </h5>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {component.role}
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-slate-400 flex-shrink-0" />
              <div className="flex-1">
                <div className="flex flex-wrap gap-1">
                  {component.connections.map((connection, connIndex) => (
                    <span key={connIndex} className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-1 rounded">
                      {connection}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-2xl p-8 text-white">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div>
            <div className="text-3xl font-bold mb-2">45+</div>
            <div className="text-emerald-200">Microservices</div>
          </div>
          <div>
            <div className="text-3xl font-bold mb-2">700k</div>
            <div className="text-emerald-200">Concurrent Users</div>
          </div>
          <div>
            <div className="text-3xl font-bold mb-2">50Gbps</div>
            <div className="text-emerald-200">Network Throughput</div>
          </div>
        </div>
        <div className="mt-6 text-center">
          <p className="text-emerald-100">
            Built for enterprise-scale performance with zero single points of failure
          </p>
        </div>
      </div>
    </div>
  );
};

export default ArchitectureOverview;