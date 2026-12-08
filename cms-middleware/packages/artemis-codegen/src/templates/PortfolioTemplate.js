import React from 'react';

/**
 * Creative Portfolio Template
 * Perfect for agencies, designers, and creative professionals
 * Features: Grid layouts, case studies, smooth transitions
 */
export const PortfolioTemplate = {
  id: 'creative-portfolio-001',
  name: 'Creative Portfolio',
  category: 'Portfolio',
  description: 'Modern portfolio template with project grid, case studies, and contact section. Ideal for designers and agencies.',
  thumbnail: '/templates/portfolio.jpg',
  tags: ['portfolio', 'creative', 'agency', 'grid'],
  
  structure: {
    id: 'root',
    type: 'container',
    props: {
      className: 'min-h-screen bg-black text-white',
    },
    children: [
      // Header
      {
        id: 'header',
        type: 'header',
        props: {
          className: 'fixed top-0 left-0 right-0 z-50 bg-black/90 backdrop-blur-xl border-b border-gray-800',
        },
        children: [
          {
            id: 'header-container',
            type: 'container',
            props: {
              className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between',
            },
            children: [
              // Logo
              {
                id: 'logo',
                type: 'text',
                props: {
                  content: 'Creative Studio',
                  className: 'text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent',
                },
              },
              // Menu
              {
                id: 'menu',
                type: 'container',
                props: {
                  className: 'flex items-center gap-8',
                },
                children: [
                  {
                    id: 'menu-work',
                    type: 'link',
                    props: {
                      href: '#work',
                      content: 'Work',
                      className: 'text-gray-400 hover:text-white transition-colors',
                    },
                  },
                  {
                    id: 'menu-about',
                    type: 'link',
                    props: {
                      href: '#about',
                      content: 'About',
                      className: 'text-gray-400 hover:text-white transition-colors',
                    },
                  },
                  {
                    id: 'menu-contact',
                    type: 'button',
                    props: {
                      content: 'Contact',
                      className: 'px-6 py-2 bg-white text-black rounded-full hover:bg-gray-200 transition-colors font-medium',
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
      
      // Hero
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
                id: 'hero-title',
                type: 'h1',
                props: {
                  content: 'Crafting Digital Experiences',
                  className: 'text-6xl md:text-8xl font-bold mb-6 leading-tight',
                },
              },
              {
                id: 'hero-subtitle',
                type: 'p',
                props: {
                  content: 'Award-winning design studio specializing in branding, web design, and digital experiences.',
                  className: 'text-2xl text-gray-400 max-w-3xl',
                },
              },
            ],
          },
        ],
      },
      
      // Projects Grid
      {
        id: 'projects',
        type: 'section',
        props: {
          className: 'py-20 px-4',
        },
        children: [
          {
            id: 'projects-container',
            type: 'container',
            props: {
              className: 'max-w-7xl mx-auto',
            },
            children: [
              {
                id: 'projects-grid',
                type: 'container',
                props: {
                  className: 'grid md:grid-cols-2 gap-8',
                },
                children: [
                  // Project 1
                  {
                    id: 'project-1',
                    type: 'div',
                    props: {
                      className: 'group relative aspect-[4/3] bg-gray-900 rounded-2xl overflow-hidden cursor-pointer',
                    },
                    children: [
                      {
                        id: 'project-1-overlay',
                        type: 'div',
                        props: {
                          className: 'absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-8 flex flex-col justify-end',
                        },
                        children: [
                          {
                            id: 'project-1-title',
                            type: 'h3',
                            props: {
                              content: 'Brand Identity',
                              className: 'text-3xl font-bold mb-2',
                            },
                          },
                          {
                            id: 'project-1-desc',
                            type: 'p',
                            props: {
                              content: 'Complete brand redesign for tech startup',
                              className: 'text-gray-300',
                            },
                          },
                        ],
                      },
                    ],
                  },
                  // Project 2
                  {
                    id: 'project-2',
                    type: 'div',
                    props: {
                      className: 'group relative aspect-[4/3] bg-gray-900 rounded-2xl overflow-hidden cursor-pointer',
                    },
                    children: [
                      {
                        id: 'project-2-overlay',
                        type: 'div',
                        props: {
                          className: 'absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-8 flex flex-col justify-end',
                        },
                        children: [
                          {
                            id: 'project-2-title',
                            type: 'h3',
                            props: {
                              content: 'E-commerce Platform',
                              className: 'text-3xl font-bold mb-2',
                            },
                          },
                          {
                            id: 'project-2-desc',
                            type: 'p',
                            props: {
                              content: 'Modern shopping experience with 3D product views',
                              className: 'text-gray-300',
                            },
                          },
                        ],
                      },
                    ],
                  },
                  // Project 3
                  {
                    id: 'project-3',
                    type: 'div',
                    props: {
                      className: 'group relative aspect-[4/3] bg-gray-900 rounded-2xl overflow-hidden cursor-pointer',
                    },
                    children: [
                      {
                        id: 'project-3-overlay',
                        type: 'div',
                        props: {
                          className: 'absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-8 flex flex-col justify-end',
                        },
                        children: [
                          {
                            id: 'project-3-title',
                            type: 'h3',
                            props: {
                              content: 'Mobile App Design',
                              className: 'text-3xl font-bold mb-2',
                            },
                          },
                          {
                            id: 'project-3-desc',
                            type: 'p',
                            props: {
                              content: 'Fitness tracking app with AI recommendations',
                              className: 'text-gray-300',
                            },
                          },
                        ],
                      },
                    ],
                  },
                  // Project 4
                  {
                    id: 'project-4',
                    type: 'div',
                    props: {
                      className: 'group relative aspect-[4/3] bg-gray-900 rounded-2xl overflow-hidden cursor-pointer',
                    },
                    children: [
                      {
                        id: 'project-4-overlay',
                        type: 'div',
                        props: {
                          className: 'absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-8 flex flex-col justify-end',
                        },
                        children: [
                          {
                            id: 'project-4-title',
                            type: 'h3',
                            props: {
                              content: 'Web3 Dashboard',
                              className: 'text-3xl font-bold mb-2',
                            },
                          },
                          {
                            id: 'project-4-desc',
                            type: 'p',
                            props: {
                              content: 'Crypto portfolio management interface',
                              className: 'text-gray-300',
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
      
      // About Section
      {
        id: 'about',
        type: 'section',
        props: {
          className: 'py-20 px-4 bg-gradient-to-br from-purple-900/20 to-pink-900/20',
        },
        children: [
          {
            id: 'about-container',
            type: 'container',
            props: {
              className: 'max-w-4xl mx-auto text-center',
            },
            children: [
              {
                id: 'about-title',
                type: 'h2',
                props: {
                  content: 'About Studio',
                  className: 'text-5xl font-bold mb-6',
                },
              },
              {
                id: 'about-text',
                type: 'p',
                props: {
                  content: 'We are a team of passionate designers and developers creating exceptional digital experiences. Our work has been featured in Awwwards, CSS Design Awards, and more.',
                  className: 'text-xl text-gray-400 mb-8',
                },
              },
              {
                id: 'about-stats',
                type: 'container',
                props: {
                  className: 'grid grid-cols-3 gap-8 mt-12',
                },
                children: [
                  {
                    id: 'stat-1',
                    type: 'div',
                    children: [
                      {
                        id: 'stat-1-value',
                        type: 'div',
                        props: {
                          content: '150+',
                          className: 'text-4xl font-bold',
                        },
                      },
                      {
                        id: 'stat-1-label',
                        type: 'div',
                        props: {
                          content: 'Projects',
                          className: 'text-gray-400 mt-2',
                        },
                      },
                    ],
                  },
                  {
                    id: 'stat-2',
                    type: 'div',
                    children: [
                      {
                        id: 'stat-2-value',
                        type: 'div',
                        props: {
                          content: '25',
                          className: 'text-4xl font-bold',
                        },
                      },
                      {
                        id: 'stat-2-label',
                        type: 'div',
                        props: {
                          content: 'Awards',
                          className: 'text-gray-400 mt-2',
                        },
                      },
                    ],
                  },
                  {
                    id: 'stat-3',
                    type: 'div',
                    children: [
                      {
                        id: 'stat-3-value',
                        type: 'div',
                        props: {
                          content: '100%',
                          className: 'text-4xl font-bold',
                        },
                      },
                      {
                        id: 'stat-3-label',
                        type: 'div',
                        props: {
                          content: 'Satisfaction',
                          className: 'text-gray-400 mt-2',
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
      
      // Contact CTA
      {
        id: 'contact',
        type: 'section',
        props: {
          className: 'py-32 px-4',
        },
        children: [
          {
            id: 'contact-container',
            type: 'container',
            props: {
              className: 'max-w-4xl mx-auto text-center',
            },
            children: [
              {
                id: 'contact-title',
                type: 'h2',
                props: {
                  content: "Let's Create Something Amazing Together",
                  className: 'text-5xl md:text-6xl font-bold mb-8',
                },
              },
              {
                id: 'contact-button',
                type: 'button',
                props: {
                  content: 'Start a Project →',
                  className: 'px-10 py-5 bg-white text-black rounded-full hover:bg-gray-200 transition-all hover:scale-105 font-bold text-xl',
                },
              },
            ],
          },
        ],
      },
    ],
  },
  
  metadata: {
    framework: 'react',
    styling: 'tailwind',
    responsive: true,
    animations: ['fade-in', 'slide-up', 'hover-overlay'],
    sections: ['header', 'hero', 'projects', 'about', 'contact'],
  },
};
