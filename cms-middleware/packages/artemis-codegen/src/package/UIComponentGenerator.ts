/**
 * UI Component Generator for Package Management
 * 
 * Generates React components for package search, installation dialogs,
 * dependency trees, and conflict resolution interfaces.
 * 
 * Features:
 * - Package search interface with filters
 * - Installation dialog with progress
 * - Dependency tree visualization
 * - Conflict resolution UI
 * - Package details panel
 * - Version selector
 * - Command preview
 * 
 * @module UIComponentGenerator
 */

// Types imported for generated code documentation
import type {
  SearchResult as _SearchResult,
  PackageMetrics as _PackageMetrics,
} from './NPMPackageSearch';
import type {
  InstallationPlan as _InstallationPlan,
  DetectedPackage as _DetectedPackage,
  ConflictResolution as _ConflictResolution,
} from './PackageInstallationManager';

export interface UIGeneratorOptions {
  framework?: 'react' | 'vue' | 'svelte';
  styling?: 'tailwind' | 'css-modules' | 'styled-components' | 'emotion';
  typescript?: boolean;
  darkMode?: boolean;
}

export interface GeneratedUI {
  component: string;
  styles?: string;
  types?: string;
  imports: string[];
  dependencies: string[];
}

export interface PackageSearchUIConfig {
  showFilters?: boolean;
  showMetrics?: boolean;
  showTypeInfo?: boolean;
  sortOptions?: string[];
  placeholder?: string;
}

export interface InstallDialogConfig {
  showProgress?: boolean;
  showCommands?: boolean;
  showEstimates?: boolean;
  allowCancel?: boolean;
}

export interface DependencyTreeConfig {
  maxDepth?: number;
  showVersions?: boolean;
  showTypes?: boolean;
  expandable?: boolean;
  highlightConflicts?: boolean;
}

/**
 * UI Component Generator for Package Management
 * 
 * Generates beautiful, functional UI components for package management features.
 */
export class UIComponentGenerator {
  private framework: string;
  private styling: string;
  private typescript: boolean;
  private darkMode: boolean;
  
  constructor(options: UIGeneratorOptions = {}) {
    this.framework = options.framework || 'react';
    this.styling = options.styling || 'tailwind';
    this.typescript = options.typescript ?? true;
    this.darkMode = options.darkMode ?? true;
  }
  
  /**
   * Generate package search interface
   */
  generatePackageSearchUI(config: PackageSearchUIConfig = {}): GeneratedUI {
    const {
      showFilters = true,
      showMetrics = true,
      showTypeInfo = true,
      sortOptions = ['relevance', 'downloads', 'quality', 'popularity'],
      placeholder = 'Search npm packages...',
    } = config;
    
    const component = this.generateSearchComponent({
      showFilters,
      showMetrics,
      showTypeInfo,
      sortOptions,
      placeholder,
    });
    
    const imports = this.getSearchImports();
    const dependencies = this.getSearchDependencies();
    const styles = this.styling === 'css-modules' ? this.generateSearchStyles() : undefined;
    const types = this.typescript ? this.generateSearchTypes() : undefined;
    
    return {
      component,
      styles,
      types,
      imports,
      dependencies,
    };
  }
  
  /**
   * Generate installation dialog
   */
  generateInstallDialog(config: InstallDialogConfig = {}): GeneratedUI {
    const {
      showProgress = true,
      showCommands = true,
      showEstimates = true,
      allowCancel = true,
    } = config;
    
    const component = this.generateDialogComponent({
      showProgress,
      showCommands,
      showEstimates,
      allowCancel,
    });
    
    const imports = this.getDialogImports();
    const dependencies = this.getDialogDependencies();
    const styles = this.styling === 'css-modules' ? this.generateDialogStyles() : undefined;
    const types = this.typescript ? this.generateDialogTypes() : undefined;
    
    return {
      component,
      styles,
      types,
      imports,
      dependencies,
    };
  }
  
  /**
   * Generate dependency tree visualization
   */
  generateDependencyTree(config: DependencyTreeConfig = {}): GeneratedUI {
    const {
      maxDepth = 3,
      showVersions = true,
      showTypes = true,
      expandable = true,
      highlightConflicts = true,
    } = config;
    
    const component = this.generateTreeComponent({
      maxDepth,
      showVersions,
      showTypes,
      expandable,
      highlightConflicts,
    });
    
    const imports = this.getTreeImports();
    const dependencies = this.getTreeDependencies();
    const styles = this.styling === 'css-modules' ? this.generateTreeStyles() : undefined;
    const types = this.typescript ? this.generateTreeTypes() : undefined;
    
    return {
      component,
      styles,
      types,
      imports,
      dependencies,
    };
  }
  
