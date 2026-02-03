import React, { useState, useEffect } from 'react';
import { 
  Package, 
  History, 
  FileCode, 
  GitBranch, 
  Search,
  RotateCcw,
  Eye,
  Download,
  Trash2,
  Clock,
  User
} from 'lucide-react';

/**
 * Component Vault Browser
 * 
 * Visual interface for browsing and managing component versions
 * - View all saved components from components_vault table
 * - Compare TSX code changes between versions
 * - Restore to previous versions
 * - Download component snapshots
 * - View version history timeline
 */

const ComponentVault = () => {
  const [components, setComponents] = useState([]);
  const [selectedComponent, setSelectedComponent] = useState(null);
  const [selectedVersions, setSelectedVersions] = useState([null, null]); // For comparison
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('list'); // list, timeline, compare

  // Mock component vault data - replace with API call
  const mockComponents = [
    {
      id: 'hero-banner-01',
      name: 'HeroBanner',
      path: 'components/sections/HeroBanner.tsx',
      currentVersion: 'v1.3.0',
      totalVersions: 8,
      lastModified: new Date('2026-02-03T10:30:00'),
      author: 'matin@artemis.dev',
      versions: [
        {
          id: 'v1.3.0',
          version: '1.3.0',
          timestamp: new Date('2026-02-03T10:30:00'),
          author: 'matin@artemis.dev',
          message: 'Added responsive layout for mobile',
          linesAdded: 45,
          linesRemoved: 12,
          code: `export default function HeroBanner({ title, subtitle, image, cta }) {
  return (
    <section className="relative h-screen flex items-center justify-center">
      <div className="absolute inset-0">
        <img src={image} alt="" className="w-full h-full object-cover" />
      </div>
      <div className="relative z-10 text-center text-white px-4">
        <h1 className="text-5xl md:text-7xl font-bold mb-4">{title}</h1>
        <p className="text-xl md:text-2xl mb-8">{subtitle}</p>
        <button className="bg-primary px-8 py-4 rounded-lg text-lg">
          {cta}
        </button>
      </div>
    </section>
  );
}`
        },
        {
          id: 'v1.2.0',
          version: '1.2.0',
          timestamp: new Date('2026-02-02T14:20:00'),
          author: 'matin@artemis.dev',
          message: 'Improved button styling',
          linesAdded: 3,
          linesRemoved: 2,
          code: `export default function HeroBanner({ title, subtitle, image, cta }) {
  return (
    <section className="relative h-screen flex items-center justify-center">
      <div className="absolute inset-0">
        <img src={image} alt="" className="w-full h-full object-cover" />
      </div>
      <div className="relative z-10 text-center text-white">
        <h1 className="text-7xl font-bold mb-4">{title}</h1>
        <p className="text-2xl mb-8">{subtitle}</p>
        <button className="bg-primary px-8 py-4 rounded-lg">
          {cta}
        </button>
      </div>
    </section>
  );
}`
        }
      ]
    },
    {
      id: 'product-card-01',
      name: 'ProductCard',
      path: 'components/commerce/ProductCard.tsx',
      currentVersion: 'v2.1.0',
      totalVersions: 12,
      lastModified: new Date('2026-02-03T09:15:00'),
      author: 'team@artemis.dev',
      versions: [
        {
          id: 'v2.1.0',
          version: '2.1.0',
          timestamp: new Date('2026-02-03T09:15:00'),
          author: 'team@artemis.dev',
          message: 'Integrated Stripe payment logic',
          linesAdded: 28,
          linesRemoved: 5,
          code: `export default function ProductCard({ product, onAddToCart }) {
  const handlePurchase = async () => {
    const stripe = await loadStripe(process.env.STRIPE_KEY);
    // Payment logic
  };
  
  return (
    <div className="border rounded-lg p-4">
      <img src={product.image} className="w-full" />
      <h3 className="font-bold">{product.name}</h3>
      <p className="text-muted-foreground">{product.price}</p>
      <button onClick={handlePurchase}>Buy Now</button>
    </div>
  );
}`
        }
      ]
    }
  ];

  useEffect(() => {
    loadComponents();
  }, []);

  const loadComponents = async () => {
    setLoading(true);
    // TODO: API call to fetch components_vault
    setTimeout(() => {
      setComponents(mockComponents);
      setLoading(false);
    }, 500);
  };

  const filteredComponents = components.filter(comp =>
    comp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    comp.path.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleRestore = (component, version) => {
    if (confirm(`Restore ${component.name} to ${version.version}?`)) {
      console.log('Restoring:', component.name, 'to', version.version);
      // TODO: API call to restore filesystem to this version
      alert(`${component.name} restored to ${version.version}!`);
    }
  };

  const handleCompare = (component) => {
    if (component.versions.length >= 2) {
      setSelectedVersions([component.versions[0], component.versions[1]]);
      setViewMode('compare');
    }
  };

  const formatDate = (date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
              <History size={28} className="text-primary" />
              Component Vault
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Browse version history and restore component snapshots
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={loadComponents}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors"
            >
              <RotateCcw size={16} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Search & View Modes */}
      <div className="border-b border-border bg-card px-6 py-4">
        <div className="flex items-center gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
            <input
              type="text"
              placeholder="Search components..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex items-center gap-2 border border-border rounded-lg p-1">
            {['list', 'timeline', 'compare'].map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-4 py-1 rounded-md text-sm capitalize transition-colors ${
                  viewMode === mode
                    ? 'bg-primary text-white'
                    : 'text-foreground hover:bg-muted'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <RotateCcw className="animate-spin text-primary mx-auto mb-4" size={32} />
              <p className="text-muted-foreground">Loading component vault...</p>
            </div>
          </div>
        ) : viewMode === 'compare' && selectedVersions[0] && selectedVersions[1] ? (
          // Comparison View
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-foreground">Code Comparison</h2>
              <button
                onClick={() => {
                  setViewMode('list');
                  setSelectedVersions([null, null]);
                }}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                ← Back to List
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {selectedVersions.map((version, idx) => (
                <div key={idx} className="border border-border rounded-lg bg-card">
                  <div className="border-b border-border p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-foreground">{version.version}</span>
                      <span className="text-xs text-muted-foreground">{formatDate(version.timestamp)}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{version.message}</p>
                  </div>
                  <div className="p-4">
                    <pre className="text-xs bg-muted p-4 rounded-lg overflow-auto max-h-96">
                      <code>{version.code}</code>
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          // List View
          <div className="space-y-4">
            {filteredComponents.map((component) => (
              <div key={component.id} className="border border-border rounded-lg bg-card overflow-hidden">
                {/* Component Header */}
                <div className="p-6 border-b border-border bg-muted/30">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <FileCode size={32} className="text-primary" />
                      <div>
                        <h3 className="text-lg font-semibold text-foreground">{component.name}</h3>
                        <p className="text-sm text-muted-foreground font-mono">{component.path}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-sm font-medium text-foreground">
                          {component.currentVersion}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {component.totalVersions} versions
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedComponent(
                          selectedComponent?.id === component.id ? null : component
                        )}
                        className="px-4 py-2 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors text-sm"
                      >
                        {selectedComponent?.id === component.id ? 'Hide' : 'Show'} History
                      </button>
                    </div>
                  </div>
                </div>

                {/* Version History */}
                {selectedComponent?.id === component.id && (
                  <div className="p-6">
                    <div className="space-y-4">
                      {component.versions.map((version, idx) => (
                        <div
                          key={version.id}
                          className="flex items-start gap-4 pb-4 border-b border-border last:border-0"
                        >
                          <div className="flex flex-col items-center">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <GitBranch size={18} className="text-primary" />
                            </div>
                            {idx < component.versions.length - 1 && (
                              <div className="w-0.5 h-full bg-border mt-2" />
                            )}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-3">
                                <span className="font-semibold text-foreground">{version.version}</span>
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Clock size={12} />
                                  {formatDate(version.timestamp)}
                                </span>
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <User size={12} />
                                  {version.author}
                                </span>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleRestore(component, version)}
                                  className="px-3 py-1 rounded-lg border border-success/20 bg-success/10 text-success hover:bg-success/20 text-xs transition-colors flex items-center gap-1"
                                >
                                  <RotateCcw size={12} />
                                  Restore
                                </button>
                                <button
                                  onClick={() => {}}
                                  className="px-3 py-1 rounded-lg border border-border bg-background hover:bg-muted text-foreground text-xs transition-colors flex items-center gap-1"
                                >
                                  <Eye size={12} />
                                  View
                                </button>
                              </div>
                            </div>
                            <p className="text-sm text-foreground mb-2">{version.message}</p>
                            <div className="flex gap-4 text-xs">
                              <span className="text-success">+{version.linesAdded} lines</span>
                              <span className="text-destructive">-{version.linesRemoved} lines</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {filteredComponents.length === 0 && (
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <Package size={48} className="text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">No components found</h3>
                <p className="text-muted-foreground">
                  {searchTerm
                    ? 'Try adjusting your search'
                    : 'Start creating components to see version history'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ComponentVault;
