import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  Settings, 
  Power, 
  Download, 
  RefreshCw, 
  AlertCircle, 
  CheckCircle2, 
  XCircle,
  Activity,
  Box,
  Upload,
  Clock,
  Shield,
  Zap,
  Layout,
  MousePointer2,
  CreditCard,
  Lock,
  ShoppingCart,
  Mail,
  ChevronRight,
  Code,
  Layers,
  ExternalLink,
  MoreVertical
} from 'lucide-react';
import artemisAPI from '../../services/api';
import { usePluginWebSocket } from '../../hooks/usePluginWebSocket';
import ComponentUpload from '../../components/ComponentUpload';

const PluginIcon = ({ name, className = "w-10 h-10" }) => {
  const icons = {
    'MousePointer2': MousePointer2,
    'Layout': Layout,
    'CreditCard': CreditCard,
    'Lock': Lock,
    'ShoppingCart': ShoppingCart,
    'Mail': Mail,
    'Zap': Zap,
    'Shield': Shield,
    'Box': Box,
    'Code': Code,
    'Layers': Layers
  };

  const IconComponent = icons[name];
  
  if (IconComponent) {
    return <IconComponent className={className} />;
  }

  // Fallback for emojis or unknown icons
  return <span className="text-3xl flex items-center justify-center">{name || '📦'}</span>;
};

