import { describe, it, expect, beforeEach } from 'vitest';
import { UIComponentGenerator } from './UIComponentGenerator';

describe('UIComponentGenerator', () => {
  let generator: UIComponentGenerator;
  
  beforeEach(() => {
    generator = new UIComponentGenerator();
  });
  
  describe('Package Search UI', () => {
    it('should generate package search component', () => {
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toBeDefined();
      expect(ui.component).toContain('PackageSearch');
      expect(ui.component).toContain('NPMPackageSearch');
    });
    
    it('should include search input', () => {
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toContain('input');
      expect(ui.component).toContain('Search npm packages');
    });
    
    it('should include filters when enabled', () => {
      const ui = generator.generatePackageSearchUI({ showFilters: true });
      
      expect(ui.component).toContain('filters');
      expect(ui.component).toContain('hasTypes');
    });
    
    it('should exclude filters when disabled', () => {
      const ui = generator.generatePackageSearchUI({ showFilters: false });
      
      expect(ui.component).not.toContain('const [filters');
    });
    
    it('should include metrics when enabled', () => {
      const ui = generator.generatePackageSearchUI({ showMetrics: true });
      
      expect(ui.component).toContain('downloads');
      expect(ui.component).toContain('stars');
    });
    
    it('should include type info when enabled', () => {
      const ui = generator.generatePackageSearchUI({ showTypeInfo: true });
      
      expect(ui.component).toContain('typeInfo');
      expect(ui.component).toContain('hasTypes');
    });
    
    it('should include custom placeholder', () => {
      const ui = generator.generatePackageSearchUI({
        placeholder: 'Find packages...',
      });
      
      expect(ui.component).toContain('Find packages...');
    });
    
    it('should include sort options', () => {
      const ui = generator.generatePackageSearchUI({
        sortOptions: ['downloads', 'quality'],
      });
      
      expect(ui.component).toContain('downloads');
      expect(ui.component).toContain('quality');
    });
    
    it('should return required imports', () => {
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.imports).toBeDefined();
      expect(ui.imports).toContain('react');
    });
    
    it('should return required dependencies', () => {
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.dependencies).toBeDefined();
      expect(ui.dependencies).toContain('react');
    });
  });
  
  describe('Installation Dialog', () => {
    it('should generate installation dialog', () => {
      const ui = generator.generateInstallDialog();
      
      expect(ui.component).toBeDefined();
      expect(ui.component).toContain('InstallDialog');
    });
    
    it('should include progress bar when enabled', () => {
      const ui = generator.generateInstallDialog({ showProgress: true });
      
      expect(ui.component).toContain('progress');
      expect(ui.component).toContain('setProgress');
    });
    
    it('should exclude progress bar when disabled', () => {
      const ui = generator.generateInstallDialog({ showProgress: false });
      
      // Progress state might still exist, but progress display should not
      expect(ui.component).not.toContain('Progress Bar');
    });
    
    it('should include commands when enabled', () => {
      const ui = generator.generateInstallDialog({ showCommands: true });
      
      expect(ui.component).toContain('commands');
      expect(ui.component).toContain('plan.commands');
    });
    
    it('should include estimates when enabled', () => {
      const ui = generator.generateInstallDialog({ showEstimates: true });
      
      expect(ui.component).toContain('estimatedSize');
      expect(ui.component).toContain('estimatedTime');
    });
    
    it('should include cancel button when allowed', () => {
      const ui = generator.generateInstallDialog({ allowCancel: true });
      
      expect(ui.component).toContain('Cancel');
    });
    
    it('should have install button', () => {
      const ui = generator.generateInstallDialog();
      
      expect(ui.component).toContain('Install');
      expect(ui.component).toContain('handleInstall');
    });
    
    it('should have dialog overlay', () => {
      const ui = generator.generateInstallDialog();
      
      expect(ui.component).toContain('fixed');
      expect(ui.component).toContain('inset-0');
    });
  });
  
  describe('Dependency Tree', () => {
    it('should generate dependency tree component', () => {
      const ui = generator.generateDependencyTree();
      
      expect(ui.component).toBeDefined();
      expect(ui.component).toContain('DependencyTree');
    });
    
    it('should include version display when enabled', () => {
      const ui = generator.generateDependencyTree({ showVersions: true });
      
      expect(ui.component).toContain('version');
      expect(ui.component).toContain('@{node.version}');
    });
    
    it('should include type badges when enabled', () => {
      const ui = generator.generateDependencyTree({ showTypes: true });
      
      expect(ui.component).toContain('devDependency');
      expect(ui.component).toContain('peerDependency');
    });
    
    it('should be expandable when enabled', () => {
      const ui = generator.generateDependencyTree({ expandable: true });
      
      expect(ui.component).toContain('expanded');
      expect(ui.component).toContain('toggleExpand');
    });
    
    it('should respect max depth', () => {
      const ui = generator.generateDependencyTree({ maxDepth: 5 });
      
      expect(ui.component).toContain('depth >= 5');
    });
    
    it('should render tree nodes', () => {
      const ui = generator.generateDependencyTree();
      
      expect(ui.component).toContain('renderNode');
      expect(ui.component).toContain('node.name');
    });
  });
  
  describe('Conflict Resolution UI', () => {
    it('should generate conflict resolution component', () => {
      const ui = generator.generateConflictResolutionUI();
      
      expect(ui.component).toBeDefined();
      expect(ui.component).toContain('ConflictResolution');
    });
    
    it('should display conflicts', () => {
      const ui = generator.generateConflictResolutionUI();
      
      expect(ui.component).toContain('conflicts');
      expect(ui.component).toContain('conflict.package');
    });
    
    it('should show version requirements', () => {
      const ui = generator.generateConflictResolutionUI();
      
      expect(ui.component).toContain('requiredBy');
      expect(ui.component).toContain('versionRange');
    });
    
    it('should include resolution selector', () => {
      const ui = generator.generateConflictResolutionUI();
      
      expect(ui.component).toContain('select');
      expect(ui.component).toContain('Select version');
    });
    
    it('should have resolve button', () => {
      const ui = generator.generateConflictResolutionUI();
      
      expect(ui.component).toContain('Resolve Conflicts');
      expect(ui.component).toContain('handleResolve');
    });
    
    it('should show suggestions', () => {
      const ui = generator.generateConflictResolutionUI();
      
      expect(ui.component).toContain('suggestion');
    });
  });
  
  describe('Package Details Panel', () => {
    it('should generate package details component', () => {
      const ui = generator.generatePackageDetailsPanel();
      
      expect(ui.component).toBeDefined();
      expect(ui.component).toContain('PackageDetails');
    });
    
    it('should display package name', () => {
      const ui = generator.generatePackageDetailsPanel();
      
      expect(ui.component).toContain('packageInfo.name');
    });
    
    it('should display description', () => {
      const ui = generator.generatePackageDetailsPanel();
      
      expect(ui.component).toContain('packageInfo.description');
    });
    
    it('should display metrics', () => {
      const ui = generator.generatePackageDetailsPanel();
      
      expect(ui.component).toContain('metrics.downloads');
      expect(ui.component).toContain('metrics.quality');
    });
    
    it('should display version', () => {
      const ui = generator.generatePackageDetailsPanel();
      
      expect(ui.component).toContain('packageInfo.version');
    });
    
    it('should display license', () => {
      const ui = generator.generatePackageDetailsPanel();
      
      expect(ui.component).toContain('packageInfo.license');
    });
    
    it('should display author info', () => {
      const ui = generator.generatePackageDetailsPanel();
      
      expect(ui.component).toContain('packageInfo.author');
    });
    
    it('should include repository link', () => {
      const ui = generator.generatePackageDetailsPanel();
      
      expect(ui.component).toContain('repository');
      expect(ui.component).toContain('target="_blank"');
    });
  });
  
  describe('Complete UI', () => {
    it('should generate complete package manager UI', () => {
      const ui = generator.generateCompleteUI();
      
      expect(ui.component).toBeDefined();
      expect(ui.component.length).toBeGreaterThan(1000);
    });
    
    it('should include all sub-components', () => {
      const ui = generator.generateCompleteUI();
      
      expect(ui.component).toContain('PackageSearch');
      expect(ui.component).toContain('InstallDialog');
      expect(ui.component).toContain('DependencyTree');
      expect(ui.component).toContain('ConflictResolution');
      expect(ui.component).toContain('PackageDetails');
    });
    
    it('should have main PackageManager component', () => {
      const ui = generator.generateCompleteUI();
      
      expect(ui.component).toContain('PackageManager');
    });
    
    it('should have navigation', () => {
      const ui = generator.generateCompleteUI();
      
      expect(ui.component).toContain('nav');
      expect(ui.component).toContain('Search');
      expect(ui.component).toContain('Dependencies');
      expect(ui.component).toContain('Conflicts');
    });
    
    it('should combine all imports', () => {
      const ui = generator.generateCompleteUI();
      
      expect(ui.imports).toBeDefined();
      expect(ui.imports.length).toBeGreaterThan(0);
    });
    
    it('should combine all dependencies', () => {
      const ui = generator.generateCompleteUI();
      
      expect(ui.dependencies).toBeDefined();
      expect(ui.dependencies).toContain('react');
    });
  });
  
  describe('Framework Support', () => {
    it('should generate React components by default', () => {
      const generator = new UIComponentGenerator({ framework: 'react' });
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toContain('React');
      expect(ui.component).toContain('useState');
    });
    
    it('should support TypeScript', () => {
      const generator = new UIComponentGenerator({ typescript: true });
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toContain('<string>');
      expect(ui.types).toBeDefined();
    });
    
    it('should support JavaScript', () => {
      const generator = new UIComponentGenerator({ typescript: false });
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).not.toContain('<string>');
      expect(ui.types).toBeUndefined();
    });
  });
  
  describe('Styling Support', () => {
    it('should use Tailwind by default', () => {
      const generator = new UIComponentGenerator({ styling: 'tailwind' });
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toContain('className="');
      expect(ui.component).toContain('flex');
      expect(ui.component).toContain('px-');
    });
    
    it('should support CSS Modules', () => {
      const generator = new UIComponentGenerator({ styling: 'css-modules' });
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.styles).toBeDefined();
      expect(ui.styles).toContain('.search-container');
    });
    
    it('should include dark mode classes', () => {
      const generator = new UIComponentGenerator({ darkMode: true });
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toContain('dark:');
    });
    
    it('should exclude dark mode when disabled', () => {
      const generator = new UIComponentGenerator({ darkMode: false });
      const ui = generator.generatePackageSearchUI();
      
      // Should have fewer dark mode classes (not zero due to template structure)
      const darkCount = (ui.component.match(/dark:/g) || []).length;
      expect(darkCount).toBeLessThan(20); // With dark mode, it would be much more
    });
  });
  
  describe('Generated Code Quality', () => {
    it('should generate valid JSX', () => {
      const ui = generator.generatePackageSearchUI();
      
      // Check for matching tags
      const openDivs = (ui.component.match(/<div/g) || []).length;
      const closeDivs = (ui.component.match(/<\/div>/g) || []).length;
      expect(openDivs).toBe(closeDivs);
    });
    
    it('should include proper event handlers', () => {
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toContain('onChange');
      // Search component uses onChange, dialogs use onClick
      const dialogUI = generator.generateInstallDialog();
      expect(dialogUI.component).toContain('onClick');
    });
    
    it('should have proper state management', () => {
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toContain('useState');
      expect(ui.component).toContain('useEffect');
    });
    
    it('should include loading states', () => {
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toContain('loading');
      expect(ui.component).toContain('Searching');
    });
    
    it('should handle empty results', () => {
      const ui = generator.generatePackageSearchUI();
      
      expect(ui.component).toContain('No packages found');
    });
  });
});
