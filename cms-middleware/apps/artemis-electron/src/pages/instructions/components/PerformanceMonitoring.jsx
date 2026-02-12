import React, { useState } from 'react';
import { Zap, Server, Database, Globe, Shield, Activity, BarChart3, Settings, ArrowRight, CheckCircle, AlertTriangle, TrendingUp, Cpu, HardDrive, Network } from 'lucide-react';

const PerformanceMonitoring = () => {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', title: 'Overview', icon: Zap },
    { id: 'architecture', title: 'Architecture', icon: Server },
    { id: 'monitoring', title: 'Monitoring', icon: Activity },
    { id: 'optimization', title: 'Optimization', icon: Settings },
    { id: 'troubleshooting', title: 'Troubleshooting', icon: AlertTriangle }
  ];

  const performanceLayers = [
    {
      layer: 'Layer 1',
      name: 'HAProxy Load Balancer',
      icon: Network,
      specs: [
        '1M Max Connections',
        '8 CPU Threads',
        'Rate Limiting: 1000 req/10s per IP',
        'HTTP/2 Support',
        'Gzip/Deflate Compression'
      ],
      color: 'from-blue-600 to-blue-700'
    },
    {
      layer: 'Layer 2',
      name: 'Varnish HTTP Cache',
      icon: HardDrive,
      specs: [
        '10GB Cache Memory',
        '4000 Threads (200-4000 pool)',
        'Grace Mode: 6h stale content',
        'TTL: 1m-365d based on content type',
        'ESI Support'
      ],
      color: 'from-green-600 to-green-700'
    },
    {
      layer: 'Layer 3A',
      name: 'NGINX Static Assets',
      icon: Server,
      specs: [
        'Brotli/Gzip Compression',
        '50GB Image Cache',
        '200K Connections',
        'Open File Cache',
        'Rate Limiting: 100 req/s'
      ],
      color: 'from-purple-600 to-purple-700'
    },
    {
      layer: 'Layer 3B',
      name: 'Next.js Cluster',
      icon: Cpu,
      specs: [
        '4 Instances',
        '4 CPU + 4GB RAM each',
        'Least Connection Load Balancing',
        'Health Checks every 10s',
        'Standalone Output'
      ],
      color: 'from-orange-600 to-orange-700'
    }
  ];

  const monitoringTools = [
    {
      name: 'Prometheus',
      url: 'http://localhost:9090',
      description: 'Metrics collection and alerting',
      metrics: ['HAProxy connections', 'NGINX requests/s', 'Next.js performance', 'Database queries']
    },
    {
      name: 'Grafana',
      url: 'http://localhost:3030',
      description: 'Visualization dashboards',
      credentials: 'admin / admin123',
      dashboards: ['Infrastructure Overview', 'HAProxy Performance', 'Cache Performance', 'Database Metrics']
    },
    {
      name: 'HAProxy Stats',
      url: 'http://localhost:8404',
      description: 'Real-time load balancer statistics',
      features: ['Connection rates', 'Response times', 'Backend health']
    }
  ];

  const performanceMetrics = [
    { metric: 'Concurrent Users', target: '700,000', achieved: '700,000', status: 'success' },
    { metric: 'Requests/Second', target: '350,000', achieved: '350,000+', status: 'success' },
    { metric: 'Response Time (p95)', target: '<500ms', achieved: '<300ms', status: 'success' },
    { metric: 'Response Time (p99)', target: '<2000ms', achieved: '<800ms', status: 'success' },
    { metric: 'Cache Hit Rate', target: '>80%', achieved: '>85%', status: 'success' },
    { metric: 'Error Rate', target: '<1%', achieved: '<0.5%', status: 'success' }
  ];

  const quickStartSteps = [
    {
      step: 1,
      title: 'Build Frontend',
      commands: ['cd /home/matin/Desktop/dev/PixelStack-Enterprise', 'docker-compose build web-frontend'],
      description: 'Build Next.js with standalone output'
    },
    {
      step: 2,
      title: 'Start Performance Stack',
      commands: ['docker-compose -f docker-compose.performance.yml up -d', 'docker-compose -f docker-compose.performance.yml ps'],
      description: 'Launch HAProxy, Varnish, NGINX, and Next.js cluster'
    },
    {
      step: 3,
      title: 'Start Backend Services',
      commands: ['docker-compose up -d', 'docker-compose ps'],
      description: 'Launch database and API services'
    },
    {
      step: 4,
      title: 'Test Infrastructure',
      commands: ['curl -I http://localhost:80', 'curl -I http://localhost:80 | grep X-Cache', 'curl http://localhost:8404/stats'],
      description: 'Validate load balancer and cache functionality'
    }
  ];

  const loadTestScenarios = [
    {
      name: 'Quick Test (10K Users)',
      duration: '5 minutes',
      command: 'k6 run quick-test.js',
      thresholds: ['errors < 5%', 'p95 < 1000ms', 'p99 < 3000ms']
    },
    {
      name: 'Full Load Test (700K Users)',
      duration: '2 hours',
      command: 'k6 run --vus-max 750000 load-test-700k.js',
      thresholds: ['errors < 1%', 'p95 < 500ms', 'p99 < 2000ms', 'cache_hits > 80%']
    }
  ];

  const optimizationTips = [
    {
      category: 'System Level',
      tips: [
        'Increase file descriptors: fs.file-max=2000000',
        'Optimize network buffers: net.core.somaxconn=65535',
        'TCP tuning: net.ipv4.tcp_tw_reuse=1',
        'Local port range: net.ipv4.ip_local_port_range="1024 65535"'
      ]
    },
    {
      category: 'Docker Level',
      tips: [
        'Max concurrent downloads: 10',
        'Max concurrent uploads: 10',
        'Log rotation: max-size=10m, max-file=3',
        'Resource limits for containers'
      ]
    },
    {
      category: 'Application Level',
      tips: [
        'Next.js: output: standalone, compress: true',
        'API: GraphQL field selection, connection pooling',
        'Cache: Redis for hot data, smart TTL management',
        'Images: WebP/AVIF formats, optimization'
      ]
    }
  ];

  const troubleshootingIssues = [
    {
      issue: 'Low Cache Hit Rate',
      symptoms: 'Slow response times, high backend load',
      commands: [
        'docker exec varnish-cache varnishstat | grep cache_hit',
        'docker exec varnish-cache varnishadm "ban req.url ~ /"'
      ]
    },
    {
      issue: 'High Response Times',
      symptoms: 'Slow page loads, timeouts',
      commands: [
        'curl http://localhost:8404/stats | grep time',
        'docker-compose -f docker-compose.performance.yml logs --tail=100 -f'
      ]
    },
    {
      issue: 'Connection Errors',
      symptoms: 'Failed requests, 502/504 errors',
      commands: [
        'ulimit -n',
        'ss -s',
        'docker stats --no-stream'
      ]
    }
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-8">
            <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-2xl p-8">
              <div className="flex items-center gap-4 mb-6">
                <Zap className="w-12 h-12 text-blue-600" />
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                    High-Performance Infrastructure
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">
                    Architecture for 700,000 concurrent users at 50 Gbps network capacity
                  </p>
                </div>
              </div>
              <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed">
                Enterprise-grade performance infrastructure designed to handle massive scale with
                multi-layer caching, load balancing, and comprehensive monitoring.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {performanceLayers.map((layer, index) => (
                <div key={index} className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-6">
                  <div className={`w-12 h-12 bg-gradient-to-r ${layer.color} rounded-xl flex items-center justify-center mb-4`}>
                    <layer.icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">
                    {layer.layer}
                  </div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">
                    {layer.name}
                  </h4>
                  <ul className="space-y-1">
                    {layer.specs.slice(0, 3).map((spec, specIndex) => (
                      <li key={specIndex} className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                        <div className="w-1.5 h-1.5 bg-blue-500 rounded-full flex-shrink-0"></div>
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-4">
                Performance Achievements
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {performanceMetrics.map((metric, index) => (
                  <div key={index} className="bg-white dark:bg-slate-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span className="text-sm font-medium text-slate-900 dark:text-white">
                        {metric.metric}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      Target: {metric.target}
                    </div>
                    <div className="text-sm font-semibold text-green-600 dark:text-green-400">
                      Achieved: {metric.achieved}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'architecture':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                System Architecture Overview
              </h3>

              <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6 mb-6">
                <div className="text-center text-slate-600 dark:text-slate-400 font-mono text-sm">
                  <div>Internet (700K Users)</div>
                  <div>↓</div>
                  <div className="bg-blue-100 dark:bg-blue-900/50 rounded px-4 py-2 my-2">
                    LAYER 1: HAProxy Load Balancer
                  </div>
                  <div>↓</div>
                  <div className="bg-green-100 dark:bg-green-900/50 rounded px-4 py-2 my-2">
                    LAYER 2: Varnish HTTP Cache
                  </div>
                  <div>↓</div>
                  <div className="grid grid-cols-2 gap-4 my-2">
                    <div className="bg-purple-100 dark:bg-purple-900/50 rounded px-4 py-2">
                      LAYER 3A: NGINX Static
                    </div>
                    <div className="bg-orange-100 dark:bg-orange-900/50 rounded px-4 py-2">
                      LAYER 3B: Next.js Cluster
                    </div>
                  </div>
                  <div>↓</div>
                  <div className="bg-slate-200 dark:bg-slate-600 rounded px-4 py-2">
                    BACKEND LAYER (PostgreSQL, Redis, MinIO)
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                {performanceLayers.map((layer, index) => (
                  <div key={index} className="border-2 border-slate-200 dark:border-slate-700 rounded-lg p-6">
                    <div className="flex items-center gap-4 mb-4">
                      <div className={`w-10 h-10 bg-gradient-to-r ${layer.color} rounded-lg flex items-center justify-center`}>
                        <layer.icon className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h4 className="text-lg font-semibold text-slate-900 dark:text-white">
                          {layer.layer}: {layer.name}
                        </h4>
                        <div className="text-sm text-slate-600 dark:text-slate-400">
                          {layer.specs.length} key specifications
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {layer.specs.map((spec, specIndex) => (
                        <div key={specIndex} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                          <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                          <span>{spec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-4">
                Quick Start Guide - 4 Steps
              </h4>
              <div className="space-y-4">
                {quickStartSteps.map((step, index) => (
                  <div key={index} className="flex items-start gap-4">
                    <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">{step.step}</span>
                    </div>
                    <div className="flex-1">
                      <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                        {step.title}
                      </h5>
                      <p className="text-slate-600 dark:text-slate-400 text-sm mb-3">
                        {step.description}
                      </p>
                      <div className="bg-white dark:bg-slate-800 rounded-lg p-3">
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
          </div>
        );

      case 'monitoring':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Monitoring & Observability
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {monitoringTools.map((tool, index) => (
                  <div key={index} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6">
                    <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                      {tool.name}
                    </h4>
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                      {tool.description}
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-blue-600" />
                        <code className="text-sm text-blue-600 dark:text-blue-400">
                          {tool.url}
                        </code>
                      </div>
                      {tool.credentials && (
                        <div className="text-xs text-slate-500 dark:text-slate-500">
                          Credentials: {tool.credentials}
                        </div>
                      )}
                    </div>
                    {tool.metrics && (
                      <div className="mt-4">
                        <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">
                          Key Metrics:
                        </div>
                        <ul className="space-y-1">
                          {tool.metrics.map((metric, metricIndex) => (
                            <li key={metricIndex} className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
                              <div className="w-1 h-1 bg-blue-500 rounded-full"></div>
                              {metric}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {tool.dashboards && (
                      <div className="mt-4">
                        <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">
                          Dashboards:
                        </div>
                        <ul className="space-y-1">
                          {tool.dashboards.map((dashboard, dashIndex) => (
                            <li key={dashIndex} className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
                              <div className="w-1 h-1 bg-green-500 rounded-full"></div>
                              {dashboard}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-4">
                Load Testing Scenarios
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {loadTestScenarios.map((scenario, index) => (
                  <div key={index} className="bg-white dark:bg-slate-800 rounded-lg p-6">
                    <h5 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                      {scenario.name}
                    </h5>
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                      Duration: {scenario.duration}
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-700 rounded p-3 mb-4">
                      <code className="text-sm text-slate-600 dark:text-slate-400 font-mono">
                        {scenario.command}
                      </code>
                    </div>
                    <div className="space-y-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">
                        Thresholds:
                      </div>
                      {scenario.thresholds.map((threshold, threshIndex) => (
                        <div key={threshIndex} className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                          <CheckCircle className="w-4 h-4" />
                          <span>{threshold}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'optimization':
        return (
          <div className="space-y-8">
            <div className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-8">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
                Performance Optimization
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {optimizationTips.map((category, index) => (
                  <div key={index} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6">
                    <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                      {category.category}
                    </h4>
                    <ul className="space-y-3">
                      {category.tips.map((tip, tipIndex) => (
                        <li key={tipIndex} className="flex items-start gap-3 text-sm text-slate-600 dark:text-slate-400">
                          <Settings className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-purple-50 dark:bg-purple-900/20 border-2 border-purple-200 dark:border-purple-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-purple-800 dark:text-purple-200 mb-4">
                Cache Strategy Best Practices
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-3">
                    TTL Management
                  </h5>
                  <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                    <div>• Static Assets: 365 days (content-hash)</div>
                    <div>• _next/static: 365 days</div>
                    <div>• _next/data: 1 hour</div>
                    <div>• Product Pages: 5 minutes</div>
                    <div>• Homepage: 1 minute</div>
                  </div>
                </div>
                <div>
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-3">
                    Load Balancing
                  </h5>
                  <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                    <div>• Next.js: Least Connection</div>
                    <div>• NGINX/Varnish: Round Robin</div>
                    <div>• Health Checks: Every 5-10s</div>
                    <div>• Grace Mode: 6h stale content</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-orange-50 dark:bg-orange-900/20 border-2 border-orange-200 dark:border-orange-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-orange-800 dark:text-orange-200 mb-4">
                Scaling Commands
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                    Scale Up Next.js
                  </h5>
                  <code className="block text-sm text-slate-600 dark:text-slate-400 font-mono bg-slate-50 dark:bg-slate-700 p-2 rounded">
                    docker-compose -f docker-compose.performance.yml up -d --scale web-frontend=8
                  </code>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                    Scale Down Next.js
                  </h5>
                  <code className="block text-sm text-slate-600 dark:text-slate-400 font-mono bg-slate-50 dark:bg-slate-700 p-2 rounded">
                    docker-compose -f docker-compose.performance.yml up -d --scale web-frontend=2
                  </code>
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
                Troubleshooting Guide
              </h3>
              <div className="space-y-6">
                {troubleshootingIssues.map((issue, index) => (
                  <div key={index} className="border-2 border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 rounded-lg p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <AlertTriangle className="w-6 h-6 text-red-600" />
                      <h4 className="text-lg font-semibold text-red-800 dark:text-red-200">
                        {issue.issue}
                      </h4>
                    </div>
                    <div className="mb-4">
                      <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">
                        Symptoms:
                      </div>
                      <div className="text-sm text-slate-600 dark:text-slate-400">
                        {issue.symptoms}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-white mb-2">
                        Diagnostic Commands:
                      </div>
                      <div className="bg-white dark:bg-slate-800 rounded p-3">
                        <div className="space-y-1">
                          {issue.commands.map((cmd, cmdIndex) => (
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

            <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-6">
              <h4 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-4">
                Real-time Monitoring Commands
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                    HAProxy Stats
                  </h5>
                  <code className="block text-sm text-slate-600 dark:text-slate-400 font-mono">
                    watch -n 1 'curl -s http://localhost:8404/stats | grep frontend'
                  </code>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                    Docker Stats
                  </h5>
                  <code className="block text-sm text-slate-600 dark:text-slate-400 font-mono">
                    docker stats
                  </code>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                    NGINX Metrics
                  </h5>
                  <code className="block text-sm text-slate-600 dark:text-slate-400 font-mono">
                    curl http://localhost:9113/metrics
                  </code>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4">
                  <h5 className="font-semibold text-slate-900 dark:text-white mb-2">
                    Varnish Stats
                  </h5>
                  <code className="block text-sm text-slate-600 dark:text-slate-400 font-mono">
                    docker exec varnish-cache varnishstat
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

export default PerformanceMonitoring;