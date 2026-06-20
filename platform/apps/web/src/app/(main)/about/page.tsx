import React from 'react';
import Link from 'next/link';
import Icon from '@/shared/ui/AppIcon';
import Button from '@/shared/ui/Button';

// Statistics that reflect the real-world architecture of PixelStack
const stats = [
  { value: '200K+', label: 'Concurrent Users', icon: 'Users' as const },
  { value: '47', label: 'Microservices', icon: 'Box' as const },
  { value: '<100ms', label: 'Avg. Response Time', icon: 'Zap' as const },
  { value: '99.99%', label: 'Uptime SLA', icon: 'Shield' as const },
];

// Architectural pillars of the PixelStack Enterprise DXP
const architecturePillars = [
  {
    icon: 'Server' as const,
    title: 'Server-Driven UI (Artemis)',
    description: 'The presentation layer is delegated to the CMS. Marketing teams can recompose pages and layouts dynamically without developer intervention using the Artemis runtime.',
  },
  {
    icon: 'GitMerge' as const,
    title: 'Multi-Service Orchestration',
    description: 'A custom Node.js orchestrator acts as the central brain. It routes data seamlessly between Strapi (CMS), Saleor (Commerce), and the Next.js frontend, decoupling the presentation layer.',
  },
  {
    icon: 'Database' as const,
    title: 'Zero Single Point of Failure',
    description: 'Data redundancy is enforced via PostgreSQL streaming replication (1 Master + 2 Slaves), Redis Sentinel clusters, and a 4-node MinIO distributed storage. The system is self-healing.',
  },
  {
    icon: 'Layers' as const,
    title: 'High-Performance Delivery Stack',
    description: 'Traefik (Edge Router) → HAProxy (L7) → Varnish (10GB RAM Cache) → NGINX (Brotli/Static). This caching chain ensures sub-100ms response times even under massive loads.',
  },
  {
    icon: 'Shield' as const,
    title: 'Enterprise-Grade Security',
    description: 'Zero-trust architecture with Authelia SSO (Tier 1: Password+TOTP, Tier 2: Password) and Automatic Let\'s Encrypt TLS. All 35+ public services are routed through a secured internal network.',
  },
  {
    icon: 'TrendingUp' as const,
    title: 'Scalability on a Budget',
    description: 'Designed to run efficiently on minimal hardware. With just 64GB RAM and a single physical host, the orchestrated cluster can flawlessly scale to handle 200,000 concurrent users.',
  },
];

// Underlying tech stack
const techStack = [
  { name: 'Next.js 16', category: 'Frontend (SSR + Artemis)' },
  { name: 'Node.js Cluster', category: 'Orchestrator (4 Workers)' },
  { name: 'React 19 / Vite', category: 'Admin & Dashboard' },
  { name: 'PostgreSQL & PgBouncer', category: 'Data Persistence' },
  { name: 'Redis & Sentinel', category: 'Caching & HA' },
  { name: 'ClickHouse & Jaeger', category: 'Analytics & Tracing' },
  { name: 'Saleor Core API', category: 'Commerce Engine' },
  { name: 'Strapi v5', category: 'Enterprise Headless CMS' },
];

// 🚀 Optimized: Force static generation (SSG) to completely eliminate server response time
export const dynamic = 'force-static';

