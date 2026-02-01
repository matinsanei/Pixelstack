import React, { useState, useEffect } from 'react';
import Icon from '../../../components/AppIcon';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';

const ProjectSearch = ({ onSearchResults, onItemSelect, className = "" }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchFilters, setSearchFilters] = useState({
    pages: true,
    components: true,
    assets: true,
    logic: true
  });

  const mockSearchData = [
    {
      id: 'home-page',
      name: 'Home Page',
      type: 'page',
      path: '/pages/home',
      icon: 'Home',
      lastModified: '2025-11-07T10:30:00Z',
      size: '45 KB',
      connections: 3
    },
    {
      id: 'header-component',
      name: 'Header Component',
      type: 'component',
      path: '/components/header',
      icon: 'Layout',
      lastModified: '2025-11-07T09:15:00Z',
      size: '12 KB',
      connections: 4
    },
    {
      id: 'hero-image',
      name: 'hero-background.jpg',
      type: 'asset',
      path: '/assets/images/hero-background.jpg',
      icon: 'Image',
      lastModified: '2025-11-06T16:45:00Z',
      size: '2.4 MB',
      connections: 1
    },
    {
      id: 'contact-form-logic',
      name: 'Contact Form Handler',
      type: 'logic',
      path: '/logic/contact-form',
      icon: 'Zap',
      lastModified: '2025-11-07T08:20:00Z',
      size: '8 KB',
      connections: 2
    },
    {
      id: 'navigation-component',
      name: 'Navigation Menu',
      type: 'component',
      path: '/components/navigation',
      icon: 'Menu',
      lastModified: '2025-11-07T11:00:00Z',
      size: '18 KB',
      connections: 6
    },
    {
      id: 'product-api',
      name: 'Product API Integration',
      type: 'logic',
      path: '/logic/product-api',
      icon: 'Database',
      lastModified: '2025-11-07T07:45:00Z',
      size: '15 KB',
      connections: 3
    }
  ];

  useEffect(() => {
    if (searchQuery?.trim()) {
      performSearch(searchQuery);
    } else {
      setSearchResults([]);
    }
  }, [searchQuery, searchFilters]);

  const performSearch = async (query) => {
    setIsSearching(true);
    
    // Simulate search delay
    await new Promise(resolve => setTimeout(resolve, 300));
    
    const filtered = mockSearchData?.filter(item => {
      const matchesQuery = item?.name?.toLowerCase()?.includes(query?.toLowerCase()) ||
                          item?.path?.toLowerCase()?.includes(query?.toLowerCase());
      const matchesFilter = searchFilters?.[item?.type] || searchFilters?.[`${item?.type}s`];
      
      return matchesQuery && matchesFilter;
    });

    setSearchResults(filtered);
    setIsSearching(false);
    
    if (onSearchResults) {
      onSearchResults(filtered);
    }
  };

  const handleItemClick = (item) => {
    if (onItemSelect) {
      onItemSelect(item);
    }
  };

  const toggleFilter = (filterKey) => {
    setSearchFilters(prev => ({
      ...prev,
      [filterKey]: !prev?.[filterKey]
    }));
  };

  const clearSearch = () => {
    setSearchQuery('');
    setSearchResults([]);
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'page': return 'FileText';
      case 'component': return 'Box';
      case 'asset': return 'Image';
      case 'logic': return 'Zap';
      default: return 'File';
    }
  };

  const getTypeColor = (type) => {
    switch (type) {
      case 'page': return 'text-blue-600';
      case 'component': return 'text-green-600';
      case 'asset': return 'text-purple-600';
      case 'logic': return 'text-orange-600';
      default: return 'text-muted-foreground';
    }
  };

  const highlightMatch = (text, query) => {
    if (!query?.trim()) return text;
    
    const regex = new RegExp(`(${query})`, 'gi');
    const parts = text?.split(regex);
    
    return parts?.map((part, index) => 
      regex?.test(part) ? (
        <mark key={index} className="bg-yellow-200 text-yellow-900 px-0.5 rounded">
          {part}
        </mark>
      ) : part
    );
  };

  return (
    <div className={`bg-workspace-surface border border-workspace-border rounded-lg ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-workspace-border">
        <div className="flex items-center space-x-2 mb-3">
          <Icon name="Search" size={16} className="text-primary" />
          <h3 className="text-sm font-medium text-foreground">Project Search</h3>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Input
            type="search"
            placeholder="Search files, components, pages..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e?.target?.value)}
            className="pr-8"
          />
          {searchQuery && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearSearch}
              iconName="X"
              iconSize={14}
              className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 p-0"
            />
          )}
        </div>

        {/* Search Filters */}
        <div className="flex items-center space-x-2 mt-3">
          <span className="text-xs text-muted-foreground">Filter:</span>
          {Object.entries(searchFilters)?.map(([key, enabled]) => (
            <Button
              key={key}
              variant={enabled ? "default" : "outline"}
              size="sm"
              onClick={() => toggleFilter(key)}
              className="h-6 px-2 text-xs capitalize"
            >
              {key}
            </Button>
          ))}
        </div>
      </div>
      {/* Search Results */}
      <div className="max-h-80 overflow-y-auto">
        {isSearching ? (
          <div className="flex items-center justify-center p-8">
            <div className="flex items-center space-x-2 text-muted-foreground">
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              <span className="text-sm">Searching...</span>
            </div>
          </div>
        ) : searchQuery && searchResults?.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <Icon name="SearchX" size={32} className="text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">No results found for "{searchQuery}"</p>
            <p className="text-xs text-muted-foreground mt-1">Try adjusting your search terms or filters</p>
          </div>
        ) : searchResults?.length > 0 ? (
          <div className="p-2">
            {searchResults?.map((item) => (
              <div
                key={item?.id}
                className="group flex items-center p-3 rounded-md hover:bg-workspace-hover cursor-pointer transition-colors"
                onClick={() => handleItemClick(item)}
              >
                <Icon 
                  name={getTypeIcon(item?.type)} 
                  size={16} 
                  className={`mr-3 ${getTypeColor(item?.type)}`} 
                />
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <h4 className="text-sm font-medium text-foreground truncate">
                      {highlightMatch(item?.name, searchQuery)}
                    </h4>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full bg-workspace-panel ${getTypeColor(item?.type)}`}>
                      {item?.type}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-1">
                    {highlightMatch(item?.path, searchQuery)}
                  </p>
                  <div className="flex items-center space-x-3 mt-1">
                    <span className="text-xs text-muted-foreground">{item?.size}</span>
                    <span className="text-xs text-muted-foreground">
                      {item?.connections} connection{item?.connections !== 1 ? 's' : ''}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(item.lastModified)?.toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="sm"
                    iconName="ExternalLink"
                    iconSize={12}
                    className="h-6 w-6 p-0"
                    title="Open in editor"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    iconName="MoreVertical"
                    iconSize={12}
                    className="h-6 w-6 p-0"
                    title="More options"
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <Icon name="Search" size={32} className="text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">Start typing to search your project</p>
            <p className="text-xs text-muted-foreground mt-1">Find pages, components, assets, and logic flows</p>
          </div>
        )}
      </div>
      {/* Search Stats */}
      {searchResults?.length > 0 && (
        <div className="p-3 border-t border-workspace-border bg-workspace-panel">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{searchResults?.length} result{searchResults?.length !== 1 ? 's' : ''} found</span>
            <span>Search took 0.3s</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectSearch;