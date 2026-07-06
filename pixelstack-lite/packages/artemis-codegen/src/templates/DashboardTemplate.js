import React from 'react';

/**
 * SaaS Dashboard Template
 * Production-ready admin dashboard with charts, tables, and modern UI
 * Target: Data-heavy applications
 */
export const DashboardTemplate = {
  id: 'saas-dashboard-001',
  name: 'SaaS Dashboard',
  category: 'Dashboard',
  description: 'Modern dashboard template with charts, data tables, and analytics. Perfect for SaaS products and admin panels.',
  thumbnail: '/templates/dashboard.jpg',
  tags: ['dashboard', 'saas', 'analytics', 'admin'],
  
  structure: {
    id: 'root',
    type: 'container',
    props: {
      className: 'min-h-screen bg-gray-50',
    },
    children: [
      // Sidebar
      {
        id: 'sidebar',
        type: 'aside',
        props: {
          className: 'fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-gray-200 z-40',
        },
        children: [
          {
            id: 'sidebar-content',
            type: 'container',
            props: {
              className: 'flex flex-col h-full',
            },
            children: [
              // Logo
              {
                id: 'sidebar-logo',
                type: 'container',
                props: {
                  className: 'p-6 border-b border-gray-200',
                },
                children: [
                  {
                    id: 'logo',
                    type: 'text',
                    props: {
                      content: '📊 Dashboard',
                      className: 'text-2xl font-bold text-gray-900',
                    },
                  },
                ],
              },
              // Navigation
              {
                id: 'sidebar-nav',
                type: 'nav',
                props: {
                  className: 'flex-1 p-4 space-y-2',
                },
                children: [
                  {
                    id: 'nav-overview',
                    type: 'link',
                    props: {
                      href: '#overview',
                      content: '📈 Overview',
                      className: 'flex items-center gap-3 px-4 py-3 bg-blue-50 text-blue-600 rounded-lg font-medium',
                    },
                  },
                  {
                    id: 'nav-analytics',
                    type: 'link',
                    props: {
                      href: '#analytics',
                      content: '📊 Analytics',
                      className: 'flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 rounded-lg font-medium transition-colors',
                    },
                  },
                  {
                    id: 'nav-users',
                    type: 'link',
                    props: {
                      href: '#users',
                      content: '👥 Users',
                      className: 'flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 rounded-lg font-medium transition-colors',
                    },
                  },
                  {
                    id: 'nav-settings',
                    type: 'link',
                    props: {
                      href: '#settings',
                      content: '⚙️ Settings',
                      className: 'flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 rounded-lg font-medium transition-colors',
                    },
                  },
                ],
              },
              // User Profile
              {
                id: 'sidebar-profile',
                type: 'container',
                props: {
                  className: 'p-4 border-t border-gray-200',
                },
                children: [
                  {
                    id: 'profile',
                    type: 'container',
                    props: {
                      className: 'flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 cursor-pointer',
                    },
                    children: [
                      {
                        id: 'profile-avatar',
                        type: 'div',
                        props: {
                          className: 'w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold',
                          children: 'JD',
                        },
                      },
                      {
                        id: 'profile-info',
                        type: 'div',
                        children: [
                          {
                            id: 'profile-name',
                            type: 'div',
                            props: {
                              content: 'John Doe',
                              className: 'font-medium text-gray-900',
                            },
                          },
                          {
                            id: 'profile-email',
                            type: 'div',
                            props: {
                              content: 'john@example.com',
                              className: 'text-sm text-gray-500',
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
      
      // Main Content
      {
        id: 'main',
        type: 'main',
        props: {
          className: 'ml-64 min-h-screen',
        },
        children: [
          // Top Bar
          {
            id: 'topbar',
            type: 'header',
            props: {
              className: 'bg-white border-b border-gray-200 sticky top-0 z-30',
            },
            children: [
              {
                id: 'topbar-container',
                type: 'container',
                props: {
                  className: 'px-8 py-4 flex items-center justify-between',
                },
                children: [
                  {
                    id: 'topbar-title',
                    type: 'h1',
                    props: {
                      content: 'Overview',
                      className: 'text-2xl font-bold text-gray-900',
                    },
                  },
                  {
                    id: 'topbar-actions',
                    type: 'container',
                    props: {
                      className: 'flex items-center gap-4',
                    },
                    children: [
                      {
                        id: 'search',
                        type: 'input',
                        props: {
                          placeholder: 'Search...',
                          className: 'px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500',
                        },
                      },
                      {
                        id: 'notifications',
                        type: 'button',
                        props: {
                          content: '🔔',
                          className: 'w-10 h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors',
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
          
          // Dashboard Content
          {
            id: 'content',
            type: 'container',
            props: {
              className: 'p-8',
            },
            children: [
              // Stats Grid
              {
                id: 'stats-grid',
                type: 'container',
                props: {
                  className: 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8',
                },
                children: [
                  // Stat Card 1
                  {
                    id: 'stat-1',
                    type: 'div',
                    props: {
                      className: 'bg-white p-6 rounded-xl border border-gray-200',
                    },
                    children: [
                      {
                        id: 'stat-1-label',
                        type: 'div',
                        props: {
                          content: 'Total Revenue',
                          className: 'text-sm text-gray-600 mb-2',
                        },
                      },
                      {
                        id: 'stat-1-value',
                        type: 'div',
                        props: {
                          content: '$45,231',
                          className: 'text-3xl font-bold text-gray-900 mb-2',
                        },
                      },
                      {
                        id: 'stat-1-change',
                        type: 'div',
                        props: {
                          content: '+20.1% from last month',
                          className: 'text-sm text-green-600',
                        },
                      },
                    ],
                  },
                  // Stat Card 2
                  {
                    id: 'stat-2',
                    type: 'div',
                    props: {
                      className: 'bg-white p-6 rounded-xl border border-gray-200',
                    },
                    children: [
                      {
                        id: 'stat-2-label',
                        type: 'div',
                        props: {
                          content: 'Active Users',
                          className: 'text-sm text-gray-600 mb-2',
                        },
                      },
                      {
                        id: 'stat-2-value',
                        type: 'div',
                        props: {
                          content: '2,350',
                          className: 'text-3xl font-bold text-gray-900 mb-2',
                        },
                      },
                      {
                        id: 'stat-2-change',
                        type: 'div',
                        props: {
                          content: '+180.1% from last month',
                          className: 'text-sm text-green-600',
                        },
                      },
                    ],
                  },
                  // Stat Card 3
                  {
                    id: 'stat-3',
                    type: 'div',
                    props: {
                      className: 'bg-white p-6 rounded-xl border border-gray-200',
                    },
                    children: [
                      {
                        id: 'stat-3-label',
                        type: 'div',
                        props: {
                          content: 'Conversion Rate',
                          className: 'text-sm text-gray-600 mb-2',
                        },
                      },
                      {
                        id: 'stat-3-value',
                        type: 'div',
                        props: {
                          content: '12.5%',
                          className: 'text-3xl font-bold text-gray-900 mb-2',
                        },
                      },
                      {
                        id: 'stat-3-change',
                        type: 'div',
                        props: {
                          content: '+4.5% from last month',
                          className: 'text-sm text-green-600',
                        },
                      },
                    ],
                  },
                  // Stat Card 4
                  {
                    id: 'stat-4',
                    type: 'div',
                    props: {
                      className: 'bg-white p-6 rounded-xl border border-gray-200',
                    },
                    children: [
                      {
                        id: 'stat-4-label',
                        type: 'div',
                        props: {
                          content: 'Avg. Session',
                          className: 'text-sm text-gray-600 mb-2',
                        },
                      },
                      {
                        id: 'stat-4-value',
                        type: 'div',
                        props: {
                          content: '3m 24s',
                          className: 'text-3xl font-bold text-gray-900 mb-2',
                        },
                      },
                      {
                        id: 'stat-4-change',
                        type: 'div',
                        props: {
                          content: '-12% from last month',
                          className: 'text-sm text-red-600',
                        },
                      },
                    ],
                  },
                ],
              },
              
              // Charts Row
              {
                id: 'charts-row',
                type: 'container',
                props: {
                  className: 'grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8',
                },
                children: [
                  // Revenue Chart
                  {
                    id: 'revenue-chart',
                    type: 'div',
                    props: {
                      className: 'bg-white p-6 rounded-xl border border-gray-200',
                    },
                    children: [
                      {
                        id: 'revenue-chart-header',
                        type: 'div',
                        props: {
                          className: 'flex items-center justify-between mb-6',
                        },
                        children: [
                          {
                            id: 'revenue-chart-title',
                            type: 'h3',
                            props: {
                              content: 'Revenue Overview',
                              className: 'text-lg font-semibold text-gray-900',
                            },
                          },
                          {
                            id: 'revenue-chart-period',
                            type: 'div',
                            props: {
                              content: 'Last 6 months',
                              className: 'text-sm text-gray-500',
                            },
                          },
                        ],
                      },
                      {
                        id: 'revenue-chart-placeholder',
                        type: 'div',
                        props: {
                          className: 'h-64 bg-gradient-to-br from-blue-50 to-purple-50 rounded-lg flex items-center justify-center',
                          children: '📈 Chart Placeholder',
                        },
                      },
                    ],
                  },
                  // User Growth Chart
                  {
                    id: 'growth-chart',
                    type: 'div',
                    props: {
                      className: 'bg-white p-6 rounded-xl border border-gray-200',
                    },
                    children: [
                      {
                        id: 'growth-chart-header',
                        type: 'div',
                        props: {
                          className: 'flex items-center justify-between mb-6',
                        },
                        children: [
                          {
                            id: 'growth-chart-title',
                            type: 'h3',
                            props: {
                              content: 'User Growth',
                              className: 'text-lg font-semibold text-gray-900',
                            },
                          },
                          {
                            id: 'growth-chart-period',
                            type: 'div',
                            props: {
                              content: 'Last 30 days',
                              className: 'text-sm text-gray-500',
                            },
                          },
                        ],
                      },
                      {
                        id: 'growth-chart-placeholder',
                        type: 'div',
                        props: {
                          className: 'h-64 bg-gradient-to-br from-green-50 to-teal-50 rounded-lg flex items-center justify-center',
                          children: '📊 Chart Placeholder',
                        },
                      },
                    ],
                  },
                ],
              },
              
              // Recent Activity Table
              {
                id: 'activity-table',
                type: 'div',
                props: {
                  className: 'bg-white rounded-xl border border-gray-200 overflow-hidden',
                },
                children: [
                  {
                    id: 'activity-header',
                    type: 'div',
                    props: {
                      className: 'p-6 border-b border-gray-200',
                    },
                    children: [
                      {
                        id: 'activity-title',
                        type: 'h3',
                        props: {
                          content: 'Recent Activity',
                          className: 'text-lg font-semibold text-gray-900',
                        },
                      },
                    ],
                  },
                  {
                    id: 'activity-list',
                    type: 'div',
                    props: {
                      className: 'divide-y divide-gray-200',
                    },
                    children: [
                      // Activity Item 1
                      {
                        id: 'activity-1',
                        type: 'div',
                        props: {
                          className: 'p-6 hover:bg-gray-50 transition-colors',
                        },
                        children: [
                          {
                            id: 'activity-1-content',
                            type: 'div',
                            props: {
                              className: 'flex items-center justify-between',
                            },
                            children: [
                              {
                                id: 'activity-1-info',
                                type: 'div',
                                children: [
                                  {
                                    id: 'activity-1-title',
                                    type: 'div',
                                    props: {
                                      content: 'New user registration',
                                      className: 'font-medium text-gray-900',
                                    },
                                  },
                                  {
                                    id: 'activity-1-time',
                                    type: 'div',
                                    props: {
                                      content: '2 minutes ago',
                                      className: 'text-sm text-gray-500 mt-1',
                                    },
                                  },
                                ],
                              },
                              {
                                id: 'activity-1-badge',
                                type: 'div',
                                props: {
                                  content: 'New',
                                  className: 'px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium',
                                },
                              },
                            ],
                          },
                        ],
                      },
                      // Activity Item 2
                      {
                        id: 'activity-2',
                        type: 'div',
                        props: {
                          className: 'p-6 hover:bg-gray-50 transition-colors',
                        },
                        children: [
                          {
                            id: 'activity-2-content',
                            type: 'div',
                            props: {
                              className: 'flex items-center justify-between',
                            },
                            children: [
                              {
                                id: 'activity-2-info',
                                type: 'div',
                                children: [
                                  {
                                    id: 'activity-2-title',
                                    type: 'div',
                                    props: {
                                      content: 'Payment received',
                                      className: 'font-medium text-gray-900',
                                    },
                                  },
                                  {
                                    id: 'activity-2-time',
                                    type: 'div',
                                    props: {
                                      content: '15 minutes ago',
                                      className: 'text-sm text-gray-500 mt-1',
                                    },
                                  },
                                ],
                              },
                              {
                                id: 'activity-2-badge',
                                type: 'div',
                                props: {
                                  content: '$299',
                                  className: 'px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium',
                                },
                              },
                            ],
                          },
                        ],
                      },
                      // Activity Item 3
                      {
                        id: 'activity-3',
                        type: 'div',
                        props: {
                          className: 'p-6 hover:bg-gray-50 transition-colors',
                        },
                        children: [
                          {
                            id: 'activity-3-content',
                            type: 'div',
                            props: {
                              className: 'flex items-center justify-between',
                            },
                            children: [
                              {
                                id: 'activity-3-info',
                                type: 'div',
                                children: [
                                  {
                                    id: 'activity-3-title',
                                    type: 'div',
                                    props: {
                                      content: 'Server maintenance completed',
                                      className: 'font-medium text-gray-900',
                                    },
                                  },
                                  {
                                    id: 'activity-3-time',
                                    type: 'div',
                                    props: {
                                      content: '1 hour ago',
                                      className: 'text-sm text-gray-500 mt-1',
                                    },
                                  },
                                ],
                              },
                              {
                                id: 'activity-3-badge',
                                type: 'div',
                                props: {
                                  content: 'System',
                                  className: 'px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium',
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
        ],
      },
    ],
  },
  
  metadata: {
    framework: 'react',
    styling: 'tailwind',
    responsive: true,
    animations: ['fade-in', 'hover-effect'],
    sections: ['sidebar', 'topbar', 'stats', 'charts', 'table'],
    features: ['navigation', 'search', 'notifications', 'data-visualization'],
  },
};
