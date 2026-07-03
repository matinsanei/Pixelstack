'use client';

import { useEffect, useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { 
  Terminal, Cpu, Network, Database, 
  ShieldCheck, ArrowUpRight, Binary 
} from '@phosphor-icons/react';

export default function AboutEnterprise() {
  const t = useTranslations('about');
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrollY(window.scrollY);
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Parallax calculations — native scroll-driven, GPU-free
  // Hero fades and moves up
  const heroY = Math.min(scrollY * 0.3, 150);
  const heroOpacity = Math.max(1 - scrollY / 400, 0);

  // Manifesto section fades in on scroll
  const manifestoProgress = Math.max(0, Math.min((scrollY - 200) / 400, 1));
  const manifestoY = 80 - manifestoProgress * 80;
  const manifestoOpacity = manifestoProgress;

  // Topology cards move at different speeds (3D Depth Effect)
  const topologyTrigger = Math.max(0, scrollY - 600);
  const topoY1 = Math.max(-40, 60 - topologyTrigger * 0.08);
  const topoY2 = Math.max(-70, 90 - topologyTrigger * 0.12);
  const topoY3 = Math.max(-100, 120 - topologyTrigger * 0.16);

  return (
    <main ref={containerRef} className="relative min-h-[220vh] bg-[#050505] text-gray-200 font-mono selection:bg-purple-600 selection:text-white overflow-hidden">
      
      {/* Persistent background grid pattern (Pure CSS) */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div 
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)',
            backgroundSize: '32px 32px'
          }}
        />
        <div className="absolute top-0 w-full h-[50vh] bg-gradient-to-b from-purple-900/5 to-transparent blur-3xl" />
      </div>

      {/* ================= SECTION 1: HERO (NATIVE PARALLAX) ================= */}
      <section 
        className="sticky top-0 h-screen flex flex-col items-center justify-center px-4 z-10"
        style={{ 
          transform: `translateY(${heroY}px)`, 
          opacity: heroOpacity,
          willChange: 'transform, opacity'
        }}
      >
        <div className="text-center max-w-5xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 backdrop-blur-sm text-xs font-bold tracking-widest uppercase text-purple-400 mb-4 shadow-[0_0_15px_rgba(124,58,237,0.15)]">
            <Binary className="w-3.5 h-3.5" />
            INIT_SYSTEM_MANIFESTO
          </div>
          
          <h1 className="text-5xl sm:text-7xl lg:text-8xl font-black uppercase tracking-tighter leading-[0.9] text-white">
            We Don't Build.
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-gray-600">
              We Execute.
            </span>
          </h1>
          
          <p className="text-gray-500 text-sm sm:text-base max-w-2xl mx-auto font-bold mt-8">
            PixelStack is a decoupled, edge-first infrastructure engineered to obliterate static compile bottlenecks.
          </p>
        </div>
      </section>

      {/* ================= SECTION 2: MANIFESTO ================= */}
      <section 
        className="relative z-20 min-h-screen flex items-center bg-[#0a0a0a] border-t border-white/10 px-4 sm:px-8 lg:px-24 dynamic-trigger"
        style={{
          transform: `translateY(${manifestoY}px)`,
          opacity: manifestoOpacity,
          willChange: 'transform, opacity'
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center max-w-7xl mx-auto py-24 w-full">
          <div className="space-y-8">
            <div className="text-4xl sm:text-5xl font-black uppercase tracking-tight text-white leading-tight">
              Shattering <br/>
              The Compile <span className="text-purple-600">{t('compileIllusion')}</span>.
            </div>
            <div className="space-y-6 text-gray-400 text-sm leading-relaxed border-l-2 border-purple-600 pl-6 font-bold">
              <p>
                The software industry accepted the build phase as an inherent tax. We rejected that premise entirely. By architecting the Artemis Runtime, we shifted the paradigm from static compilation to dynamic AST node injection at execution time.
              </p>
              <p className="text-gray-500 font-normal">
                Brutalist performance means: zero cold starts, complete structural component isolation, and enterprise scalability without legacy framework dependencies.
              </p>
            </div>
          </div>
          
          {/* Terminal simulator */}
          <div className="relative bg-[#050505] border border-white/10 p-6 shadow-[0_0_40px_rgba(124,58,237,0.05)] backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
              <div className="flex gap-2 text-xs text-gray-500">
                <Terminal className="w-4 h-4" /> root@pixelstack/core
              </div>
              <div className="flex gap-1.5">
                <div className="w-2 h-2 bg-gray-800" />
                <div className="w-2 h-2 bg-gray-800" />
                <div className="w-2 h-2 bg-purple-600" />
              </div>
            </div>
            <div className="space-y-2 text-xs font-mono">
              <p className="text-gray-600">{"// Bypassing traditional DOM tree..."}</p>
              <p className="text-purple-400">{">"} CONNECTING TO EDGE_NODES [██████████] 100%</p>
              <p className="text-green-400">{">"} AST_INJECTION_ROUTINE : ACTIVE</p>
              <p className="text-gray-400">{">"} LATENCY: 0.00ms. RENDER STATE: IMMUTABLE.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= SECTION 3: SYSTEM TOPOLOGY (3D PARALLAX EFFECT) ================= */}
      <section className="relative z-30 min-h-screen bg-[#050505] px-4 sm:px-8 lg:px-24 py-32 border-t border-white/5">
        <div className="max-w-7xl mx-auto space-y-24">
          
          <div className="text-center space-y-4">
            <h2 className="text-3xl font-black uppercase tracking-widest text-white">{t('systemTopology')}</h2>
            <p className="text-xs text-gray-500 font-bold">{t('coreLayers')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-10 pt-12">
            
            {/* Card 1: Commerce */}
            <div 
              className="bg-[#0a0a0a] border border-white/10 p-8 hover:border-purple-500 transition-colors group"
              style={{ transform: `translateY(${topoY1}px)`, willChange: 'transform' }}
            >
              <Database className="w-8 h-8 text-purple-600 mb-6" />
              <h3 className="text-lg font-black uppercase mb-3 text-white">Headless Commerce</h3>
              <p className="text-xs text-gray-400 leading-relaxed font-bold">Edge-native transaction engines decoupled from the visual layer. Absolute logic separation.</p>
            </div>

            {/* Card 2: Deployment (mid-layer with different motion speed) */}
            <div 
              className="bg-[#0a0a0a] border border-white/10 p-8 hover:border-purple-500 transition-colors group md:-mt-6"
              style={{ transform: `translateY(${topoY2}px)`, willChange: 'transform' }}
            >
              <Network className="w-8 h-8 text-purple-600 mb-6" />
              <h3 className="text-lg font-black uppercase mb-3 text-white">Global Deployment</h3>
              <p className="text-xs text-gray-400 leading-relaxed font-bold">Orchestrated multi-tenant scaling without manual provisioning. Infinite horizontal power.</p>
            </div>

            {/* Card 3: AI */}
            <div 
              className="bg-[#0a0a0a] border border-white/10 p-8 hover:border-purple-500 transition-colors group"
              style={{ transform: `translateY(${topoY3}px)`, willChange: 'transform' }}
            >
              <Cpu className="w-8 h-8 text-purple-600 mb-6" />
              <h3 className="text-lg font-black uppercase mb-3 text-white">Contextual AI</h3>
              <p className="text-xs text-gray-400 leading-relaxed font-bold">Local LLM routing for predictive caching and automated syntax validation.</p>
            </div>

          </div>
        </div>
      </section>

      {/* ================= SECTION 4: ENTERPRISE CTA ================= */}
      <section className="relative z-40 bg-purple-600 text-white py-16 px-4 border-t-2 border-black">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight">Ready to bypass the build?</h2>
            <p className="text-sm font-bold text-purple-200 mt-2">Initialize your enterprise infrastructure today.</p>
          </div>
          <button className="bg-[#050505] text-white px-8 py-4 text-xs font-black uppercase tracking-widest hover:bg-white hover:text-black transition-colors flex items-center gap-3 border border-black">
            Deploy Now <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </section>

    </main>
  );
}