  /**
   * Generate conflict resolution UI
   */
  generateConflictResolutionUI(): GeneratedUI {
    const component = this.generateConflictComponent();
    const imports = this.getConflictImports();
    const dependencies = this.getConflictDependencies();
    const styles = this.styling === 'css-modules' ? this.generateConflictStyles() : undefined;
    const types = this.typescript ? this.generateConflictTypes() : undefined;
    
    return {
      component,
      styles,
      types,
      imports,
      dependencies,
    };
  }
  
  /**
   * Generate package details panel
   */
  generatePackageDetailsPanel(): GeneratedUI {
    const component = this.generateDetailsComponent();
    const imports = this.getDetailsImports();
    const dependencies = this.getDetailsDependencies();
    const styles = this.styling === 'css-modules' ? this.generateDetailsStyles() : undefined;
    const types = this.typescript ? this.generateDetailsTypes() : undefined;
    
    return {
      component,
      styles,
      types,
      imports,
      dependencies,
    };
  }
  
  /**
   * Generate complete package manager UI
   */
  generateCompleteUI(): GeneratedUI {
    const searchUI = this.generatePackageSearchUI();
    const dialogUI = this.generateInstallDialog();
    const treeUI = this.generateDependencyTree();
    const conflictUI = this.generateConflictResolutionUI();
    const detailsUI = this.generatePackageDetailsPanel();
    
    const component = this.combineComponents([
      searchUI.component,
      dialogUI.component,
      treeUI.component,
      conflictUI.component,
      detailsUI.component,
    ]);
    
    const imports = [
      ...new Set([
        ...searchUI.imports,
        ...dialogUI.imports,
        ...treeUI.imports,
        ...conflictUI.imports,
        ...detailsUI.imports,
      ]),
    ];
    
    const dependencies = [
      ...new Set([
        ...searchUI.dependencies,
        ...dialogUI.dependencies,
        ...treeUI.dependencies,
        ...conflictUI.dependencies,
        ...detailsUI.dependencies,
      ]),
    ];
    
    return {
      component,
      imports,
      dependencies,
    };
  }
  
  // Private component generators
  
  private generateSearchComponent(config: any): string {
    if (this.framework === 'react') {
      return this.generateReactSearchComponent(config);
    }
    return '';
  }
  
  private generateReactSearchComponent(config: any): string {
    const { showFilters, showMetrics, showTypeInfo, sortOptions, placeholder } = config;
    const tsAnnotations = this.typescript ? ': SearchResult[]' : '';
    const darkClass = this.darkMode ? 'dark:bg-gray-900 dark:text-white' : '';
    
    return `
export function PackageSearch() {
  const [query, setQuery] = React.useState${this.typescript ? '<string>' : ''}('');
  const [results, setResults] = React.useState${tsAnnotations}([]);
  const [loading, setLoading] = React.useState${this.typescript ? '<boolean>' : ''}(false);
  const [sortBy, setSortBy] = React.useState${this.typescript ? '<string>' : ''}('${sortOptions[0]}');
  ${showFilters ? `const [filters, setFilters] = React.useState({
    hasTypes: false,
    license: [] as string[],
  });` : ''}

  const searchPackages = async () => {
    if (!query.trim()) return;
    
    setLoading(true);
    try {
      const search = new NPMPackageSearch();
      const searchResults = await search.searchPackages({
        query,
        sortBy: sortBy as any,
        maxResults: 20,
        ${showFilters ? 'filter: filters,' : ''}
      });
      setResults(searchResults);
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    const debounce = setTimeout(searchPackages, 300);
    return () => clearTimeout(debounce);
  }, [query, sortBy${showFilters ? ', filters' : ''}]);

  return (
    <div className="${this.styling === 'tailwind' ? `max-w-4xl mx-auto p-6 ${darkClass}` : 'search-container'}">
      {/* Search Header */}
      <div className="${this.styling === 'tailwind' ? 'mb-6' : 'search-header'}">
        <h1 className="${this.styling === 'tailwind' ? 'text-3xl font-bold mb-2' : 'title'}">
          Package Search
        </h1>
        <p className="${this.styling === 'tailwind' ? 'text-gray-600 dark:text-gray-400' : 'subtitle'}">
          Search 2.5M+ npm packages
        </p>
      </div>

      {/* Search Input */}
      <div className="${this.styling === 'tailwind' ? 'mb-4' : 'search-input-wrapper'}">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="${placeholder}"
          className="${this.styling === 'tailwind' ? 
            'w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none' : 
            'search-input'}"
        />
      </div>

      {/* Filters & Sort */}
      <div className="${this.styling === 'tailwind' ? 'flex gap-4 mb-6' : 'controls'}">
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="${this.styling === 'tailwind' ? 
            'px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800' : 
            'sort-select'}"
        >
          ${sortOptions.map((opt: string) => `<option value="${opt}">${opt.charAt(0).toUpperCase() + opt.slice(1)}</option>`).join('\n          ')}
        </select>

        ${showFilters ? `
        <label className="${this.styling === 'tailwind' ? 'flex items-center gap-2' : 'filter-label'}">
          <input
            type="checkbox"
            checked={filters.hasTypes}
            onChange={(e) => setFilters({ ...filters, hasTypes: e.target.checked })}
            className="${this.styling === 'tailwind' ? 'rounded' : 'filter-checkbox'}"
          />
          <span>TypeScript Types</span>
        </label>
        ` : ''}
      </div>

      {/* Results */}
      <div className="${this.styling === 'tailwind' ? 'space-y-4' : 'results'}">
        {loading && (
          <div className="${this.styling === 'tailwind' ? 'text-center py-8' : 'loading'}">
            <div className="${this.styling === 'tailwind' ? 'animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto' : 'spinner'}"></div>
            <p className="${this.styling === 'tailwind' ? 'mt-2 text-gray-600' : 'loading-text'}">Searching...</p>
          </div>
        )}

        {!loading && results.length === 0 && query && (
          <div className="${this.styling === 'tailwind' ? 'text-center py-8 text-gray-500' : 'no-results'}">
            No packages found
          </div>
        )}

        {results.map((result) => (
          <div
            key={result.package.name}
            className="${this.styling === 'tailwind' ? 
              'p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-blue-500 transition-colors cursor-pointer' : 
              'result-card'}"
          >
            <div className="${this.styling === 'tailwind' ? 'flex justify-between items-start' : 'result-header'}">
              <div>
                <h3 className="${this.styling === 'tailwind' ? 'text-lg font-semibold text-blue-600 dark:text-blue-400' : 'package-name'}">
                  {result.package.name}
                </h3>
                <p className="${this.styling === 'tailwind' ? 'text-sm text-gray-600 dark:text-gray-400 mt-1' : 'package-description'}">
                  {result.package.description}
                </p>
              </div>
              ${showTypeInfo ? `
              {result.typeInfo.hasTypes && (
                <span className="${this.styling === 'tailwind' ? 
                  'px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 rounded' : 
                  'types-badge'}">
                  TS
                </span>
              )}
              ` : ''}
            </div>

            ${showMetrics ? `
            <div className="${this.styling === 'tailwind' ? 'flex gap-4 mt-3 text-sm text-gray-500 dark:text-gray-400' : 'metrics'}">
              <span>⬇️ {result.metrics.downloads.monthly.toLocaleString()}/mo</span>
              <span>⭐ {result.metrics.stars?.toLocaleString() || 'N/A'}</span>
              <span>📊 Score: {result.metrics.score}/100</span>
              <span>v{result.package.version}</span>
            </div>
            ` : ''}
          </div>
        ))}
      </div>
    </div>
  );
}`;
  }
  
  private generateDialogComponent(config: any): string {
    if (this.framework === 'react') {
      return this.generateReactDialogComponent(config);
    }
    return '';
  }
  
  private generateReactDialogComponent(config: any): string {
    const { showProgress, showCommands, showEstimates, allowCancel } = config;
    const darkClass = this.darkMode ? 'dark:bg-gray-800 dark:text-white' : '';
    
    return `
export function InstallDialog({ packages, onClose, onInstall }${this.typescript ? `: {
  packages: string[];
  onClose: () => void;
  onInstall: (packages: string[]) => Promise<void>;
}` : ''}) {
  const [installing, setInstalling] = React.useState${this.typescript ? '<boolean>' : ''}(false);
  const [progress, setProgress] = React.useState${this.typescript ? '<number>' : ''}(0);
  const [plan, setPlan] = React.useState${this.typescript ? '<InstallationPlan | null>' : ''}(null);

  React.useEffect(() => {
    const createPlan = async () => {
      const manager = new PackageInstallationManager();
      const installPlan = await manager.createInstallationPlan(packages);
      setPlan(installPlan);
    };
    createPlan();
  }, [packages]);

  const handleInstall = async () => {
    setInstalling(true);
    ${showProgress ? `
    const interval = setInterval(() => {
      setProgress((prev) => Math.min(prev + 10, 90));
    }, 200);
    ` : ''}

    try {
      await onInstall(packages);
      ${showProgress ? 'setProgress(100);' : ''}
      setTimeout(onClose, 500);
    } catch (error) {
      console.error('Installation failed:', error);
    } finally {
      setInstalling(false);
      ${showProgress ? 'clearInterval(interval);' : ''}
    }
  };

  return (
    <div className="${this.styling === 'tailwind' ? 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50' : 'dialog-overlay'}">
      <div className="${this.styling === 'tailwind' ? `bg-white ${darkClass} rounded-lg shadow-xl max-w-2xl w-full mx-4 p-6` : 'dialog'}">
        {/* Header */}
        <div className="${this.styling === 'tailwind' ? 'flex justify-between items-center mb-4' : 'dialog-header'}">
          <h2 className="${this.styling === 'tailwind' ? 'text-2xl font-bold' : 'dialog-title'}">
            Install Packages
          </h2>
          <button
            onClick={onClose}
            className="${this.styling === 'tailwind' ? 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300' : 'close-button'}"
          >
            ✕
          </button>
        </div>

        {/* Package List */}
        <div className="${this.styling === 'tailwind' ? 'mb-4' : 'package-list'}">
          <h3 className="${this.styling === 'tailwind' ? 'font-semibold mb-2' : 'section-title'}">
            Packages to install ({packages.length}):
          </h3>
          <ul className="${this.styling === 'tailwind' ? 'space-y-1' : 'packages'}">
            {packages.map((pkg) => (
              <li key={pkg} className="${this.styling === 'tailwind' ? 'flex items-center gap-2 text-sm' : 'package-item'}">
                <span className="${this.styling === 'tailwind' ? 'text-blue-600 dark:text-blue-400' : 'package-name'}">📦</span>
                {pkg}
              </li>
            ))}
          </ul>
        </div>

        ${showEstimates ? `
        {/* Estimates */}
        {plan && (
          <div className="${this.styling === 'tailwind' ? 'bg-gray-50 dark:bg-gray-700 rounded p-3 mb-4 text-sm' : 'estimates'}">
            <div className="${this.styling === 'tailwind' ? 'flex justify-between' : 'estimate-row'}">
              <span>Total Size:</span>
              <span className="${this.styling === 'tailwind' ? 'font-semibold' : 'estimate-value'}">
                {(plan.estimatedSize / 1024 / 1024).toFixed(1)} MB
              </span>
            </div>
            <div className="${this.styling === 'tailwind' ? 'flex justify-between mt-1' : 'estimate-row'}">
              <span>Est. Time:</span>
              <span className="${this.styling === 'tailwind' ? 'font-semibold' : 'estimate-value'}">
                ~{plan.estimatedTime}s
              </span>
            </div>
          </div>
        )}
        ` : ''}

        ${showCommands ? `
        {/* Commands */}
        {plan && plan.commands.length > 0 && (
          <div className="${this.styling === 'tailwind' ? 'mb-4' : 'commands'}">
            <h3 className="${this.styling === 'tailwind' ? 'font-semibold mb-2 text-sm' : 'section-title'}">
              Commands:
            </h3>
            <pre className="${this.styling === 'tailwind' ? 
              'bg-gray-900 text-gray-100 p-3 rounded text-xs overflow-x-auto' : 
              'command-block'}">
              {plan.commands.join('\\n')}
            </pre>
          </div>
        )}
        ` : ''}

        ${showProgress ? `
        {/* Progress Bar */}
        {installing && (
          <div className="${this.styling === 'tailwind' ? 'mb-4' : 'progress-section'}">
            <div className="${this.styling === 'tailwind' ? 'w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2' : 'progress-bar'}">
              <div
                className="${this.styling === 'tailwind' ? 'bg-blue-600 h-2 rounded-full transition-all' : 'progress-fill'}"
                style={{ width: \`\${progress}%\` }}
              />
            </div>
            <p className="${this.styling === 'tailwind' ? 'text-sm text-gray-600 dark:text-gray-400 mt-2' : 'progress-text'}">
              Installing... {progress}%
            </p>
          </div>
        )}
        ` : ''}

        {/* Actions */}
        <div className="${this.styling === 'tailwind' ? 'flex gap-3 justify-end' : 'dialog-actions'}">
          ${allowCancel ? `
          <button
            onClick={onClose}
            disabled={installing}
            className="${this.styling === 'tailwind' ? 
              'px-4 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50' : 
              'cancel-button'}"
          >
            Cancel
          </button>
          ` : ''}
          <button
            onClick={handleInstall}
            disabled={installing || !plan}
            className="${this.styling === 'tailwind' ? 
              'px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed' : 
              'install-button'}"
          >
            {installing ? 'Installing...' : 'Install'}
          </button>
        </div>
      </div>
    </div>
  );
}`;
  }
  
  private generateTreeComponent(config: any): string {
    const { maxDepth, showVersions, showTypes, expandable } = config;
    const darkClass = this.darkMode ? 'dark:bg-gray-900 dark:text-white' : '';
    
    return `