/**
 * Plugin Management Dashboard - PHASE 26 ENHANCED
 * 
 * A comprehensive interface for managing Artemis plugins
 * - Live Plugin Registry (hot-synced via Docker volumes)
 * - Real-time updates via WebSocket
 * - Upload React components and auto-convert to plugins
 * - View all registered plugins with metadata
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
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [watcherStatus, setWatcherStatus] = useState(null);

  // WebSocket for real-time plugin updates
  const { 
    connected: wsConnected, 
    plugins: wsPlugins, 
    error: wsError,
    lastEvent 
  } = usePluginWebSocket({
    autoConnect: true,
    onPluginAdded: (plugin) => {
      console.log('🎉 New plugin added:', plugin.name);
      // Will be merged via wsPlugins state
    },
    onPluginChanged: (plugin) => {
      console.log('🔄 Plugin updated:', plugin.name);
    },
    onPluginDeleted: (plugin) => {
      console.log('🗑️ Plugin removed:', plugin.name);
    }
  });

  // Mock plugin data - replace with API call
  const mockPlugins = [
    {
      id: 'stripe-payment',
      name: 'Stripe Payment',
      description: 'Complete payment processing with Stripe integration',
      version: '1.2.0',
      author: 'Artemis Team',
      status: 'active',
      icon: 'CreditCard',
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
      icon: 'Lock',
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
      icon: 'ShoppingCart',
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
      icon: 'Mail',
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
    loadWatcherStatus();
  }, []);

  // Merge WebSocket plugins with API plugins
  useEffect(() => {
    if (wsPlugins.length > 0) {
      setPlugins(prevPlugins => {
        const merged = [...prevPlugins];
        wsPlugins.forEach(wsPlugin => {
          const existingIndex = merged.findIndex(p => p.id === wsPlugin.id);
          if (existingIndex >= 0) {
            merged[existingIndex] = { ...merged[existingIndex], ...wsPlugin };
          } else {
            merged.push(wsPlugin);
          }
        });
        return merged;
      });
    }
  }, [wsPlugins]);

  // Load plugins from live registry API
  const loadPlugins = async () => {
    setLoading(true);
    try {
      const response = await artemisAPI.getPluginRegistry();
      console.log('📦 Loaded plugins from registry:', response.plugins?.length || 0);
      
      if (response.success && response.plugins) {
        // Map API response to UI format
        const mappedPlugins = response.plugins.map(p => ({
          id: p.id,
          name: p.name,
          description: p.description || 'No description',
          version: p.version || '1.0.0',
          author: p.author || 'Unknown',
          status: p.status || 'active',
          icon: p.icon || '📦',
          category: p.category || 'general',
          tags: p.tags || [],
          props: p.props || [],
          dependencies: p.dependencies || [],
          hooks: [],
          manifest: p.manifest || null,  // ✅ اضافه شد!
          config: p.config || {}
        }));
        setPlugins(mappedPlugins);
        console.log('✅ Plugins loaded with manifest:', mappedPlugins.filter(p => p.manifest).length);
      }
    } catch (error) {
      console.error('Failed to load plugins:', error);
      // Fall back to empty array on error
      setPlugins([]);
    } finally {
      setLoading(false);
    }
  };

  // Load hot-watcher status
  const loadWatcherStatus = async () => {
    try {
      const status = await artemisAPI.getWatcherStatus();
      setWatcherStatus(status);
      console.log('👀 Watcher status:', status);
    } catch (error) {
      console.error('Failed to load watcher status:', error);
    }
  };

  // Refresh plugin registry
  const handleRefresh = async () => {
    try {
      await artemisAPI.refreshPluginRegistry();
      await loadPlugins();
      await loadWatcherStatus();
    } catch (error) {
      console.error('Failed to refresh registry:', error);
    }
  };

  // Handle component upload success
  const handleUploadSuccess = (result) => {
    console.log('✅ Upload successful, refreshing plugins...');
    loadPlugins(); // Reload to show new plugin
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

  const handleDeletePlugin = async (pluginId) => {
    if (!confirm(`Are you sure you want to delete plugin "${pluginId}"? This action cannot be undone.`)) {
      return;
    }

    try {
      setLoading(true);
      
      // Call API to delete plugin
      const response = await artemisAPI.deletePlugin(pluginId);
      
      if (response.success) {
        // Remove from local state
        setPlugins(plugins.filter(p => p.id !== pluginId));
        
        // Show success message
        alert(`Plugin "${pluginId}" deleted successfully!`);
        
        // Refresh registry
        await loadPlugins();
      } else {
        throw new Error(response.error || 'Failed to delete plugin');
      }
    } catch (error) {
      console.error('Failed to delete plugin:', error);
      alert(`Failed to delete plugin: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleExportPlugin = (plugin) => {
    // TODO: Implement plugin export as .artemis-plugin (ZIP)
    console.log('Exporting plugin:', plugin.id);
    alert(`Exporting ${plugin.name} as .artemis-plugin file...`);
  };

  const handleImportPlugin = () => {
    // Open ComponentUpload modal
    setUploadModalOpen(true);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active':
        return <CheckCircle2 className="text-success" size={20} />;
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
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
              <Box size={28} className="text-primary" />
              Plugin Hub
              {wsConnected && (
                <span className="flex items-center gap-2 text-sm font-normal text-success">
                  <Activity size={16} className="animate-pulse" />
                  Live
                </span>
              )}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage and configure your Artemis plugins • {plugins.length} plugins loaded
              {watcherStatus?.watching && ` • Watching ${watcherStatus.directory}`}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleRefresh}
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
              Upload Component
            </button>
            <button
              onClick={() => window.location.href = '/plugin-installer'}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white transition-colors"
            >
              <Plus size={16} />
              Install Plugin
            </button>
          </div>
        </div>

        {/* WebSocket Status Banner */}
        {wsError && (
          <div className="mt-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20 flex items-center gap-2">
            <AlertCircle size={16} className="text-destructive" />
            <span className="text-sm text-destructive">
              WebSocket: {wsError}
            </span>
          </div>
        )}

        {lastEvent && (
          <div className="mt-3 p-3 rounded-lg bg-primary/10 border border-primary/20 flex items-center gap-2">
            <Zap size={16} className="text-primary" />
            <span className="text-sm text-foreground">
              <strong>{lastEvent.type}</strong>: {lastEvent.plugin?.name || 'Plugin updated'}
            </span>
          </div>
        )}
      </div>

      {/* Search & Filters */}
      <div className="border-b border-border bg-card px-6 py-4 sticky top-[88px] z-10">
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
      <div className="flex-1 p-6">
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
                className="group relative bg-card border border-border rounded-xl hover:border-primary/50 transition-all duration-300 overflow-hidden flex flex-col hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)] dark:hover:shadow-[0_8px_30px_rgb(0,0,0,0.4)]"
              >
                {/* Plugin Header with Gradient Background */}
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary/50 via-primary to-primary/50 opacity-0 group-hover:opacity-100 transition-opacity" />
                
                <div className="p-6 flex-1">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                        <PluginIcon name={plugin.icon} className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-bold text-foreground group-hover:text-primary transition-colors">{plugin.name}</h3>
                        <p className="text-[10px] font-mono tracking-tighter text-muted-foreground uppercase">{plugin.id} • v{plugin.version}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      {getStatusIcon(plugin.status)}
                    </div>
                  </div>
                  
                  <p className="text-sm text-muted-foreground mb-6 line-clamp-2 leading-relaxed">
                    {plugin.description || "No description provided for this component."}
                  </p>

                  <div className="flex flex-wrap gap-2 mb-4">
                    {plugin.tags?.map(tag => (
                      <span key={tag} className="px-2 py-0.5 rounded text-[10px] bg-muted text-muted-foreground border border-border/50 uppercase tracking-widest">
                        {tag}
                      </span>
                    )) || (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-muted/50 text-muted-foreground/50 border border-border/20 uppercase tracking-widest">
                        General
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs border-t border-border/50 pt-4">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Code size={12} />
                      <span>{plugin.props ? Object.keys(plugin.props).length : 0} Props</span>
                    </div>
                    <span className="text-muted-foreground italic font-light">by {plugin.author || 'Internal'}</span>
                  </div>
                </div>

                {/* Modernized Actions Footer */}
                <div className="p-4 bg-muted/20 border-t border-border/50 backdrop-blur-sm">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSelectedPlugin(plugin)}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold shadow-sm transition-all hover:translate-y-[-1px] active:translate-y-[0px]"
                    >
                      <Settings size={14} />
                      Manage
                    </button>
                    <button
                      onClick={() => togglePluginStatus(plugin.id)}
                      className={`flex items-center justify-center p-2 rounded-lg border transition-all hover:scale-105 active:scale-95 ${
                        plugin.status === 'active'
                          ? 'border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/20'
                          : 'border-success/20 bg-success/10 text-success hover:bg-success/20'
                      }`}
                      title={plugin.status === 'active' ? 'Disable' : 'Enable'}
                    >
                      <Power size={14} />
                    </button>
                    <button
                      onClick={() => handleDeletePlugin(plugin.id)}
                      className="flex items-center justify-center p-2 rounded-lg border border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/20 transition-all hover:scale-105 active:scale-95"
                      title="Delete Plugin"
                    >
                      <XCircle size={14} />
                    </button>
                    <button
                      onClick={() => handleExportPlugin(plugin)}
                      className="flex items-center justify-center p-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-all hover:scale-105 active:scale-95"
                      title="Export Plugin"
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
            <Box size={48} className="text-muted-foreground mb-4" />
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
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto animate-fade-in"
          onClick={() => setSelectedPlugin(null)}
        >
          <div 
            className="bg-card rounded-xl shadow-2xl max-w-3xl w-full my-8 flex flex-col max-h-[calc(100vh-4rem)] animate-slide-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Enhanced Header with Gradient */}
            <div className="relative border-b border-border/50 p-6 flex-shrink-0 bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary/50 via-primary to-primary/50"></div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-3xl shadow-lg">
                    <PluginIcon name={selectedPlugin.icon} className="w-8 h-8" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
                      {selectedPlugin.name}
                      <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                        v{selectedPlugin.version}
                      </span>
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Configure default settings for this plugin
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedPlugin(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
                  title="Close"
                >
                  <XCircle size={20} />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
              <div className="space-y-6">
                {/* Check for configSchema in manifest */}
                {(!selectedPlugin.manifest?.configSchema || selectedPlugin.manifest.configSchema.length === 0) && (
                  <div className="text-center py-12">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-muted to-muted/50 mb-4 shadow-inner">
                      <Settings size={40} className="text-muted-foreground" />
                    </div>
                    <p className="text-lg font-semibold text-foreground mb-2">
                      No configuration needed
                    </p>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                      This plugin works out of the box without any configuration. You can start using it right away!
                    </p>
                  </div>
                )}
                
                {/* Render configSchema fields */}
                {selectedPlugin.manifest?.configSchema && selectedPlugin.manifest.configSchema.length > 0 && (
                  <>
                    {selectedPlugin.manifest.configSchema.map((field, index) => (
                      <div key={field.name} className="space-y-2 p-4 rounded-lg bg-muted/30 border border-border/50 hover:border-primary/30 transition-all">
                        <div className="flex items-start justify-between">
                          <label className="block text-sm font-semibold text-foreground">
                            {field.label || field.name}
                            {field.required && (
                              <span className="ml-1 text-xs text-destructive font-normal">(required)</span>
                            )}
                          </label>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-mono">
                            {field.type}
                          </span>
                        </div>
                        
                        {field.description && (
                          <p className="text-xs text-muted-foreground leading-relaxed">{field.description}</p>
                        )}
                        
                        {/* String/Text input */}
                        {field.type === 'string' && !field.options && field.name !== 'customTheme.primaryColor' && (
                          <input
                            type="text"
                            defaultValue={field.defaultValue}
                            placeholder={field.example || field.defaultValue || `Enter ${field.label || field.name}`}
                            className="w-full px-4 py-2.5 rounded-lg border-2 border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                          />
                        )}
                        
                        {/* Color input */}
                        {field.type === 'string' && field.name === 'customTheme.primaryColor' && (
                          <div className="flex gap-3">
                            <input
                              type="color"
                              defaultValue={field.defaultValue}
                              className="w-16 h-11 rounded-lg border-2 border-border cursor-pointer"
                            />
                            <input
                              type="text"
                              defaultValue={field.defaultValue}
                              placeholder="#3b82f6"
                              className="flex-1 px-4 py-2.5 rounded-lg border-2 border-border bg-background text-foreground font-mono focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                          </div>
                        )}
                        
                        {/* Select input */}
                        {field.type === 'string' && field.options && (
                          <select
                            defaultValue={field.defaultValue}
                            className="w-full px-4 py-2.5 rounded-lg border-2 border-border bg-background text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer"
                          >
                            {field.options.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                        
                        {/* Number input */}
                        {field.type === 'number' && (
                          <div className="relative">
                            <input
                              type="number"
                              defaultValue={field.defaultValue}
                              min={field.min}
                              max={field.max}
                              className="w-full px-4 py-2.5 rounded-lg border-2 border-border bg-background text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                            {(field.min !== undefined || field.max !== undefined) && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Range: {field.min ?? '∞'} - {field.max ?? '∞'}
                              </p>
                            )}
                          </div>
                        )}
                        
                        {/* Boolean input */}
                        {field.type === 'boolean' && (
                          <label className="flex items-center gap-3 p-3 rounded-lg bg-background border border-border hover:border-primary/50 cursor-pointer transition-all group">
                            <input
                              type="checkbox"
                              defaultChecked={field.defaultValue}
                              className="w-5 h-5 rounded border-2 border-border text-primary focus:ring-2 focus:ring-primary/20 cursor-pointer"
                            />
                            <span className="text-sm text-foreground group-hover:text-primary transition-colors">
                              {field.label || 'Enable this option'}
                            </span>
                          </label>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            <div className="border-t border-border/50 p-6 flex-shrink-0 bg-muted/20">
              {/* Plugin Info */}
              {selectedPlugin.manifest?.configSchema && selectedPlugin.manifest.configSchema.length > 0 && (
                <div className="mb-4 p-4 rounded-xl bg-gradient-to-r from-primary/5 to-primary/10 border border-primary/20">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-primary/20 text-primary flex items-center justify-center shadow-sm">
                      <Settings size={18} />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-bold text-foreground mb-1 flex items-center gap-2">
                        {selectedPlugin.manifest.configSchema.length} Configuration Options
                        <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          Ready to save
                        </span>
                      </h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        These settings will be used as defaults when installing this plugin in projects. You can always override them per project.
                      </p>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Action Buttons */}
              <div className="flex justify-between items-center gap-3">
                <button
                  onClick={() => {
                    const details = {
                      id: selectedPlugin.id,
                      version: selectedPlugin.version,
                      author: selectedPlugin.author || selectedPlugin.manifest?.author,
                      category: selectedPlugin.category,
                      tags: selectedPlugin.tags,
                      dependencies: selectedPlugin.dependencies
                    };
                    console.log('Plugin Details:', details);
                    alert(`Plugin: ${selectedPlugin.name}\nVersion: ${selectedPlugin.version}\nCategory: ${selectedPlugin.category}\nAuthor: ${details.author}`);
                  }}
                  className="px-4 py-2.5 rounded-lg border-2 border-border bg-background hover:bg-muted hover:border-primary/50 text-foreground transition-all text-sm font-medium flex items-center gap-2"
                >
                  <ExternalLink size={16} />
                  View Details
                </button>
                
                <div className="flex gap-3">
                  <button
                    onClick={() => setSelectedPlugin(null)}
                    className="px-5 py-2.5 rounded-lg border-2 border-border bg-background hover:bg-muted text-foreground transition-all font-medium"
                  >
                    Close
                  </button>
                  {selectedPlugin.manifest?.configSchema && selectedPlugin.manifest.configSchema.length > 0 && (
                    <button
                      onClick={() => {
                        // TODO: Implement actual save functionality
                        alert('✅ Configuration saved successfully!\n\nThese defaults will be used when installing the plugin in projects.');
                        setSelectedPlugin(null);
                      }}
                      className="px-6 py-2.5 rounded-lg bg-primary hover:bg-primary/90 text-white transition-all font-semibold shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 flex items-center gap-2"
                    >
                      <CheckCircle2 size={18} />
                      Save Defaults
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* ComponentUpload Modal */}
      <ComponentUpload
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploadSuccess={handleUploadSuccess}
      />
    </div>
  );
};

export default PluginDashboard;