export default function AboutPage() {
  return (
    // 🚀 Optimized: Removed 'transition-colors' to prevent unnecessary repaints on static colors
    <div className="min-h-screen bg-[#101015] text-white">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-20 pb-32 md:pt-32 md:pb-40">
        {/* Abstract dark & purple background blur effects */}
        <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[100px] animate-pulse" style={{ animationDuration: '5s' }} />
          <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-purple-800/20 rounded-full blur-[120px] animate-pulse" style={{ animationDuration: '7s', animationDelay: '1s' }} />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="text-center max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Brand Identifier */}
            <div className="inline-flex items-center gap-3 px-4 py-2 bg-[#1c1c22] border border-white/5 rounded-2xl mb-8 shadow-lg">
              <div className="w-2.5 h-2.5 bg-purple-500 rounded-full animate-pulse" />
              <span className="text-sm font-medium text-gray-400 tracking-wide uppercase">Platform as a Service</span>
            </div>
            
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight mb-6">
              <span className="text-white">
                PixelStack
              </span>
              <span className="block text-purple-500 mt-2">
                Enterprise
              </span>
            </h1>
            
            <p className="text-lg sm:text-xl text-gray-400 max-w-3xl mx-auto mb-10 leading-relaxed">
              A modern <span className="text-white font-semibold">Digital Experience Platform (DXP)</span> uniting the 
              flexibility of Headless CMS with the power of clustered infrastructure. 
              Designed to run <span className="text-purple-400 font-medium">200,000+ concurrent users</span> on just 64GB of RAM.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4">
              {/* 🚀 FIX: Instead of passing as={Link} (function) to client Button, we wrap it in Link and use as="a" */}
              <Link href="/products">
                <Button
                  as="a"
                  className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl px-8 py-3 shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 transition-transform duration-200 transition-colors duration-200 hover:scale-[1.02] will-change-transform"
                >
                  Browse Demo Store
                </Button>
              </Link>
              
              <Link href="#tech">
                <Button
                  as="a"
                  className="bg-[#1c1c22] hover:bg-[#2a2a30] text-white border border-white/5 rounded-xl px-8 py-3 transition-transform duration-200 transition-colors duration-200 hover:scale-[1.02] will-change-transform"
                >
                  View Architecture
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 relative bg-[#101015] border-y border-white/5">
        <div className="absolute inset-0 bg-gradient-to-r from-purple-900/5 via-transparent to-purple-900/5" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 md:gap-12">
            {stats.map((stat, index) => (
              <div
                key={index}
                className="text-center animate-in fade-in zoom-in duration-500"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="inline-flex items-center justify-center w-12 h-12 bg-[#1c1c22] border border-white/5 rounded-2xl mb-4 shadow-inner">
                  <Icon name={stat.icon} className="w-6 h-6 text-purple-400" />
                </div>
                <div className="text-4xl font-black text-white mb-1 tracking-tight">{stat.value}</div>
                <div className="text-sm text-gray-500">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Section */}
      <section id="features" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <h2 className="text-4xl sm:text-5xl font-black text-white mb-4">
              Built for the Enterprise
            </h2>
            <p className="text-lg text-gray-400 max-w-2xl mx-auto">
              Not just a shopping cart. A fully orchestrated ecosystem with <span className="text-purple-400">Server-Driven UI</span>, 
              <span className="text-purple-400"> Zero SPoF</span>, and a 
              <span className="text-purple-400"> 47-Service Architecture</span>.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {architecturePillars.map((feature, index) => (
              <div
                key={index}
                className="group relative bg-[#1c1c22] rounded-2xl p-6 md:p-8 border border-white/5 hover:border-purple-500/50 hover:shadow-2xl hover:shadow-purple-900/20 transition-colors duration-300 transition-shadow duration-300 animate-in fade-in slide-in-from-bottom-4"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-purple-600/5 to-transparent rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                
                <div className="relative flex flex-col h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-purple-900/30 border border-purple-500/20 rounded-2xl mb-5 group-hover:scale-110 transition-transform duration-300 will-change-transform">
                    <Icon name={feature.icon} className="w-6 h-6 text-purple-400" />
                  </div>
                  
                  <h3 className="text-lg font-bold text-white mb-3 leading-tight">
                    {feature.title}
                  </h3>
                  
                  <p className="text-sm text-gray-400 leading-relaxed flex-grow">
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tech Stack Section */}
      <section id="tech" className="py-24 bg-[#1c1c22] border-y border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <h2 className="text-4xl sm:text-5xl font-black text-white mb-4">
              The Technology Stack
            </h2>
            <p className="text-lg text-gray-400 max-w-2xl mx-auto">
              Every component was hand-picked for stability, performance, and distributed resilience.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {techStack.map((tech, index) => (
              <div
                key={index}
                className="bg-[#101015] rounded-xl p-5 border border-white/5 hover:border-purple-500/30 transition-colors duration-300 animate-in fade-in slide-in-from-bottom-4"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex items-center justify-between h-full">
                  <div>
                    <h3 className="text-md font-semibold text-white mb-1">
                      {tech.name}
                    </h3>
                    <p className="text-xs text-gray-500 tracking-wider uppercase">
                      {tech.category}
                    </p>
                  </div>
                  <div className="w-8 h-8 bg-purple-900/30 rounded-xl flex items-center justify-center shrink-0">
                    <Icon name="CheckCircle" className="w-4 h-4 text-purple-400" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="bg-[#1c1c22] border border-white/5 rounded-3xl p-10 md:p-14 relative overflow-hidden shadow-2xl shadow-purple-900/20 animate-in fade-in zoom-in duration-700">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-900/10 to-transparent pointer-events-none" />
            
            <div className="relative">
              <h2 className="text-3xl sm:text-4xl font-black text-white mb-4 tracking-tight">
                Ready to Scale Your Business?
              </h2>
              <p className="text-lg text-gray-400 mb-8 max-w-2xl mx-auto leading-relaxed">
                PixelStack is production-ready and proven. With our runtime, you can handle <span className="text-purple-400 font-medium">hundreds of thousands of users</span> without breaking a sweat.
              </p>
              
              <div className="flex flex-wrap items-center justify-center gap-4">
                <Link href="/products">
                  <Button
                    as="a"
                    className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl px-8 py-4 shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 transition-transform duration-200 transition-colors duration-200 hover:scale-[1.02] will-change-transform"
                  >
                    Explore the Store
                  </Button>
                </Link>
                
                <Link href="/contact">
                  <Button
                    as="a"
                    className="border border-white/5 bg-[#101015] hover:bg-[#2a2a30] text-white rounded-xl px-8 py-4 transition-transform duration-200 transition-colors duration-200 hover:scale-[1.02] will-change-transform"
                  >
                    Contact Us
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}