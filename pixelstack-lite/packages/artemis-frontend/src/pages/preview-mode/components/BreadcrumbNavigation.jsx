import React from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const BreadcrumbNavigation = ({
  currentPage = 'home',
  websiteStructure = {},
  onPageChange,
  className = ""
}) => {
  const navigate = useNavigate();

  // Mock website structure
  const mockWebsiteStructure = {
    home: {
      name: 'Home',
      path: '/',
      parent: null,
      children: ['about', 'services', 'contact']
    },
    about: {
      name: 'About Us',
      path: '/about',
      parent: 'home',
      children: ['team', 'history']
    },
    services: {
      name: 'Services',
      path: '/services',
      parent: 'home',
      children: ['web-design', 'development']
    },
    contact: {
      name: 'Contact',
      path: '/contact',
      parent: 'home',
      children: []
    },
    team: {
      name: 'Our Team',
      path: '/about/team',
      parent: 'about',
      children: []
    },
    history: {
      name: 'Company History',
      path: '/about/history',
      parent: 'about',
      children: []
    },
    'web-design': {
      name: 'Web Design',
      path: '/services/web-design',
      parent: 'services',
      children: []
    },
    development: {
      name: 'Development',
      path: '/services/development',
      parent: 'services',
      children: []
    }
  };

  const structure = { ...mockWebsiteStructure, ...websiteStructure };

  const buildBreadcrumbPath = (pageId) => {
    const path = [];
    let current = structure?.[pageId];

    while (current) {
      path?.unshift(current);
      current = current?.parent ? structure?.[current?.parent] : null;
    }

    return path;
  };

  const breadcrumbPath = buildBreadcrumbPath(currentPage);

  const handlePageNavigation = (pageId) => {
    if (onPageChange) {
      onPageChange(pageId);
    }
  };

  const handleBackToEditor = () => {
    navigate('/main-visual-editor');
  };

  return (
    <div className={`flex items-center justify-between p-4 bg-workspace-panel border-b border-workspace-border ${className}`}>
      {/* Breadcrumb Path */}
      <div className="flex items-center space-x-2">
        {/* Back to Editor */}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleBackToEditor}
          iconName="ArrowLeft"
          iconSize={16}
          className="h-8 px-2 mr-2"
          title="Back to Visual Editor"
        />

        {/* Website Root */}
        <div className="flex items-center space-x-1 text-sm">
          <Icon name="Globe" size={14} className="text-primary" />
          <span className="font-medium text-foreground">Website</span>
        </div>

        {/* Breadcrumb Items */}
        {breadcrumbPath?.map((page, index) => (
          <React.Fragment key={page?.path}>
            <Icon name="ChevronRight" size={14} className="text-muted-foreground" />
            <button
              onClick={() => handlePageNavigation(Object.keys(structure)?.find(key => structure?.[key] === page))}
              className={`
                px-2 py-1 rounded-md text-sm transition-colors
                ${index === breadcrumbPath?.length - 1
                  ? 'text-foreground font-medium bg-workspace-hover cursor-default'
                  : 'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
                }
              `}
              disabled={index === breadcrumbPath?.length - 1}
            >
              {page?.name}
            </button>
          </React.Fragment>
        ))}
      </div>
      {/* Page Actions */}
      <div className="flex items-center space-x-2">
        {/* Page Info */}
        <div className="text-sm text-muted-foreground">
          {structure?.[currentPage]?.path || '/'}
        </div>

        {/* Page Navigation */}
        <div className="flex items-center space-x-1">
          {/* Previous Page */}
          <Button
            variant="ghost"
            size="sm"
            iconName="ChevronLeft"
            iconSize={16}
            className="h-8 px-2"
            title="Previous page"
          />

          {/* Page Selector */}
          <select
            value={currentPage}
            onChange={(e) => handlePageNavigation(e?.target?.value)}
            className="px-3 py-1 text-sm border border-border rounded-md bg-workspace-surface min-w-32"
          >
            {Object.entries(structure)?.map(([id, page]) => (
              <option key={id} value={id}>
                {page?.name}
              </option>
            ))}
          </select>

          {/* Next Page */}
          <Button
            variant="ghost"
            size="sm"
            iconName="ChevronRight"
            iconSize={16}
            className="h-8 px-2"
            title="Next page"
          />
        </div>

        {/* Page Status */}
        <div className="flex items-center space-x-2 px-3 py-1 bg-workspace-surface border border-workspace-border rounded-md">
          <div className="w-2 h-2 bg-success rounded-full" />
          <span className="text-xs text-muted-foreground">Live Preview</span>
        </div>
      </div>
    </div>
  );
};

export default BreadcrumbNavigation;