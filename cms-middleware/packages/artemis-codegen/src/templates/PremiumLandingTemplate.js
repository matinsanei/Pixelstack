import React from 'react';
import { Sparkles, Zap, Target, Shield, Star, ArrowRight, Globe, Users, TrendingUp } from 'lucide-react';

/**
 * Premium Landing Page Template
 * Modern, clean design with smooth animations
 * Target: Awwwards-level quality
 */
export const PremiumLandingTemplate = {
  id: 'premium-landing-001',
  name: 'Premium Landing Page',
  category: 'Landing',
  description: 'Modern landing page with hero section, features, testimonials, and CTA. Perfect for SaaS products.',
  thumbnail: '/templates/premium-landing.jpg',
  tags: ['landing', 'saas', 'modern', 'animations'],
  
  // Component tree structure
  structure: {
    id: 'root',
    type: 'container',
    props: {
      className: 'min-h-screen bg-gradient-to-br from-slate-50 to-blue-50',
    },
    children: [
      // Navigation
      {
        id: 'nav',
        type: 'nav',
        props: {
          className: 'fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-lg border-b border-gray-200',
        },
        children: [
          {
            id: 'nav-container',
            type: 'container',
            props: {
              className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8',
            },
            children: [
              {
                id: 'nav-content',
                type: 'container',
                props: {
                  className: 'flex justify-between items-center h-16',
                },
                children: [
                  // Logo
                  {
                    id: 'logo',
                    type: 'container',
                    props: {
                      className: 'flex items-center gap-2',
                    },
                    children: [
                      {
                        id: 'logo-icon',
                        type: 'div',
                        props: {
                          className: 'w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center',
                          children: '✨',
                        },
                      },
                      {
                        id: 'logo-text',
                        type: 'text',
                        props: {
                          content: 'Artemis',
                          className: 'text-xl font-bold text-gray-900',
                        },
                      },
                    ],
                  },
                  // Nav Links
                  {
                    id: 'nav-links',
                    type: 'container',
                    props: {
                      className: 'hidden md:flex items-center gap-8',
                    },
                    children: [
                      {
                        id: 'nav-features',
                        type: 'link',
                        props: {
                          href: '#features',
                          content: 'Features',
                          className: 'text-gray-600 hover:text-gray-900 transition-colors font-medium',
                        },
                      },
                      {
                        id: 'nav-pricing',
                        type: 'link',
                        props: {
                          href: '#pricing',
                          content: 'Pricing',
                          className: 'text-gray-600 hover:text-gray-900 transition-colors font-medium',
                        },
                      },
                      {
                        id: 'nav-about',
                        type: 'link',
                        props: {
                          href: '#about',
                          content: 'About',
                          className: 'text-gray-600 hover:text-gray-900 transition-colors font-medium',
                        },
                      },
                      {
                        id: 'nav-cta',
                        type: 'button',
                        props: {
                          content: 'Get Started',
                          className: 'px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium',
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      
      // Hero Section
      {
        id: 'hero',
        type: 'section',
        props: {
          className: 'pt-32 pb-20 px-4',
        },
        children: [
          {
            id: 'hero-container',
            type: 'container',
            props: {
              className: 'max-w-7xl mx-auto',
            },
            children: [
              {
                id: 'hero-content',
                type: 'container',
                props: {
                  className: 'text-center max-w-4xl mx-auto',
                },
                children: [
                  // Badge
                  {
                    id: 'hero-badge',
                    type: 'div',
                    props: {
                      className: 'inline-flex items-center gap-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-full text-sm font-medium mb-6',
                      children: '✨ New: AI-Powered Features',
                    },
                  },
                  // Heading
                  {
                    id: 'hero-heading',
                    type: 'h1',
                    props: {
                      content: 'Build Stunning Websites in Minutes',
                      className: 'text-5xl md:text-7xl font-bold text-gray-900 mb-6 leading-tight',
                    },
                  },
                  // Subheading
                  {
                    id: 'hero-subheading',
                    type: 'p',
                    props: {
                      content: 'Transform your ideas into production-ready code with our visual development platform. No coding required.',
                      className: 'text-xl text-gray-600 mb-8 leading-relaxed',
                    },
                  },
                  // CTA Buttons
                  {
                    id: 'hero-ctas',
                    type: 'container',
                    props: {
                      className: 'flex flex-col sm:flex-row items-center justify-center gap-4',
                    },
                    children: [
                      {
                        id: 'hero-cta-primary',
                        type: 'button',
                        props: {
                          content: 'Start Free Trial →',
                          className: 'px-8 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all hover:scale-105 font-semibold text-lg shadow-xl shadow-blue-500/30',
                        },
                      },
                      {
                        id: 'hero-cta-secondary',
                        type: 'button',
                        props: {
                          content: 'Watch Demo',
                          className: 'px-8 py-4 bg-white text-gray-900 rounded-xl hover:bg-gray-50 transition-colors font-semibold text-lg border-2 border-gray-200',
                        },
                      },
                    ],
                  },
                  // Stats
                  {
                    id: 'hero-stats',
                    type: 'container',
                    props: {
                      className: 'mt-16 grid grid-cols-3 gap-8',
                    },
                    children: [
                      {
                        id: 'stat-1',
                        type: 'div',
                        props: {
                          className: 'text-center',
                        },
                        children: [
                          {
                            id: 'stat-1-value',
                            type: 'div',
                            props: {
                              content: '50K+',
                              className: 'text-3xl font-bold text-gray-900',
                            },
                          },
                          {
                            id: 'stat-1-label',
                            type: 'div',
                            props: {
                              content: 'Active Users',
                              className: 'text-sm text-gray-600 mt-1',
                            },
                          },
                        ],
                      },
                      {
                        id: 'stat-2',
                        type: 'div',
                        props: {
                          className: 'text-center',
                        },
                        children: [
                          {
                            id: 'stat-2-value',
                            type: 'div',
                            props: {
                              content: '1M+',
                              className: 'text-3xl font-bold text-gray-900',
                            },
                          },
                          {
                            id: 'stat-2-label',
                            type: 'div',
                            props: {
                              content: 'Sites Created',
                              className: 'text-sm text-gray-600 mt-1',
                            },
                          },
                        ],
                      },
                      {
                        id: 'stat-3',
                        type: 'div',
                        props: {
                          className: 'text-center',
                        },
                        children: [
                          {
                            id: 'stat-3-value',
                            type: 'div',
                            props: {
                              content: '99.9%',
                              className: 'text-3xl font-bold text-gray-900',
                            },
                          },
                          {
                            id: 'stat-3-label',
                            type: 'div',
                            props: {
                              content: 'Uptime',
                              className: 'text-sm text-gray-600 mt-1',
                            },
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      
      // Features Section
      {
        id: 'features',
        type: 'section',
        props: {
          className: 'py-20 px-4 bg-white',
        },
        children: [
          {
            id: 'features-container',
            type: 'container',
            props: {
              className: 'max-w-7xl mx-auto',
            },
            children: [
              // Section Header
              {
                id: 'features-header',
                type: 'container',
                props: {
                  className: 'text-center max-w-3xl mx-auto mb-16',
                },
                children: [
                  {
                    id: 'features-badge',
                    type: 'div',
                    props: {
                      content: '⚡ FEATURES',
                      className: 'text-blue-600 font-semibold mb-4',
                    },
                  },
                  {
                    id: 'features-title',
                    type: 'h2',
                    props: {
                      content: 'Everything You Need to Build Faster',
                      className: 'text-4xl md:text-5xl font-bold text-gray-900 mb-4',
                    },
                  },
                  {
                    id: 'features-description',
                    type: 'p',
                    props: {
                      content: 'Powerful features that help you create production-ready websites in record time.',
                      className: 'text-xl text-gray-600',
                    },
                  },
                ],
              },
              // Features Grid
              {
                id: 'features-grid',
                type: 'container',
                props: {
                  className: 'grid md:grid-cols-2 lg:grid-cols-3 gap-8',
                },
                children: [
                  // Feature 1
                  {
                    id: 'feature-1',
                    type: 'div',
                    props: {
                      className: 'p-8 bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl hover:shadow-xl transition-shadow',
                    },
                    children: [
                      {
                        id: 'feature-1-icon',
                        type: 'div',
                        props: {
                          className: 'w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mb-4',
                          children: '⚡',
                        },
                      },
                      {
                        id: 'feature-1-title',
                        type: 'h3',
                        props: {
                          content: 'Lightning Fast',
                          className: 'text-2xl font-bold text-gray-900 mb-2',
                        },
                      },
                      {
                        id: 'feature-1-desc',
                        type: 'p',
                        props: {
                          content: 'Build and deploy sites 10x faster with our visual editor.',
                          className: 'text-gray-600',
                        },
                      },
                    ],
                  },
                  // Feature 2
                  {
                    id: 'feature-2',
                    type: 'div',
                    props: {
                      className: 'p-8 bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl hover:shadow-xl transition-shadow',
                    },
                    children: [
                      {
                        id: 'feature-2-icon',
                        type: 'div',
                        props: {
                          className: 'w-12 h-12 bg-purple-600 rounded-xl flex items-center justify-center mb-4',
                          children: '🎨',
                        },
                      },
                      {
                        id: 'feature-2-title',
                        type: 'h3',
                        props: {
                          content: 'Pixel Perfect',
                          className: 'text-2xl font-bold text-gray-900 mb-2',
                        },
                      },
                      {
                        id: 'feature-2-desc',
                        type: 'p',
                        props: {
                          content: 'Design with precision. Every pixel matters.',
                          className: 'text-gray-600',
                        },
                      },
                    ],
                  },
                  // Feature 3
                  {
                    id: 'feature-3',
                    type: 'div',
                    props: {
                      className: 'p-8 bg-gradient-to-br from-green-50 to-teal-50 rounded-2xl hover:shadow-xl transition-shadow',
                    },
                    children: [
                      {
                        id: 'feature-3-icon',
                        type: 'div',
                        props: {
                          className: 'w-12 h-12 bg-green-600 rounded-xl flex items-center justify-center mb-4',
                          children: '🚀',
                        },
                      },
                      {
                        id: 'feature-3-title',
                        type: 'h3',
                        props: {
                          content: 'Production Ready',
                          className: 'text-2xl font-bold text-gray-900 mb-2',
                        },
                      },
                      {
                        id: 'feature-3-desc',
                        type: 'p',
                        props: {
                          content: 'Clean, maintainable code ready for production.',
                          className: 'text-gray-600',
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      
      // CTA Section
      {
        id: 'cta',
        type: 'section',
        props: {
          className: 'py-20 px-4 bg-gradient-to-br from-blue-600 to-purple-600',
        },
        children: [
          {
            id: 'cta-container',
            type: 'container',
            props: {
              className: 'max-w-4xl mx-auto text-center',
            },
            children: [
              {
                id: 'cta-title',
                type: 'h2',
                props: {
                  content: 'Ready to Build Something Amazing?',
                  className: 'text-4xl md:text-5xl font-bold text-white mb-6',
                },
              },
              {
                id: 'cta-description',
                type: 'p',
                props: {
                  content: 'Join thousands of developers and designers who are already building the future.',
                  className: 'text-xl text-blue-100 mb-8',
                },
              },
              {
                id: 'cta-button',
                type: 'button',
                props: {
                  content: 'Start Free Trial →',
                  className: 'px-8 py-4 bg-white text-blue-600 rounded-xl hover:bg-gray-100 transition-all hover:scale-105 font-semibold text-lg shadow-2xl',
                },
              },
            ],
          },
        ],
      },
    ],
  },
  
  // Metadata for generation
  metadata: {
    framework: 'react',
    styling: 'tailwind',
    responsive: true,
    animations: ['fade-in', 'slide-up', 'scale-hover'],
    sections: ['nav', 'hero', 'features', 'cta'],
  },
};
