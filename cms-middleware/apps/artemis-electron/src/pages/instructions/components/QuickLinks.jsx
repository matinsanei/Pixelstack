// artemis-electron/src/pages/instructions/components/QuickLinks.jsx
import React from 'react';
import {
  ShoppingBag, Settings, BarChart3, Globe,
  Server, Database, Monitor, Shield,
  Eye, HardDrive, Activity, Mail,
  ExternalLink, Box, Layers
} from 'lucide-react';

const categories = [
  {
    title: 'Core Applications',
    items: [
      { label: 'Storefront', url: 'https://pixelstack.cloud', icon: Globe, desc: 'Public frontend (Next.js)' },
      { label: 'Admin Panel', url: 'https://admin.pixelstack.cloud', icon: Settings, desc: 'Custom dashboard (React/Vite)' },
      { label: 'Commerce Dashboard', url: 'https://dashboard.pixelstack.cloud', icon: ShoppingBag, desc: 'Order & product management' },
      { label: 'CMS Admin', url: 'https://cms.pixelstack.cloud/admin', icon: Monitor, desc: 'Content Management System' },
      { label: 'API Gateway', url: 'https://api.pixelstack.cloud', icon: Server, desc: 'Main REST/GraphQL endpoint' },
      { label: 'Plugin Engine', url: 'https://artemis-api.pixelstack.cloud', icon: Layers, desc: 'Runtime & component delivery' },
      { label: 'GraphQL Playground', url: 'https://api-saleor.pixelstack.cloud/graphql/', icon: Activity, desc: 'Interactive API explorer' },
      { label: 'Media Storage', url: 'https://media.pixelstack.cloud', icon: HardDrive, desc: 'S3-compatible object store' },
    ]
  },
  {
    title: 'DevOps & Observability',
    items: [
      { label: 'Auth Portal', url: 'https://auth.pixelstack.cloud', icon: Shield, desc: 'Single Sign-On gateway' },
      { label: 'Dashboards', url: 'https://monitor.pixelstack.cloud', icon: BarChart3, desc: 'Infrastructure & DB metrics' },
      { label: 'Metrics Explorer', url: 'https://prometheus.pixelstack.cloud', icon: Activity, desc: 'Real-time metric queries' },
      { label: 'Trace Viewer', url: 'https://tracing.pixelstack.cloud', icon: Eye, desc: 'Distributed request waterfall' },
      { label: 'Alert Center', url: 'https://alerts.pixelstack.cloud', icon: Shield, desc: 'Alert routing & rules' },
      { label: 'Cache Manager', url: 'https://redis.pixelstack.cloud', icon: Database, desc: 'In-memory data browser' },
      { label: 'Database Console', url: 'https://db.pixelstack.cloud', icon: Database, desc: 'Cluster management GUI' },
      { label: 'Edge Router', url: 'https://traefik.pixelstack.cloud', icon: Server, desc: 'Routing & load balancing' },
      { label: 'Ops Center', url: 'https://ops.pixelstack.cloud', icon: Settings, desc: 'Service orchestration' },
      { label: 'Email Testing', url: 'https://mail.pixelstack.cloud', icon: Mail, desc: 'Development mail inbox' },
    ]
  },
  {
    title: 'Infrastructure & Internal Tools',
    items: [
      { label: 'Package Registry', url: 'http://localhost:4873', icon: Box, desc: 'Internal NPM cache' },
      { label: 'Analytics Node 1', url: 'http://localhost:8123', icon: Database, desc: 'Columnar analytics (HTTP)' },
      { label: 'Analytics Node 2', url: 'http://localhost:8124', icon: Database, desc: 'Columnar analytics (HTTP)' },
      { label: 'Load Balancer Stats', url: 'https://haproxy.pixelstack.cloud/stats', icon: Server, desc: 'Traffic & health metrics' },
    ]
  }
];

function QuickLinks() {
  return (
    <div className="space-y-10">
      {categories.map((cat) => (
        <div key={cat.title}>
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-5 flex items-center gap-2">
            <span className="w-1 h-4 bg-gradient-to-b from-purple-500 to-blue-500 rounded-full" />
            {cat.title}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {cat.items.map((item) => (
              <a
                key={item.label}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex items-start gap-4 p-5 rounded-2xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] hover:border-purple-500/20 transition-all duration-300"
              >
                {/* subtle gradient glow on hover */}
                <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none bg-gradient-to-br from-purple-500/5 to-blue-500/5" />

                <div className="relative z-10 p-2.5 rounded-xl bg-purple-500/10 text-purple-400 group-hover:bg-purple-500/20 group-hover:text-purple-300 transition-all">
                  <item.icon className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0 relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-white truncate">{item.label}</h4>
                    <ExternalLink className="w-3.5 h-3.5 text-gray-600 group-hover:text-gray-400 transition-colors flex-shrink-0" />
                  </div>
                  <p className="text-xs text-gray-400 mt-1 line-clamp-2">{item.desc}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default QuickLinks;