export function DependencyTree({ rootPackage, dependencies }${this.typescript ? `: {
  rootPackage: string;
  dependencies: DependencyNode;
}` : ''}) {
  const [expanded, setExpanded] = React.useState${this.typescript ? '<Set<string>>' : ''}(new Set([rootPackage]));

  const toggleExpand = (name${this.typescript ? ': string' : ''}) => {
    const newExpanded = new Set(expanded);
    if (expanded.has(name)) {
      newExpanded.delete(name);
    } else {
      newExpanded.add(name);
    }
    setExpanded(newExpanded);
  };

  const renderNode = (node${this.typescript ? ': DependencyNode' : ''}, depth${this.typescript ? ': number' : ''} = 0) => {
    if (depth >= ${maxDepth}) return null;
    
    const hasChildren = node.dependencies && node.dependencies.length > 0;
    const isExpanded = expanded.has(node.name);
    const indent = depth * 24;

    return (
      <div key={node.name} className="${this.styling === 'tailwind' ? 'select-none' : 'tree-node'}">
        <div
          className="${this.styling === 'tailwind' ? 
            'flex items-center gap-2 py-2 px-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded cursor-pointer' : 
            'node-content'}"
          style={{ marginLeft: \`\${indent}px\` }}
          onClick={() => ${expandable ? 'hasChildren && toggleExpand(node.name)' : '{}'}}
        >
          ${expandable ? `
          {hasChildren && (
            <span className="${this.styling === 'tailwind' ? 'text-gray-400' : 'expand-icon'}">
              {isExpanded ? '▼' : '▶'}
            </span>
          )}
          ` : ''}
          
          <span className="${this.styling === 'tailwind' ? 'text-blue-600 dark:text-blue-400' : 'package-icon'}">
            📦
          </span>
          
          <span className="${this.styling === 'tailwind' ? 'font-mono text-sm' : 'package-name'}">
            {node.name}
          </span>
          
          ${showVersions ? `
          <span className="${this.styling === 'tailwind' ? 'text-xs text-gray-500 dark:text-gray-400' : 'version'}">
            @{node.version}
          </span>
          ` : ''}
          
          ${showTypes ? `
          {node.devDependency && (
            <span className="${this.styling === 'tailwind' ? 
              'px-2 py-0.5 text-xs bg-yellow-100 dark:bg-yellow-900 text-yellow-700 dark:text-yellow-300 rounded' : 
              'type-badge'}">
              dev
            </span>
          )}
          {node.peerDependency && (
            <span className="${this.styling === 'tailwind' ? 
              'px-2 py-0.5 text-xs bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 rounded' : 
              'type-badge'}">
              peer
            </span>
          )}
          ` : ''}
        </div>

        {${expandable ? 'isExpanded &&' : ''} hasChildren && (
          <div className="${this.styling === 'tailwind' ? 'border-l border-gray-200 dark:border-gray-700 ml-3' : 'children'}">
            {node.dependencies.map((child${this.typescript ? ': DependencyNode' : ''}) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="${this.styling === 'tailwind' ? `p-6 ${darkClass}` : 'dependency-tree'}">
      <h2 className="${this.styling === 'tailwind' ? 'text-2xl font-bold mb-4' : 'tree-title'}">
        Dependency Tree
      </h2>
      <div className="${this.styling === 'tailwind' ? 'bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4' : 'tree-container'}">
        {renderNode(dependencies)}
      </div>
    </div>
  );
}`;
  }
  
  private generateConflictComponent(): string {
    return `
export function ConflictResolution({ conflicts, onResolve }${this.typescript ? `: {
  conflicts: DependencyConflict[];
  onResolve: (resolutions: ConflictResolution[]) => void;
}` : ''}) {
  const [resolutions, setResolutions] = React.useState${this.typescript ? '<Map<string, string>>' : ''}(new Map());

  const handleResolve = () => {
    const resolved${this.typescript ? ': ConflictResolution[]' : ''} = Array.from(resolutions.entries()).map(([pkg, version]) => ({
      package: pkg,
      selectedVersion: version,
      strategy: 'manual' as const,
      reason: 'User selected',
    }));
    onResolve(resolved);
  };

  return (
    <div className="${this.styling === 'tailwind' ? 'p-6' : 'conflict-resolution'}">
      <h2 className="${this.styling === 'tailwind' ? 'text-2xl font-bold mb-4 text-red-600' : 'conflict-title'}">
        ⚠️ Version Conflicts Detected
      </h2>

      {conflicts.map((conflict) => (
        <div
          key={conflict.package}
          className="${this.styling === 'tailwind' ? 
            'mb-4 p-4 border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-900/20 rounded-lg' : 
            'conflict-card'}"
        >
          <h3 className="${this.styling === 'tailwind' ? 'font-semibold mb-2' : 'conflict-package'}">
            {conflict.package}
          </h3>

          <div className="${this.styling === 'tailwind' ? 'space-y-2 mb-3' : 'conflict-details'}">
            {conflict.requiredBy.map((req) => (
              <div key={req.parent} className="${this.styling === 'tailwind' ? 'text-sm' : 'requirement'}">
                <span className="${this.styling === 'tailwind' ? 'text-gray-600 dark:text-gray-400' : 'parent'}">
                  {req.parent}
                </span>
                {' requires '}
                <span className="${this.styling === 'tailwind' ? 'font-mono text-blue-600 dark:text-blue-400' : 'version-range'}">
                  {req.versionRange}
                </span>
              </div>
            ))}
          </div>

          {conflict.suggestion && (
            <p className="${this.styling === 'tailwind' ? 'text-sm text-gray-600 dark:text-gray-400 mb-3' : 'suggestion'}">
              💡 {conflict.suggestion}
            </p>
          )}

          <select
            onChange={(e) => {
              const newResolutions = new Map(resolutions);
              newResolutions.set(conflict.package, e.target.value);
              setResolutions(newResolutions);
            }}
            className="${this.styling === 'tailwind' ? 
              'w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800' : 
              'version-select'}"
          >
            <option value="">Select version...</option>
            {conflict.requiredBy.map((req) => (
              <option key={req.versionRange} value={req.versionRange}>
                {req.versionRange} (from {req.parent})
              </option>
            ))}
          </select>
        </div>
      ))}

      <button
        onClick={handleResolve}
        disabled={resolutions.size !== conflicts.length}
        className="${this.styling === 'tailwind' ? 
          'w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold' : 
          'resolve-button'}"
      >
        Resolve Conflicts ({resolutions.size}/{conflicts.length})
      </button>
    </div>
  );
}`;
  }
  
  private generateDetailsComponent(): string {
    return `
export function PackageDetails({ packageInfo, metrics }${this.typescript ? `: {
  packageInfo: PackageInfo;
  metrics: PackageMetrics;
}` : ''}) {
  return (
    <div className="${this.styling === 'tailwind' ? 'p-6' : 'package-details'}">
      <h2 className="${this.styling === 'tailwind' ? 'text-2xl font-bold mb-4' : 'details-title'}">
        {packageInfo.name}
      </h2>

      <p className="${this.styling === 'tailwind' ? 'text-gray-600 dark:text-gray-400 mb-6' : 'description'}">
        {packageInfo.description}
      </p>

      {/* Metrics */}
      <div className="${this.styling === 'tailwind' ? 'grid grid-cols-2 gap-4 mb-6' : 'metrics-grid'}">
        <div className="${this.styling === 'tailwind' ? 'bg-gray-50 dark:bg-gray-800 p-4 rounded-lg' : 'metric-card'}">
          <div className="${this.styling === 'tailwind' ? 'text-sm text-gray-600 dark:text-gray-400' : 'metric-label'}">
            Downloads/Month
          </div>
          <div className="${this.styling === 'tailwind' ? 'text-2xl font-bold mt-1' : 'metric-value'}">
            {metrics.downloads.monthly.toLocaleString()}
          </div>
        </div>

        <div className="${this.styling === 'tailwind' ? 'bg-gray-50 dark:bg-gray-800 p-4 rounded-lg' : 'metric-card'}">
          <div className="${this.styling === 'tailwind' ? 'text-sm text-gray-600 dark:text-gray-400' : 'metric-label'}">
            Quality Score
          </div>
          <div className="${this.styling === 'tailwind' ? 'text-2xl font-bold mt-1' : 'metric-value'}">
            {metrics.quality}/100
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="${this.styling === 'tailwind' ? 'space-y-3' : 'info-section'}">
        <div className="${this.styling === 'tailwind' ? 'flex justify-between' : 'info-row'}">
          <span className="${this.styling === 'tailwind' ? 'text-gray-600 dark:text-gray-400' : 'info-label'}">
            Version
          </span>
          <span className="${this.styling === 'tailwind' ? 'font-mono' : 'info-value'}">
            {packageInfo.version}
          </span>
        </div>

        <div className="${this.styling === 'tailwind' ? 'flex justify-between' : 'info-row'}">
          <span className="${this.styling === 'tailwind' ? 'text-gray-600 dark:text-gray-400' : 'info-label'}">
            License
          </span>
          <span className="${this.styling === 'tailwind' ? 'font-mono' : 'info-value'}">
            {packageInfo.license}
          </span>
        </div>

        {packageInfo.author && (
          <div className="${this.styling === 'tailwind' ? 'flex justify-between' : 'info-row'}">
            <span className="${this.styling === 'tailwind' ? 'text-gray-600 dark:text-gray-400' : 'info-label'}">
              Author
            </span>
            <span className="${this.styling === 'tailwind' ? '' : 'info-value'}">
              {packageInfo.author.name}
            </span>
          </div>
        )}

        {packageInfo.repository && (
          <div className="${this.styling === 'tailwind' ? 'flex justify-between' : 'info-row'}">
            <span className="${this.styling === 'tailwind' ? 'text-gray-600 dark:text-gray-400' : 'info-label'}">
              Repository
            </span>
            <a
              href={packageInfo.repository.url}
              target="_blank"
              rel="noopener noreferrer"
              className="${this.styling === 'tailwind' ? 'text-blue-600 dark:text-blue-400 hover:underline' : 'info-link'}"
            >
              GitHub
            </a>
          </div>
        )}
      </div>
    </div>
  );
}`;
  }
  
  private combineComponents(components: string[]): string {
    return `
// Complete Package Manager UI
import React from 'react';
import { NPMPackageSearch } from './NPMPackageSearch';
import { PackageInstallationManager } from './PackageInstallationManager';
import type {
  SearchResult,
  PackageInfo,
  PackageMetrics,
  DependencyNode,
  DependencyConflict,
  ConflictResolution,
  InstallationPlan,
} from './types';

${components.join('\n\n')}

// Main Package Manager Component
export function PackageManager() {
  const [view, setView] = React.useState('search');
  const [selectedPackages, setSelectedPackages] = React.useState${this.typescript ? '<string[]>' : ''}([]);

  return (
    <div className="${this.styling === 'tailwind' ? 'min-h-screen bg-gray-50 dark:bg-gray-900' : 'package-manager'}">
      <nav className="${this.styling === 'tailwind' ? 'bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4' : 'nav'}">
        <button onClick={() => setView('search')}>Search</button>
        <button onClick={() => setView('tree')}>Dependencies</button>
        <button onClick={() => setView('conflicts')}>Conflicts</button>
      </nav>

      <main>
        {view === 'search' && <PackageSearch />}
        {view === 'tree' && <DependencyTree rootPackage="my-app" dependencies={{} as any} />}
        {view === 'conflicts' && <ConflictResolution conflicts={[]} onResolve={() => {}} />}
      </main>
    </div>
  );
}`;
  }
  
  // Import and dependency generators
  
  private getSearchImports(): string[] {
    const imports = ['react'];
    if (this.typescript) {
      imports.push('./NPMPackageSearch');
    }
    return imports;
  }
  
  private getSearchDependencies(): string[] {
    return ['react'];
  }
  
  private getDialogImports(): string[] {
    return this.getSearchImports();
  }
  
  private getDialogDependencies(): string[] {
    return this.getSearchDependencies();
  }
  
  private getTreeImports(): string[] {
    return this.getSearchImports();
  }
  
  private getTreeDependencies(): string[] {
    return this.getSearchDependencies();
  }
  
  private getConflictImports(): string[] {
    return this.getSearchImports();
  }
  
  private getConflictDependencies(): string[] {
    return this.getSearchDependencies();
  }
  
  private getDetailsImports(): string[] {
    return this.getSearchImports();
  }
  
  private getDetailsDependencies(): string[] {
    return this.getSearchDependencies();
  }
  
  // Style generators for CSS Modules
  
  private generateSearchStyles(): string {
    return `.search-container {
  max-width: 800px;
  margin: 0 auto;
  padding: 2rem;
}

.search-input {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  font-size: 1rem;
}

.results {
  margin-top: 1rem;
}

.result-card {
  padding: 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  margin-bottom: 0.5rem;
  cursor: pointer;
  transition: border-color 0.2s;
}

.result-card:hover {
  border-color: #3b82f6;
}`;
  }
  
  private generateDialogStyles(): string {
    return `.dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
}

.dialog {
  background: white;
  border-radius: 0.5rem;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  max-width: 600px;
  width: 100%;
  padding: 1.5rem;
}`;
  }
  
  private generateTreeStyles(): string {
    return `.dependency-tree {
  padding: 1.5rem;
}

.tree-container {
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  padding: 1rem;
}

.node-content {
  padding: 0.5rem;
  cursor: pointer;
}

.node-content:hover {
  background: #f3f4f6;
}`;
  }
  
  private generateConflictStyles(): string {
    return `.conflict-resolution {
  padding: 1.5rem;
}

.conflict-card {
  margin-bottom: 1rem;
  padding: 1rem;
  border: 1px solid #fecaca;
  background: #fef2f2;
  border-radius: 0.5rem;
}`;
  }
  
  private generateDetailsStyles(): string {
    return `.package-details {
  padding: 1.5rem;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
}

.metric-card {
  padding: 1rem;
  background: #f9fafb;
  border-radius: 0.5rem;
}`;
  }
  
  // Type definitions
  
  private generateSearchTypes(): string {
    return `
export interface SearchResult {
  package: PackageInfo;
  metrics: PackageMetrics;
  typeInfo: TypeInfo;
  versions: PackageVersion[];
}`;
  }
  
  private generateDialogTypes(): string {
    return `
export interface InstallationPlan {
  packages: Array<{
    name: string;
    version: string;
    reason: string;
    type: string;
  }>;
  commands: string[];
  estimatedSize: number;
  estimatedTime: number;
}`;
  }
  
  private generateTreeTypes(): string {
    return `
export interface DependencyNode {
  name: string;
  version: string;
  depth: number;
  dependencies: DependencyNode[];
  devDependency?: boolean;
  peerDependency?: boolean;
}`;
  }
  
  private generateConflictTypes(): string {
    return `
export interface DependencyConflict {
  package: string;
  requiredBy: Array<{
    parent: string;
    versionRange: string;
  }>;
  conflictType: 'version' | 'peer' | 'circular';
  suggestion?: string;
}

export interface ConflictResolution {
  package: string;
  selectedVersion: string;
  strategy: 'latest' | 'oldest' | 'common' | 'manual';
  reason: string;
}`;
  }
  
  private generateDetailsTypes(): string {
    return `
export interface PackageInfo {
  name: string;
  version: string;
  description: string;
  license: string;
  author?: {
    name: string;
    email?: string;
  };
  repository?: {
    type: string;
    url: string;
  };
}

export interface PackageMetrics {
  downloads: {
    daily: number;
    weekly: number;
    monthly: number;
  };
  stars?: number;
  quality: number;
  popularity: number;
  maintenance: number;
  score: number;
}`;
  }
}
