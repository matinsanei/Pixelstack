import React, { useState, useEffect } from 'react';
import { 
  Package, 
  Plus, 
  Download, 
  Upload, 
  Settings, 
  Power,
  CheckCircle,
  XCircle,
  AlertCircle,
  Search,
  Filter,
  RefreshCw
} from 'lucide-react';

/**
 * Plugin Management Dashboard
 * 
 * A comprehensive interface for managing Artemis logic plugins
 * - View all registered plugins
 * - Configure plugin settings (API keys, webhooks)
 * - Import/Export plugins as .artemis-plugin files
 * - Enable/Disable plugins
 * - Monitor plugin health status
 */

const PluginDashboard = () => {
  const [plugins, setPlugins] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // all, active, inactive, error
  const [selectedPlugin, setSelectedPlugin] = useState(null);
  const [loading, setLoading] = useState(false);

  // Mock plugin data - replace with API call
  const mockPlugins = [
    {
      id: 'stripe-payment',
      name: 'Stripe Payment',
      description: 'Complete payment processing with Stripe integration',
      version: '1.2.0',
      author: 'Artemis Team',
      status: 'active',
      icon: '💳',
      config: {
        apiKey: '****_****_****_abc123',
        webhookUrl: 'https://api.example.com/stripe/webhook',
        environment: 'production'
      },
      dependencies: ['@stripe/stripe-js'],
      hooks: ['onPaymentSuccess', 'onPaymentFailed', 'onRefund']
    },
    {
      id: 'nextauth',
      name: 'NextAuth Authentication',
      description: 'Complete authentication system with multiple providers',
      version: '2.0.1',
      author: 'Artemis Team',
      status: 'active',
      icon: '🔐',
      config: {
        providers: ['google', 'github', 'credentials'],
        sessionStrategy: 'jwt',
        callbackUrl: '/api/auth/callback'
      },
      dependencies: ['next-auth'],
      hooks: ['onSignIn', 'onSignOut', 'onSessionUpdate']
    },
    {
      id: 'saleor-cart',
      name: 'Saleor Shopping Cart',
      description: 'Advanced cart management with Saleor GraphQL',
      version: '1.5.3',
      author: 'Community',
      status: 'inactive',
      icon: '🛒',
      config: {
        apiEndpoint: 'https://api.saleor.cloud/graphql',
        channel: 'default-channel',
        autoSync: true
      },
      dependencies: ['@saleor/sdk'],
      hooks: ['onAddToCart', 'onRemoveFromCart', 'onCheckout']
    },
    {
      id: 'sendgrid-email',
      name: 'SendGrid Email',
      description: 'Email delivery and template management',
      version: '1.0.0',
      author: 'Artemis Team',
      status: 'error',
      icon: '📧',
      config: {
        apiKey: '****_****_****_xyz789',
        fromEmail: 'noreply@artemis.dev',
        templates: ['welcome', 'order-confirmation', 'reset-password']
      },
      dependencies: ['@sendgrid/mail'],
      hooks: ['onEmailSent', 'onEmailFailed']
    }
  ];

  useEffect(() => {
    loadPlugins();
  }, []);

  const loadPlugins = async () => {
    setLoading(true);
    // TODO: Replace with actual API call
    setTimeout(() => {
      setPlugins(mockPlugins);
      setLoading(false);
    }, 500);
  };

  const filteredPlugins = plugins.filter(plugin => {
    const matchesSearch = plugin.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         plugin.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === 'all' || plugin.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const togglePluginStatus = (pluginId) => {
    setPlugins(plugins.map(p => {
      if (p.id === pluginId) {
        return { ...p, status: p.status === 'active' ? 'inactive' : 'active' };
      }
      return p;
    }));
  };

  const handleExportPlugin = (plugin) => {
    // TODO: Implement plugin export as .artemis-plugin (ZIP)
    console.log('Exporting plugin:', plugin.id);
    alert(`Exporting ${plugin.name} as .artemis-plugin file...`);
  };

  const handleImportPlugin = () => {
    // TODO: Implement plugin import
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.artemis-plugin,.zip';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        console.log('Importing plugin:', file.name);
        alert(`Importing plugin: ${file.name}...`);
        // Upload and register plugin
      }
    };
    input.click();
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active':
        return <CheckCircle className="text-success" size={20} />;
      case 'inactive':
        return <XCircle className="text-muted-foreground" size={20} />;
      case 'error':
        return <AlertCircle className="text-destructive" size={20} />;
      default:
        return null;
    }
  };

  const getStatusBadge = (status) => {
    const classes = {
      active: 'bg-success/10 text-success border-success/20',
      inactive: 'bg-muted text-muted-foreground border-border',
      error: 'bg-destructive/10 text-destructive border-destructive/20'
    };
    return (
      <span className={`px-3 py-1 rounded-full text-xs font-medium border ${classes[status]}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
              <Package size={28} className="text-primary" />
              Plugin Hub
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage and configure your Artemis logic plugins
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={loadPlugins}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
            <button
              onClick={handleImportPlugin}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors"
            >
              <Upload size={16} />
              Import Plugin
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white transition-colors"
            >
              <Plus size={16} />
              Create Plugin
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="border-b border-border bg-card px-6 py-4">
        <div className="flex items-center gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
            <input
              type="text"
              placeholder="Search plugins..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-muted-foreground" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="error">Error</option>
            </select>
          </div>
        </div>
      </div>

      {/* Plugin Grid */}
      <div className="flex-1 overflow-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <RefreshCw className="animate-spin text-primary mx-auto mb-4" size={32} />
              <p className="text-muted-foreground">Loading plugins...</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlugins.map((plugin) => (
              <div
                key={plugin.id}
                className="border border-border rounded-lg bg-card hover:shadow-lg transition-all duration-200 overflow-hidden"
              >
                {/* Plugin Header */}
                <div className="p-6 border-b border-border">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="text-4xl">{plugin.icon}</div>
                      <div>
                        <h3 className="font-semibold text-foreground">{plugin.name}</h3>
                        <p className="text-xs text-muted-foreground">v{plugin.version}</p>
                      </div>
                    </div>
                    {getStatusIcon(plugin.status)}
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    {plugin.description}
                  </p>
                  <div className="flex items-center justify-between">
                    {getStatusBadge(plugin.status)}
                    <span className="text-xs text-muted-foreground">by {plugin.author}</span>
                  </div>
                </div>

                {/* Plugin Info */}
                <div className="p-4 bg-muted/30">
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Dependencies:</span>
                      <span className="text-foreground font-mono">
                        {plugin.dependencies.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Hooks:</span>
                      <span className="text-foreground font-mono">
                        {plugin.hooks.length}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSelectedPlugin(plugin)}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground text-sm transition-colors"
                    >
                      <Settings size={14} />
                      Configure
                    </button>
                    <button
                      onClick={() => togglePluginStatus(plugin.id)}
                      className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg border transition-colors text-sm ${
                        plugin.status === 'active'
                          ? 'border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/20'
                          : 'border-success/20 bg-success/10 text-success hover:bg-success/20'
                      }`}
                    >
                      <Power size={14} />
                      {plugin.status === 'active' ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      onClick={() => handleExportPlugin(plugin)}
                      className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground text-sm transition-colors"
                    >
                      <Download size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && filteredPlugins.length === 0 && (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <Package size={48} className="text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No plugins found</h3>
            <p className="text-muted-foreground mb-4">
              {searchTerm || filterStatus !== 'all'
                ? 'Try adjusting your search or filter'
                : 'Get started by importing or creating your first plugin'}
            </p>
            <button
              onClick={handleImportPlugin}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white transition-colors"
            >
              <Plus size={16} />
              Import Plugin
            </button>
          </div>
        )}
      </div>

      {/* Configuration Modal */}
      {selectedPlugin && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-card rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
            <div className="border-b border-border p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-3xl">{selectedPlugin.icon}</div>
                  <div>
                    <h2 className="text-xl font-bold text-foreground">{selectedPlugin.name}</h2>
                    <p className="text-sm text-muted-foreground">Configure plugin settings</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedPlugin(null)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 overflow-auto max-h-[60vh]">
              <div className="space-y-4">
                {Object.entries(selectedPlugin.config).map(([key, value]) => (
                  <div key={key}>
                    <label className="block text-sm font-medium text-foreground mb-2 capitalize">
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </label>
                    <input
                      type={key.toLowerCase().includes('key') ? 'password' : 'text'}
                      defaultValue={Array.isArray(value) ? value.join(', ') : value}
                      className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-border p-6 flex justify-end gap-3">
              <button
                onClick={() => setSelectedPlugin(null)}
                className="px-4 py-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  alert('Configuration saved!');
                  setSelectedPlugin(null);
                }}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white transition-colors"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PluginDashboard;
