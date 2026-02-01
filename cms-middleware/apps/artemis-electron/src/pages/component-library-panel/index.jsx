import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarToggleSystem from '../../components/ui/SidebarToggleSystem';
import ModeTransitionController from '../../components/ui/ModeTransitionController';
import SearchAndFilters from './components/SearchAndFilters';
import CategorySection from './components/CategorySection';
import QuickActions from './components/QuickActions';
import ComponentPreview from './components/ComponentPreview';
import Icon from '../../components/AppIcon';
import Button from '../../components/ui/Button';

const ComponentLibraryPanel = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedComponent, setSelectedComponent] = useState(null);
  const [previewComponent, setPreviewComponent] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState({
    basic: true,
    forms: true,
    navigation: false,
    media: false,
    layout: false,
    advanced: false
  });
  const [filters, setFilters] = useState({
    category: 'all',
    complexity: 'all',
    sortBy: 'name',
    responsive: false,
    hasLogic: false,
    favorites: false
  });

  // Mock data for component categories
  const categories = [
  {
    id: 'basic',
    name: 'Basic Elements',
    type: 'basic',
    description: 'Essential UI building blocks',
    isNew: false
  },
  {
    id: 'forms',
    name: 'Form Controls',
    type: 'forms',
    description: 'Input fields and form elements',
    isNew: false
  },
  {
    id: 'navigation',
    name: 'Navigation',
    type: 'navigation',
    description: 'Menus, breadcrumbs, and navigation',
    isNew: false
  },
  {
    id: 'media',
    name: 'Media Elements',
    type: 'media',
    description: 'Images, videos, and galleries',
    isNew: true
  },
  {
    id: 'layout',
    name: 'Layout Components',
    type: 'layout',
    description: 'Containers, grids, and layouts',
    isNew: false
  },
  {
    id: 'advanced',
    name: 'Advanced Widgets',
    type: 'advanced',
    description: 'Complex interactive components',
    isNew: true
  }];


  // Mock data for components
  const mockComponents = {
    basic: [
    {
      id: 'btn-primary',
      name: 'Primary Button',
      description: 'Main action button with primary styling and hover effects',
      category: 'Basic Elements',
      complexity: 'basic',
      tags: ['button', 'action', 'primary'],
      preview: "https://images.unsplash.com/photo-1704030458999-d7245835997c",
      previewAlt: 'Blue primary button with rounded corners and shadow effect',
      responsive: true,
      hasLogic: true,
      isFavorite: true,
      usageCount: 45,
      lastUsed: '2 hours ago',
      icon: 'MousePointer'
    },
    {
      id: 'text-heading',
      name: 'Heading Text',
      description: 'Responsive heading component with multiple size variants',
      category: 'Basic Elements',
      complexity: 'basic',
      tags: ['text', 'heading', 'typography'],
      preview: "https://images.unsplash.com/photo-1610975883580-636ad1bc7979",
      previewAlt: 'Large bold heading text in dark color with clean typography',
      responsive: true,
      hasLogic: false,
      isFavorite: false,
      usageCount: 32,
      lastUsed: '1 day ago',
      icon: 'Type'
    },
    {
      id: 'card-basic',
      name: 'Basic Card',
      description: 'Simple card container with border and shadow for content organization',
      category: 'Basic Elements',
      complexity: 'basic',
      tags: ['card', 'container', 'layout'],
      preview: "https://images.unsplash.com/photo-1664735245477-25d862e46cf4",
      previewAlt: 'White card component with subtle border and drop shadow',
      responsive: true,
      hasLogic: false,
      isFavorite: true,
      usageCount: 28,
      lastUsed: '3 hours ago',
      icon: 'Square'
    }],

    forms: [
    {
      id: 'input-text',
      name: 'Text Input',
      description: 'Standard text input field with validation and error states',
      category: 'Form Controls',
      complexity: 'basic',
      tags: ['input', 'form', 'text'],
      preview: "https://images.unsplash.com/photo-1701055941933-9b5fb12027c2",
      previewAlt: 'Clean text input field with border and placeholder text',
      responsive: true,
      hasLogic: true,
      isFavorite: false,
      usageCount: 67,
      lastUsed: '30 minutes ago',
      icon: 'Edit3'
    },
    {
      id: 'select-dropdown',
      name: 'Select Dropdown',
      description: 'Customizable dropdown select with search and multi-select options',
      category: 'Form Controls',
      complexity: 'intermediate',
      tags: ['select', 'dropdown', 'form'],
      preview: "https://images.unsplash.com/photo-1706758418248-f47b4e459e04",
      previewAlt: 'Dropdown select component with arrow indicator and options list',
      responsive: true,
      hasLogic: true,
      isFavorite: true,
      usageCount: 23,
      lastUsed: '1 hour ago',
      icon: 'ChevronDown'
    }],

    navigation: [
    {
      id: 'nav-header',
      name: 'Header Navigation',
      description: 'Responsive navigation header with logo, menu items, and mobile toggle',
      category: 'Navigation',
      complexity: 'intermediate',
      tags: ['navigation', 'header', 'menu'],
      preview: "https://images.unsplash.com/photo-1517459759764-c47d959e5a48",
      previewAlt: 'Horizontal navigation bar with logo on left and menu items on right',
      responsive: true,
      hasLogic: true,
      isFavorite: false,
      usageCount: 15,
      lastUsed: '2 days ago',
      icon: 'Menu'
    }],

    media: [
    {
      id: 'image-gallery',
      name: 'Image Gallery',
      description: 'Responsive image gallery with lightbox and thumbnail navigation',
      category: 'Media Elements',
      complexity: 'advanced',
      tags: ['gallery', 'images', 'lightbox'],
      preview: "https://images.unsplash.com/photo-1652372668818-acaa57c4f7a9",
      previewAlt: 'Grid layout of thumbnail images with hover effects',
      responsive: true,
      hasLogic: true,
      isFavorite: true,
      usageCount: 8,
      lastUsed: '1 week ago',
      icon: 'Image'
    }],

    layout: [
    {
      id: 'grid-container',
      name: 'Grid Container',
      description: 'Flexible CSS Grid container with responsive breakpoints and gap controls',
      category: 'Layout Components',
      complexity: 'intermediate',
      tags: ['grid', 'layout', 'container'],
      preview: "https://images.unsplash.com/photo-1651281462302-3d40cce4572b",
      previewAlt: 'Grid layout showing multiple columns and rows with content blocks',
      responsive: true,
      hasLogic: false,
      isFavorite: false,
      usageCount: 19,
      lastUsed: '5 hours ago',
      icon: 'Layout'
    }],

    advanced: [
    {
      id: 'data-table',
      name: 'Data Table',
      description: 'Advanced data table with sorting, filtering, pagination, and export functionality',
      category: 'Advanced Widgets',
      complexity: 'advanced',
      tags: ['table', 'data', 'sorting', 'pagination'],
      preview: "https://images.unsplash.com/photo-1662404582748-ed6fb7643b97",
      previewAlt: 'Structured data table with headers, rows, and action buttons',
      responsive: true,
      hasLogic: true,
      isFavorite: false,
      usageCount: 12,
      lastUsed: '3 days ago',
      icon: 'Table'
    }]

  };

  // Recent and favorite components for quick actions
  const recentComponents = [
  mockComponents?.basic?.[0],
  mockComponents?.forms?.[0],
  mockComponents?.basic?.[2],
  mockComponents?.forms?.[1],
  mockComponents?.navigation?.[0]];


  const favoriteComponents = Object.values(mockComponents)?.flat()?.filter((component) => component?.isFavorite);

  // Filter and search logic
  const getFilteredComponents = (categoryComponents) => {
    return categoryComponents?.filter((component) => {
      // Search filter
      if (searchTerm) {
        const searchLower = searchTerm?.toLowerCase();
        const matchesSearch =
        component?.name?.toLowerCase()?.includes(searchLower) ||
        component?.description?.toLowerCase()?.includes(searchLower) ||
        component?.tags?.some((tag) => tag?.toLowerCase()?.includes(searchLower));

        if (!matchesSearch) return false;
      }

      // Complexity filter
      if (filters?.complexity !== 'all' && component?.complexity !== filters?.complexity) {
        return false;
      }

      // Responsive filter
      if (filters?.responsive && !component?.responsive) {
        return false;
      }

      // Logic filter
      if (filters?.hasLogic && !component?.hasLogic) {
        return false;
      }

      // Favorites filter
      if (filters?.favorites && !component?.isFavorite) {
        return false;
      }

      return true;
    });
  };

  const handleCategoryToggle = (categoryId, isExpanded) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [categoryId]: isExpanded
    }));
  };

  const handleComponentSelect = (component) => {
    setSelectedComponent(component);
    setPreviewComponent(component);
    setShowPreview(true);
  };

  const handleComponentDragStart = (component) => {
    console.log('Dragging component:', component);
  };

  const handleInsertComponent = (component) => {
    console.log('Inserting component:', component);
    // Here you would integrate with the main editor
    setShowPreview(false);
  };

  const handleAddToFavorites = (component) => {
    console.log('Adding to favorites:', component);
    // Update component favorite status
  };

  const handleCreateCustom = () => {
    console.log('Creating custom component');
  };

  const handleImportComponent = () => {
    console.log('Importing component');
  };

  const handleManageTemplates = () => {
    console.log('Managing templates');
  };

  const handleClearFilters = () => {
    setFilters({
      category: 'all',
      complexity: 'all',
      sortBy: 'name',
      responsive: false,
      hasLogic: false,
      favorites: false
    });
    setSearchTerm('');
  };

  const getTotalComponentCount = () => {
    return Object.values(mockComponents)?.flat()?.length;
  };

  const getFilteredComponentCount = () => {
    return Object.values(mockComponents)?.flat()?.filter((component) => {
      if (searchTerm) {
        const searchLower = searchTerm?.toLowerCase();
        const matchesSearch =
        component?.name?.toLowerCase()?.includes(searchLower) ||
        component?.description?.toLowerCase()?.includes(searchLower) ||
        component?.tags?.some((tag) => tag?.toLowerCase()?.includes(searchLower));

        if (!matchesSearch) return false;
      }

      if (filters?.complexity !== 'all' && component?.complexity !== filters?.complexity) {
        return false;
      }

      if (filters?.responsive && !component?.responsive) {
        return false;
      }

      if (filters?.hasLogic && !component?.hasLogic) {
        return false;
      }

      if (filters?.favorites && !component?.isFavorite) {
        return false;
      }

      return true;
    })?.length;
  };

  return (
    <div className="h-screen overflow-hidden bg-background flex flex-col">
      {/* Mode Transition Controller */}
      <ModeTransitionController
        currentMode="components"
        onModeChange={(mode) => console.log('Mode changed to:', mode)} />

      {/* Sidebar Toggle System */}
      <SidebarToggleSystem
        leftPanelVisible={true}
        rightPanelVisible={false}
        leftPanelContent="Component Library"
        rightPanelContent="Properties"
        onLeftPanelToggle={(visible) => console.log('Left panel toggled:', visible)}
        onRightPanelToggle={(visible) => console.log('Right panel toggled:', visible)} />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex w-full h-full">
          {/* Component Library Sidebar */}
          <div className="w-80 bg-workspace-surface border-r border-workspace-border flex flex-col h-full">
            {/* Quick Actions */}
            <QuickActions
              onCreateCustom={handleCreateCustom}
              onImportComponent={handleImportComponent}
              onManageTemplates={handleManageTemplates}
              recentComponents={recentComponents}
              favoriteComponents={favoriteComponents} />


            {/* Search and Filters */}
            <SearchAndFilters
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              filters={filters}
              onFiltersChange={setFilters}
              onClearAll={handleClearFilters}
              totalComponents={getTotalComponentCount()}
              filteredCount={getFilteredComponentCount()} />


            {/* Component Categories */}
            <div className="flex-1 overflow-y-auto">
              {categories?.map((category) => {
                const categoryComponents = mockComponents?.[category?.id] || [];
                const filteredComponents = getFilteredComponents(categoryComponents);

                // Hide empty categories when filtering
                if (filteredComponents?.length === 0 && (searchTerm || Object.values(filters)?.some((v) => v !== 'all' && v !== false && v !== ''))) {
                  return null;
                }

                return (
                  <CategorySection
                    key={category?.id}
                    category={category}
                    components={filteredComponents}
                    isExpanded={expandedCategories?.[category?.id]}
                    onToggle={handleCategoryToggle}
                    onComponentSelect={handleComponentSelect}
                    onComponentDragStart={handleComponentDragStart}
                    selectedComponent={selectedComponent}
                    searchTerm={searchTerm} />);


              })}
            </div>
          </div>

          {/* Main Canvas Area */}
          <div className="flex-1 bg-workspace-panel relative">
            {/* Canvas Placeholder */}
            <div className="h-full flex items-center justify-center">
              <div className="text-center max-w-md">
                <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Icon name="Package" size={32} className="text-primary" />
                </div>
                <h2 className="text-xl font-semibold text-foreground mb-2">
                  Component Library
                </h2>
                <p className="text-muted-foreground mb-6">
                  Browse and select components from the sidebar to build your website. 
                  Drag components directly onto the canvas or click to preview them.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Button
                    variant="default"
                    onClick={() => navigate('/main-visual-editor')}
                    iconName="Layout"
                    iconPosition="left"
                    iconSize={16}>

                    Open Visual Editor
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => navigate('/preview-mode')}
                    iconName="Eye"
                    iconPosition="left"
                    iconSize={16}>

                    Preview Mode
                  </Button>
                </div>
              </div>
            </div>

            {/* Drop Zone Indicator */}
            <div className="absolute inset-4 border-2 border-dashed border-primary/20 rounded-lg pointer-events-none opacity-0 transition-opacity duration-200" />
          </div>
        </div>
      </div>
      {/* Component Preview Modal */}
      <ComponentPreview
        component={previewComponent}
        visible={showPreview}
        onClose={() => setShowPreview(false)}
        onInsertComponent={handleInsertComponent}
        onAddToFavorites={handleAddToFavorites}
        onViewCode={(component) => console.log('View code for:', component)} />

    </div>);

};

export default ComponentLibraryPanel;