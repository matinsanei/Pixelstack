import React, { useState } from 'react';
import { Server, Code, Database, Globe, Zap, Shield, ArrowRight, CheckCircle, AlertCircle, Info, ExternalLink, Webhook, Key, Lock, RefreshCw, Users, BarChart3, ShoppingCart, Bell } from 'lucide-react';

const APIReference = () => {
  const [activeEndpoint, setActiveEndpoint] = useState('overview');

  const apiCategories = [
    {
      id: 'overview',
      title: 'API Overview',
      icon: Server,
      description: 'Backend API introduction and architecture',
      color: 'blue'
    },
    {
      id: 'custom-api',
      title: 'Custom API',
      icon: Code,
      description: 'RESTful API for custom business logic',
      color: 'green'
    },
    {
      id: 'artemis-api',
      title: 'Artemis API',
      icon: Globe,
      description: 'Visual development platform API',
      color: 'purple'
    },
    {
      id: 'saleor-api',
      title: 'Saleor GraphQL',
      icon: Database,
      description: 'E-commerce GraphQL API',
      color: 'orange'
    },
    {
      id: 'authentication',
      title: 'Authentication',
      icon: Shield,
      description: 'Auth and authorization systems',
      color: 'red'
    },
    {
      id: 'webhooks',
      title: 'Webhooks',
      icon: Webhook,
      description: 'Event-driven integrations',
      color: 'indigo'
    }
  ];

  const customAPIEndpoints = [
    {
      method: 'GET',
      path: '/api/health',
      description: 'Check service health status',
      parameters: [],
      response: {
        status: 200,
        body: {
          status: 'healthy',
          timestamp: '2024-01-01T00:00:00Z',
          version: '1.0.0',
          uptime: 3600,
          services: {
            database: 'connected',
            redis: 'connected',
            external_apis: 'operational'
          }
        }
      },
      category: 'system',
      auth: false
    },
    {
      method: 'GET',
      path: '/api/metrics',
      description: 'Get application metrics and performance data',
      parameters: [
        { name: 'period', type: 'string', required: false, description: 'Time period (1h, 24h, 7d, 30d)', default: '24h' }
      ],
      response: {
        status: 200,
        body: {
          response_time: 45,
          throughput: 1250,
          error_rate: 0.02,
          memory_usage: 78.5,
          cpu_usage: 23.1,
          period: '24h'
        }
      },
      category: 'system',
      auth: true
    },
    {
      method: 'GET',
      path: '/api/users',
      description: 'Retrieve paginated list of users',
      parameters: [
        { name: 'page', type: 'integer', required: false, description: 'Page number', default: 1 },
        { name: 'limit', type: 'integer', required: false, description: 'Items per page', default: 10, max: 100 },
        { name: 'search', type: 'string', required: false, description: 'Search query for name or email' },
        { name: 'status', type: 'string', required: false, description: 'Filter by status (active, inactive, suspended)', enum: ['active', 'inactive', 'suspended'] },
        { name: 'sort', type: 'string', required: false, description: 'Sort field (created_at, name, email)', default: 'created_at' },
        { name: 'order', type: 'string', required: false, description: 'Sort order (asc, desc)', default: 'desc', enum: ['asc', 'desc'] }
      ],
      response: {
        status: 200,
        body: {
          data: [
            {
              id: 1,
              name: 'John Doe',
              email: 'john@example.com',
              status: 'active',
              role: 'user',
              created_at: '2024-01-01T00:00:00Z',
              updated_at: '2024-01-01T00:00:00Z',
              last_login: '2024-01-01T00:00:00Z'
            }
          ],
          pagination: {
            page: 1,
            limit: 10,
            total: 100,
            total_pages: 10,
            has_next: true,
            has_prev: false
          },
          filters: {
            status: 'active',
            search: null
          }
        }
      },
      category: 'users',
      auth: true
    },
    {
      method: 'POST',
      path: '/api/users',
      description: 'Create a new user account',
      parameters: [],
      requestBody: {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'SecurePass123!',
        role: 'user',
        metadata: {
          department: 'engineering',
          employee_id: 'EMP001'
        }
      },
      response: {
        status: 201,
        body: {
          id: 1,
          name: 'John Doe',
          email: 'john@example.com',
          role: 'user',
          status: 'active',
          created_at: '2024-01-01T00:00:00Z',
          verification_token: 'abc123...'
        }
      },
      category: 'users',
      auth: true
    },
    {
      method: 'GET',
      path: '/api/users/:id',
      description: 'Get detailed information about a specific user',
      parameters: [
        { name: 'id', type: 'integer', required: true, description: 'User ID', in: 'path' },
        { name: 'include', type: 'string', required: false, description: 'Include related data (profile, permissions, activity)', in: 'query' }
      ],
      response: {
        status: 200,
        body: {
          id: 1,
          name: 'John Doe',
          email: 'john@example.com',
          status: 'active',
          role: 'user',
          profile: {
            avatar: 'https://example.com/avatar.jpg',
            bio: 'Software developer',
            location: 'New York, NY'
          },
          permissions: ['read', 'write', 'delete'],
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z'
        }
      },
      category: 'users',
      auth: true
    },
    {
      method: 'PUT',
      path: '/api/users/:id',
      description: 'Update user information',
      parameters: [
        { name: 'id', type: 'integer', required: true, description: 'User ID', in: 'path' }
      ],
      requestBody: {
        name: 'John Smith',
        email: 'johnsmith@example.com',
        status: 'active',
        profile: {
          bio: 'Senior Software Developer',
          location: 'San Francisco, CA'
        }
      },
      response: {
        status: 200,
        body: {
          id: 1,
          name: 'John Smith',
          email: 'johnsmith@example.com',
          status: 'active',
          updated_at: '2024-01-01T00:00:00Z'
        }
      },
      category: 'users',
      auth: true
    },
    {
      method: 'DELETE',
      path: '/api/users/:id',
      description: 'Delete a user account',
      parameters: [
        { name: 'id', type: 'integer', required: true, description: 'User ID', in: 'path' }
      ],
      response: {
        status: 204,
        body: null
      },
      category: 'users',
      auth: true
    },
    {
      method: 'POST',
      path: '/api/users/:id/reset-password',
      description: 'Send password reset email to user',
      parameters: [
        { name: 'id', type: 'integer', required: true, description: 'User ID', in: 'path' }
      ],
      response: {
        status: 200,
        body: {
          message: 'Password reset email sent successfully',
          reset_token_expires: '2024-01-01T01:00:00Z'
        }
      },
      category: 'users',
      auth: true
    },
    {
      method: 'GET',
      path: '/api/products',
      description: 'Get paginated list of products with advanced filtering',
      parameters: [
        { name: 'page', type: 'integer', required: false, description: 'Page number', default: 1 },
        { name: 'limit', type: 'integer', required: false, description: 'Items per page', default: 20 },
        { name: 'category', type: 'string', required: false, description: 'Filter by category slug' },
        { name: 'brand', type: 'string', required: false, description: 'Filter by brand' },
        { name: 'min_price', type: 'number', required: false, description: 'Minimum price filter' },
        { name: 'max_price', type: 'number', required: false, description: 'Maximum price filter' },
        { name: 'in_stock', type: 'boolean', required: false, description: 'Filter only in-stock products' },
        { name: 'featured', type: 'boolean', required: false, description: 'Filter featured products only' },
        { name: 'sort', type: 'string', required: false, description: 'Sort by field (price, name, created_at, popularity)', default: 'created_at' },
        { name: 'order', type: 'string', required: false, description: 'Sort order', default: 'desc' }
      ],
      response: {
        status: 200,
        body: {
          data: [
            {
              id: 1,
              name: 'Premium Wireless Headphones',
              slug: 'premium-wireless-headphones',
              description: 'High-quality wireless headphones with noise cancellation',
              price: 299.99,
              original_price: 349.99,
              discount_percentage: 14,
              category: 'electronics',
              brand: 'AudioTech',
              images: [
                'https://example.com/product1.jpg',
                'https://example.com/product1-2.jpg'
              ],
              variants: [
                { size: 'M', color: 'black', stock: 15 },
                { size: 'L', color: 'white', stock: 8 }
              ],
              stock_quantity: 23,
              is_featured: true,
              is_active: true,
              rating: 4.5,
              review_count: 128,
              tags: ['wireless', 'noise-cancelling', 'premium'],
              created_at: '2024-01-01T00:00:00Z'
            }
          ],
          pagination: {
            page: 1,
            limit: 20,
            total: 500,
            total_pages: 25
          },
          filters: {
            category: null,
            min_price: null,
            max_price: null,
            in_stock: true
          }
        }
      },
      category: 'products',
      auth: false
    },
    {
      method: 'POST',
      path: '/api/products',
      description: 'Create a new product',
      parameters: [],
      requestBody: {
        name: 'New Product',
        description: 'Product description',
        price: 99.99,
        category: 'electronics',
        brand: 'BrandName',
        stock_quantity: 100,
        images: ['https://example.com/image1.jpg'],
        variants: [
          { size: 'M', color: 'blue', stock: 50 }
        ],
        tags: ['new', 'featured'],
        is_featured: false,
        is_active: true
      },
      response: {
        status: 201,
        body: {
          id: 1,
          name: 'New Product',
          slug: 'new-product',
          created_at: '2024-01-01T00:00:00Z'
        }
      },
      category: 'products',
      auth: true
    },
    {
      method: 'POST',
      path: '/api/orders',
      description: 'Create a new order',
      parameters: [],
      requestBody: {
        user_id: 1,
        items: [
          {
            product_id: 1,
            variant_id: 1,
            quantity: 2,
            unit_price: 99.99,
            total_price: 199.98
          }
        ],
        shipping_address: {
          first_name: 'John',
          last_name: 'Doe',
          company: 'Company Inc',
          address_line_1: '123 Main St',
          address_line_2: 'Apt 4B',
          city: 'New York',
          state: 'NY',
          postal_code: '10001',
          country: 'US',
          phone: '+1-555-0123'
        },
        billing_address: {
          first_name: 'John',
          last_name: 'Doe',
          address_line_1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postal_code: '10001',
          country: 'US'
        },
        payment_method: 'credit_card',
        shipping_method: 'standard',
        notes: 'Please handle with care'
      },
      response: {
        status: 201,
        body: {
          id: 1,
          order_number: 'ORD-2024-001',
          user_id: 1,
          status: 'pending',
          subtotal: 199.98,
          tax_amount: 16.00,
          shipping_amount: 9.99,
          discount_amount: 0,
          total_amount: 225.97,
          currency: 'USD',
          items: [
            {
              product_id: 1,
              product_name: 'Premium Headphones',
              quantity: 2,
              unit_price: 99.99,
              total_price: 199.98
            }
          ],
          created_at: '2024-01-01T00:00:00Z',
          payment_status: 'pending'
        }
      },
      category: 'orders',
      auth: true
    },
    {
      method: 'GET',
      path: '/api/orders/:id',
      description: 'Get detailed order information',
      parameters: [
        { name: 'id', type: 'integer', required: true, description: 'Order ID', in: 'path' }
      ],
      response: {
        status: 200,
        body: {
          id: 1,
          order_number: 'ORD-2024-001',
          status: 'confirmed',
          total_amount: 225.97,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          items: [],
          shipping_address: {},
          tracking_number: 'TRK123456789',
          estimated_delivery: '2024-01-05'
        }
      },
      category: 'orders',
      auth: true
    },
    {
      method: 'PUT',
      path: '/api/orders/:id/status',
      description: 'Update order status',
      parameters: [
        { name: 'id', type: 'integer', required: true, description: 'Order ID', in: 'path' }
      ],
      requestBody: {
        status: 'shipped',
        tracking_number: 'TRK123456789',
        notes: 'Order has been shipped'
      },
      response: {
        status: 200,
        body: {
          id: 1,
          status: 'shipped',
          tracking_number: 'TRK123456789',
          updated_at: '2024-01-01T00:00:00Z'
        }
      },
      category: 'orders',
      auth: true
    },
    {
      method: 'GET',
      path: '/api/analytics/dashboard',
      description: 'Get comprehensive dashboard analytics',
      parameters: [
        { name: 'period', type: 'string', required: false, description: 'Time period (today, yesterday, 7d, 30d, 90d, 1y)', default: '30d' },
        { name: 'compare_with', type: 'string', required: false, description: 'Comparison period (previous_period, same_period_last_year)' }
      ],
      response: {
        status: 200,
        body: {
          period: '30d',
          summary: {
            total_users: 1250,
            new_users: 145,
            total_orders: 450,
            total_revenue: 45250.00,
            average_order_value: 100.56,
            conversion_rate: 3.2
          },
          growth: {
            users_growth: 12.5,
            orders_growth: 8.3,
            revenue_growth: 15.7
          },
          top_products: [
            { id: 1, name: 'Product A', sales: 150, revenue: 14985.00 }
          ],
          top_categories: [
            { name: 'Electronics', sales: 200, revenue: 25000.00 }
          ],
          sales_by_day: [
            { date: '2024-01-01', orders: 15, revenue: 1250.00 }
          ],
          user_engagement: {
            active_users: 890,
            returning_users: 650,
            average_session_duration: 245
          }
        }
      },
      category: 'analytics',
      auth: true
    },
    {
      method: 'GET',
      path: '/api/analytics/realtime',
      description: 'Get real-time metrics and live data',
      parameters: [],
      response: {
        status: 200,
        body: {
          timestamp: '2024-01-01T12:00:00Z',
          active_users: 45,
          current_orders: 3,
          server_load: 23.5,
          response_time: 45,
          error_rate: 0.01,
          recent_activity: [
            { type: 'order', message: 'New order #1234', timestamp: '2024-01-01T11:59:00Z' }
          ]
        }
      },
      category: 'analytics',
      auth: true
    },
    {
      method: 'POST',
      path: '/api/notifications/send',
      description: 'Send notification to users',
      parameters: [],
      requestBody: {
        type: 'email',
        recipients: ['user1@example.com', 'user2@example.com'],
        subject: 'Important Update',
        message: 'Your order has been shipped!',
        template: 'order_shipped',
        data: {
          order_number: 'ORD-2024-001',
          tracking_url: 'https://tracking.example.com/TRK123'
        }
      },
      response: {
        status: 200,
        body: {
          notification_id: 'notif_123',
          sent_count: 2,
          failed_count: 0,
          status: 'sent'
        }
      },
      category: 'notifications',
      auth: true
    }
  ];

  const artemisAPIEndpoints = [
    {
      method: 'GET',
      path: '/api/plugins/live-registry',
      description: 'Get list of active plugins and their status',
      response: {
        status: 200,
        body: {
          plugins: [
            {
              id: 'ui-components',
              name: 'UI Components Library',
              version: '1.2.0',
              status: 'active',
              description: 'Modern React components library',
              author: 'PixelStack Team',
              last_updated: '2024-01-01T00:00:00Z',
              dependencies: ['react', 'tailwindcss']
            }
          ],
          total_active: 15,
          last_sync: '2024-01-01T00:00:00Z'
        }
      }
    },
    {
      method: 'POST',
      path: '/api/codegen/generate',
      description: 'Generate code from visual components',
      requestBody: {
        components: [
          {
            type: 'button',
            id: 'btn-primary',
            props: {
              text: 'Click me',
              variant: 'primary',
              size: 'md',
              disabled: false,
              onClick: 'handleClick'
            },
            styles: {
              backgroundColor: '#3B82F6',
              color: 'white',
              padding: '8px 16px',
              borderRadius: '6px'
            }
          }
        ],
        framework: 'react',
        language: 'typescript',
        styling: 'tailwind',
        state_management: 'zustand'
      },
      response: {
        status: 200,
        body: {
          code: {
            component: `import React from 'react';

interface ButtonProps {
  text: string;
  variant: 'primary' | 'secondary';
  size: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  onClick?: () => void;
}

const Button: React.FC<ButtonProps> = ({
  text,
  variant = 'primary',
  size = 'md',
  disabled = false,
  onClick
}) => {
  const baseClasses = 'font-medium rounded-lg transition-colors focus:outline-none focus:ring-2';
  const variantClasses = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white focus:ring-blue-500',
    secondary: 'bg-gray-200 hover:bg-gray-300 text-gray-900 focus:ring-gray-500'
  };
  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg'
  };

  return (
    <button
      className={\`\${baseClasses} \${variantClasses[variant]} \${sizeClasses[size]}\`}
      disabled={disabled}
      onClick={onClick}
    >
      {text}
    </button>
  );
};

export default Button;`,
            types: `export interface ButtonProps {
  text: string;
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  onClick?: () => void;
}`,
            styles: `.button-primary {
  background-color: #3B82F6;
  color: white;
  padding: 8px 16px;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.button-primary:hover {
  background-color: #2563EB;
}`
          },
          files: ['Button.tsx', 'Button.types.ts', 'Button.module.css'],
          dependencies: ['react', '@types/react'],
          preview_url: 'https://preview.artemis.dev/component/btn-primary'
        }
      }
    },
    {
      method: 'POST',
      path: '/api/projects/create',
      description: 'Create a new visual development project',
      requestBody: {
        name: 'E-commerce Dashboard',
        description: 'Modern admin dashboard for online store',
        template: 'admin-dashboard',
        framework: 'nextjs',
        styling: 'tailwind',
        features: ['authentication', 'charts', 'forms', 'tables'],
        database: 'postgresql',
        deployment: 'vercel'
      },
      response: {
        status: 201,
        body: {
          project_id: 'proj_123',
          name: 'E-commerce Dashboard',
          status: 'initializing',
          repository_url: 'https://github.com/user/ecommerce-dashboard',
          deployment_url: null,
          created_at: '2024-01-01T00:00:00Z',
          estimated_completion: '2024-01-01T00:05:00Z'
        }
      }
    },
    {
      method: 'GET',
      path: '/api/templates',
      description: 'Get available project templates',
      parameters: [
        { name: 'category', type: 'string', required: false, description: 'Filter by category (web, mobile, api)' },
        { name: 'framework', type: 'string', required: false, description: 'Filter by framework (react, vue, angular)' }
      ],
      response: {
        status: 200,
        body: {
          templates: [
            {
              id: 'admin-dashboard',
              name: 'Admin Dashboard',
              description: 'Complete admin panel with charts and tables',
              category: 'web',
              framework: 'react',
              features: ['authentication', 'charts', 'data-tables', 'forms'],
              preview_image: 'https://templates.artemis.dev/admin-dashboard.jpg',
              popularity: 95,
              last_updated: '2024-01-01T00:00:00Z'
            }
          ],
          categories: ['web', 'mobile', 'api', 'landing-page'],
          frameworks: ['react', 'vue', 'angular', 'svelte', 'nextjs']
        }
      }
    }
  ];

  const webhookEndpoints = [
    {
      event: 'order.created',
      description: 'Triggered when a new order is placed',
      payload: {
        event: 'order.created',
        timestamp: '2024-01-01T00:00:00Z',
        data: {
          order_id: 1,
          order_number: 'ORD-2024-001',
          total_amount: 225.97,
          currency: 'USD',
          customer: {
            id: 1,
            email: 'customer@example.com',
            name: 'John Doe'
          },
          items: [
            {
              product_id: 1,
              name: 'Premium Headphones',
              quantity: 2,
              price: 99.99
            }
          ]
        }
      }
    },
    {
      event: 'user.registered',
      description: 'Triggered when a new user registers',
      payload: {
        event: 'user.registered',
        timestamp: '2024-01-01T00:00:00Z',
        data: {
          user_id: 1,
          email: 'newuser@example.com',
          name: 'Jane Smith',
          registration_method: 'email',
          ip_address: '192.168.1.1',
          user_agent: 'Mozilla/5.0...'
        }
      }
    },
    {
      event: 'payment.completed',
      description: 'Triggered when a payment is successfully processed',
      payload: {
        event: 'payment.completed',
        timestamp: '2024-01-01T00:00:00Z',
        data: {
          payment_id: 'pay_123',
          order_id: 1,
          amount: 225.97,
          currency: 'USD',
          payment_method: 'credit_card',
          transaction_id: 'txn_abc123',
          status: 'completed'
        }
      }
    }
  ];

  const renderEndpointCard = (endpoint) => {
    const getMethodColor = (method) => {
      switch (method) {
        case 'GET': return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
        case 'POST': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400';
        case 'PUT': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400';
        case 'DELETE': return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
        default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400';
      }
    };

    return (
      <div key={`${endpoint.method}-${endpoint.path}`} className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-lg transition-all duration-300">
        <div className="flex items-start gap-4 mb-4">
          <span className={`px-3 py-1 rounded-lg text-sm font-mono font-semibold ${getMethodColor(endpoint.method)}`}>
            {endpoint.method}
          </span>
          <div className="flex-1">
            <code className="text-lg font-mono text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 px-3 py-2 rounded-lg block mb-2">
              {endpoint.path}
            </code>
            <p className="text-slate-600 dark:text-slate-400 mb-3">
              {endpoint.description}
            </p>
          </div>
          {endpoint.auth !== undefined && (
            <div className="flex items-center gap-1">
              {endpoint.auth ? (
                <Lock className="w-4 h-4 text-red-500" />
              ) : (
                <Globe className="w-4 h-4 text-green-500" />
              )}
              <span className="text-xs text-slate-500">
                {endpoint.auth ? 'Auth Required' : 'Public'}
              </span>
            </div>
          )}
        </div>

        {/* Parameters */}
        {endpoint.parameters && endpoint.parameters.length > 0 && (
          <div className="mb-4">
            <h5 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Parameters:</h5>
            <div className="space-y-2">
              {endpoint.parameters.map((param, idx) => (
                <div key={idx} className="flex items-center gap-3 text-sm">
                  <code className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded text-slate-800 dark:text-slate-200">
                    {param.name}
                  </code>
                  <span className="text-slate-600 dark:text-slate-400">{param.type}</span>
                  {param.required && <span className="text-red-600 dark:text-red-400">*</span>}
                  <span className="text-slate-500 dark:text-slate-500 flex-1">{param.description}</span>
                  {param.default && (
                    <span className="text-xs bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400 px-2 py-1 rounded">
                      default: {param.default}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Request Body */}
        {endpoint.requestBody && (
          <div className="mb-4">
            <h5 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Request Body:</h5>
            <pre className="bg-slate-100 dark:bg-slate-700 p-3 rounded-lg text-sm overflow-x-auto">
              <code className="text-slate-800 dark:text-slate-200">
                {JSON.stringify(endpoint.requestBody, null, 2)}
              </code>
            </pre>
          </div>
        )}

        {/* Response */}
        <div className="mb-4">
          <h5 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Response:</h5>
          <div className="bg-slate-100 dark:bg-slate-700 p-3 rounded-lg">
            <div className="text-sm text-slate-600 dark:text-slate-400 mb-2">
              Status: <span className="font-mono text-green-600 dark:text-green-400">{endpoint.response.status}</span>
            </div>
            <pre className="text-sm overflow-x-auto">
              <code className="text-slate-800 dark:text-slate-200">
                {JSON.stringify(endpoint.response.body, null, 2)}
              </code>
            </pre>
          </div>
        </div>

        {/* Category Badge */}
        <div className="flex justify-between items-center">
          <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400 rounded text-xs font-medium">
            {endpoint.category}
          </span>
          {endpoint.auth !== undefined && (
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <Key className="w-3 h-3" />
              {endpoint.auth ? 'Requires Auth' : 'No Auth'}
            </div>
          )}
        </div>
      </div>
    );
  };

  const getEndpointsByCategory = (category) => {
    return customAPIEndpoints.filter(endpoint => endpoint.category === category);
  };

  const renderWebhookCard = (webhook) => (
    <div key={webhook.event} className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
      <div className="flex items-start gap-4 mb-4">
        <div className="p-2 bg-indigo-100 dark:bg-indigo-900/20 rounded-lg">
          <Webhook className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
        </div>
        <div className="flex-1">
          <code className="text-lg font-mono text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 px-3 py-2 rounded-lg block mb-2">
            {webhook.event}
          </code>
          <p className="text-slate-600 dark:text-slate-400">
            {webhook.description}
          </p>
        </div>
      </div>

      <div>
        <h5 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Payload Example:</h5>
        <pre className="bg-slate-100 dark:bg-slate-700 p-3 rounded-lg text-sm overflow-x-auto">
          <code className="text-slate-800 dark:text-slate-200">
            {JSON.stringify(webhook.payload, null, 2)}
          </code>
        </pre>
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
              API Reference
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Complete documentation for all backend APIs and endpoints
            </p>
          </div>
        </div>
        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
          Comprehensive API documentation for PixelStack Enterprise platform including Custom REST API,
          Artemis Visual Development API, Saleor GraphQL API, authentication systems, and webhook integrations.
        </p>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
        {apiCategories.map(category => (
          <button
            key={category.id}
            onClick={() => setActiveEndpoint(category.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
              activeEndpoint === category.id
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
        {activeEndpoint === 'overview' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">
                API Architecture
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">REST</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Custom API</div>
                </div>
                <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">GraphQL</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Saleor API</div>
                </div>
                <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">WebSocket</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Real-time</div>
                </div>
                <div className="text-center p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">JWT</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Auth</div>
                </div>
                <div className="text-center p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">Webhooks</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Events</div>
                </div>
              </div>
              <div className="prose dark:prose-invert max-w-none">
                <h4>Available APIs:</h4>
                <ul>
                  <li><strong>Custom REST API (Port 3000):</strong> RESTful API for custom business logic, user management, products, orders, and analytics</li>
                  <li><strong>Artemis API (Port 3100):</strong> API for visual development platform, code generation, and plugin management</li>
                  <li><strong>Saleor GraphQL API (Port 8000):</strong> Modern e-commerce GraphQL API for product catalog and order management</li>
                  <li><strong>Strapi Headless CMS (Port 1337):</strong> Content management API for dynamic content</li>
                  <li><strong>Webhook System:</strong> Event-driven integrations for real-time notifications and third-party services</li>
                </ul>

                <h4>Authentication Methods:</h4>
                <ul>
                  <li><strong>JWT Tokens:</strong> Bearer token authentication for API access</li>
                  <li><strong>API Keys:</strong> Service-to-service authentication</li>
                  <li><strong>OAuth 2.0:</strong> Third-party integrations and social login</li>
                  <li><strong>Session-based:</strong> Traditional web application authentication</li>
                </ul>

                <h4>Rate Limiting:</h4>
                <ul>
                  <li>Authenticated requests: 1000 requests per hour</li>
                  <li>Unauthenticated requests: 100 requests per hour</li>
                  <li>Real-time endpoints: 500 requests per minute</li>
                </ul>
              </div>
            </div>

            <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-2xl p-6 border border-yellow-200 dark:border-yellow-800">
              <div className="flex items-start gap-3">
                <Info className="w-6 h-6 text-yellow-600 dark:text-yellow-400 mt-0.5" />
                <div>
                  <h4 className="text-lg font-semibold text-yellow-900 dark:text-yellow-100 mb-2">
                    Getting Started with APIs
                  </h4>
                  <div className="text-yellow-800 dark:text-yellow-200 space-y-2">
                    <p>1. <strong>Authentication:</strong> Obtain JWT token from <code>/api/auth/login</code> or use API key</p>
                    <p>2. <strong>Headers:</strong> Include <code>Authorization: Bearer {'{token}'}</code> in all authenticated requests</p>
                    <p>3. <strong>Content-Type:</strong> Use <code>application/json</code> for POST/PUT requests</p>
                    <p>4. <strong>Error Handling:</strong> Check HTTP status codes and error response format</p>
                    <p>5. <strong>Pagination:</strong> Use <code>page</code> and <code>limit</code> parameters for list endpoints</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeEndpoint === 'custom-api' && (
          <div className="space-y-6">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl p-6 border border-green-200 dark:border-green-800">
              <div className="flex items-center gap-3 mb-4">
                <Code className="w-6 h-6 text-green-600 dark:text-green-400" />
                <h3 className="text-xl font-bold text-green-900 dark:text-green-100">
                  Custom REST API - Port 3000
                </h3>
              </div>
              <p className="text-green-800 dark:text-green-200">
                RESTful API for custom business logic including user management, product catalog,
                order processing, analytics, and notification systems.
              </p>
            </div>

            {/* System Endpoints */}
            <div>
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Server className="w-5 h-5" />
                System Endpoints
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {getEndpointsByCategory('system').map(renderEndpointCard)}
              </div>
            </div>

            {/* Users Endpoints */}
            <div>
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Users className="w-5 h-5" />
                User Management
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {getEndpointsByCategory('users').map(renderEndpointCard)}
              </div>
            </div>

            {/* Products Endpoints */}
            <div>
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Database className="w-5 h-5" />
                Product Management
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {getEndpointsByCategory('products').map(renderEndpointCard)}
              </div>
            </div>

            {/* Orders Endpoints */}
            <div>
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" />
                Order Management
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {getEndpointsByCategory('orders').map(renderEndpointCard)}
              </div>
            </div>

            {/* Analytics Endpoints */}
            <div>
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Analytics & Reporting
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {getEndpointsByCategory('analytics').map(renderEndpointCard)}
              </div>
            </div>

            {/* Notifications Endpoints */}
            <div>
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Bell className="w-5 h-5" />
                Notifications
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {getEndpointsByCategory('notifications').map(renderEndpointCard)}
              </div>
            </div>
          </div>
        )}

        {activeEndpoint === 'artemis-api' && (
          <div className="space-y-6">
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-6 border border-purple-200 dark:border-purple-800">
              <div className="flex items-center gap-3 mb-4">
                <Globe className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                <h3 className="text-xl font-bold text-purple-900 dark:text-purple-100">
                  Artemis Visual Development API - Port 3100
                </h3>
              </div>
              <p className="text-purple-800 dark:text-purple-200">
                API for the visual development platform enabling drag-and-drop UI creation,
                automatic code generation, and plugin ecosystem management.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {artemisAPIEndpoints.map(renderEndpointCard)}
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                Code Generation Features
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h5 className="font-medium text-slate-900 dark:text-white mb-2">Supported Frameworks</h5>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                    <li>• React (JavaScript/TypeScript)</li>
                    <li>• Vue.js (JavaScript/TypeScript)</li>
                    <li>• Angular (TypeScript)</li>
                    <li>• Svelte (JavaScript/TypeScript)</li>
                    <li>• Next.js (TypeScript)</li>
                  </ul>
                </div>
                <div>
                  <h5 className="font-medium text-slate-900 dark:text-white mb-2">Styling Options</h5>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                    <li>• Tailwind CSS</li>
                    <li>• Styled Components</li>
                    <li>• CSS Modules</li>
                    <li>• Emotion</li>
                    <li>• Material-UI</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeEndpoint === 'saleor-api' && (
          <div className="space-y-6">
            <div className="bg-orange-50 dark:bg-orange-900/20 rounded-2xl p-6 border border-orange-200 dark:border-orange-800">
              <div className="flex items-center gap-3 mb-4">
                <Database className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                <h3 className="text-xl font-bold text-orange-900 dark:text-orange-100">
                  Saleor GraphQL E-commerce API - Port 8000
                </h3>
              </div>
              <p className="text-orange-800 dark:text-orange-200">
                Modern GraphQL-based e-commerce API providing comprehensive product catalog,
                order management, customer data, and payment processing capabilities.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                GraphQL Playground & Documentation
              </h4>
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <ExternalLink className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">GraphQL Playground</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">http://localhost:8000/graphql/</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <ExternalLink className="w-5 h-5 text-green-600 dark:text-green-400" />
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">API Documentation</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">http://localhost:8000/docs/</div>
                  </div>
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">
                  <p className="mb-2">Example Query - Get Products:</p>
                  <pre className="bg-slate-100 dark:bg-slate-700 p-3 rounded text-xs overflow-x-auto">
                    <code>{`{
  products(first: 10, channel: "default-channel") {
    edges {
      node {
        id
        name
        slug
        pricing {
          priceRange {
            start {
              gross {
                amount
                currency
              }
            }
          }
        }
        category {
          name
        }
        images {
          url
        }
      }
    }
  }
}`}</code>
                  </pre>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
                <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                  Core Features
                </h4>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Multi-channel support</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Advanced product catalog</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Order management</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Customer management</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Payment processing</span>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
                <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                  Key Endpoints
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Products</span>
                    <code className="text-slate-800 dark:text-slate-200">products</code>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Orders</span>
                    <code className="text-slate-800 dark:text-slate-200">orders</code>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Customers</span>
                    <code className="text-slate-800 dark:text-slate-200">users</code>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Categories</span>
                    <code className="text-slate-800 dark:text-slate-200">categories</code>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Checkout</span>
                    <code className="text-slate-800 dark:text-slate-200">checkout</code>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeEndpoint === 'authentication' && (
          <div className="space-y-6">
            <div className="bg-red-50 dark:bg-red-900/20 rounded-2xl p-6 border border-red-200 dark:border-red-800">
              <div className="flex items-center gap-3 mb-4">
                <Shield className="w-6 h-6 text-red-600 dark:text-red-400" />
                <h3 className="text-xl font-bold text-red-900 dark:text-red-100">
                  Authentication & Authorization
                </h3>
              </div>
              <p className="text-red-800 dark:text-red-200">
                Comprehensive authentication and authorization systems supporting multiple methods
                and granular permission control.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
                <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                  JWT Authentication
                </h4>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Bearer token authentication</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Refresh token support</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Token expiration handling</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Role-based access control</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Permission-based authorization</span>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
                <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                  API Keys
                </h4>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Service-to-service authentication</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Scoped permissions</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Rate limiting per key</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Key rotation support</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm">Usage analytics</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                Authentication Endpoints
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <div className="font-medium text-slate-900 dark:text-white mb-1">POST /api/auth/login</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">User login with email/password</div>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <div className="font-medium text-slate-900 dark:text-white mb-1">POST /api/auth/register</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">User registration</div>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <div className="font-medium text-slate-900 dark:text-white mb-1">POST /api/auth/refresh</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Refresh access token</div>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <div className="font-medium text-slate-900 dark:text-white mb-1">POST /api/auth/logout</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">User logout</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeEndpoint === 'webhooks' && (
          <div className="space-y-6">
            <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl p-6 border border-indigo-200 dark:border-indigo-800">
              <div className="flex items-center gap-3 mb-4">
                <Webhook className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-xl font-bold text-indigo-900 dark:text-indigo-100">
                  Webhook System
                </h3>
              </div>
              <p className="text-indigo-800 dark:text-indigo-200">
                Event-driven webhook system for real-time notifications and third-party integrations.
                Receive instant notifications about important platform events.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                How Webhooks Work
              </h4>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-blue-600 dark:text-blue-400">1</span>
                  </div>
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">Configure Webhook URL</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Set up your endpoint URL in the webhook settings</div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-blue-600 dark:text-blue-400">2</span>
                  </div>
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">Select Events</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Choose which events you want to receive notifications for</div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-blue-600 dark:text-blue-400">3</span>
                  </div>
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">Receive Events</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Get instant HTTP POST notifications when events occur</div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                Available Events
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {webhookEndpoints.map(renderWebhookCard)}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6">
              <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                Webhook Security
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h5 className="font-medium text-slate-900 dark:text-white mb-2">Request Signing</h5>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                    <li>• HMAC-SHA256 signature verification</li>
                    <li>• Timestamp validation</li>
                    <li>• Request replay protection</li>
                  </ul>
                </div>
                <div>
                  <h5 className="font-medium text-slate-900 dark:text-white mb-2">Retry Policy</h5>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                    <li>• Exponential backoff</li>
                    <li>• Maximum 5 retry attempts</li>
                    <li>• 30-second timeout per request</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Reference */}
      <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-6 border border-slate-200 dark:border-slate-700">
        <h4 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
          API Endpoints Quick Reference
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="font-medium text-green-600 dark:text-green-400 mb-1">Custom API</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">http://localhost:3000</div>
            <div className="text-xs text-slate-500 dark:text-slate-500 mt-1">REST API</div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="font-medium text-purple-600 dark:text-purple-400 mb-1">Artemis API</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">http://localhost:3100</div>
            <div className="text-xs text-slate-500 dark:text-slate-500 mt-1">Code Generation</div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="font-medium text-orange-600 dark:text-orange-400 mb-1">Saleor GraphQL</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">http://localhost:8000/graphql</div>
            <div className="text-xs text-slate-500 dark:text-slate-500 mt-1">E-commerce</div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="font-medium text-blue-600 dark:text-blue-400 mb-1">Strapi CMS</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">http://localhost:1337</div>
            <div className="text-xs text-slate-500 dark:text-slate-500 mt-1">Content API</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default APIReference;