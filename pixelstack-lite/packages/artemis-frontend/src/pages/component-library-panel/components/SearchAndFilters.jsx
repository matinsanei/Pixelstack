import React, { useState, useRef, useEffect } from 'react';
import Icon from '../../../components/AppIcon';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import Select from '../../../components/ui/Select';

const SearchAndFilters = ({ 
  searchTerm, 
  onSearchChange, 
  filters, 
  onFiltersChange,
  onClearAll,
  totalComponents = 0,
  filteredCount = 0
}) => {
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [recentSearches, setRecentSearches] = useState([
    "button", "form", "navigation", "card", "modal"
  ]);
  const searchInputRef = useRef(null);

  const complexityOptions = [
    { value: 'all', label: 'All Complexity' },
    { value: 'basic', label: 'Basic' },
    { value: 'intermediate', label: 'Intermediate' },
    { value: 'advanced', label: 'Advanced' }
  ];

  const categoryOptions = [
    { value: 'all', label: 'All Categories' },
    { value: 'basic', label: 'Basic Elements' },
    { value: 'forms', label: 'Form Controls' },
    { value: 'navigation', label: 'Navigation' },
    { value: 'media', label: 'Media' },
    { value: 'layout', label: 'Layout' },
    { value: 'advanced', label: 'Advanced' }
  ];

  const sortOptions = [
    { value: 'name', label: 'Name A-Z' },
    { value: 'usage', label: 'Most Used' },
    { value: 'recent', label: 'Recently Added' },
    { value: 'complexity', label: 'Complexity' }
  ];

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e?.ctrlKey || e?.metaKey) && e?.key === 'k') {
        e?.preventDefault();
        searchInputRef?.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSearchChange = (e) => {
    const value = e?.target?.value;
    onSearchChange(value);
    
    // Add to recent searches if it's a meaningful search
    if (value?.length >= 3 && !recentSearches?.includes(value)) {
      setRecentSearches(prev => [value, ...prev?.slice(0, 4)]);
    }
  };

  const handleFilterChange = (key, value) => {
    onFiltersChange({
      ...filters,
      [key]: value
    });
  };

  const handleClearSearch = () => {
    onSearchChange('');
    searchInputRef?.current?.focus();
  };

  const handleRecentSearchClick = (term) => {
    onSearchChange(term);
    searchInputRef?.current?.focus();
  };

  const hasActiveFilters = Object.values(filters)?.some(value => 
    value !== 'all' && value !== '' && value !== null
  );

  return (
    <div className="border-b border-workspace-border bg-workspace-surface">
      {/* Search Bar */}
      <div className="p-4">
        <div className="relative">
          <Input
            ref={searchInputRef}
            type="search"
            placeholder="Search components... (Ctrl+K)"
            value={searchTerm}
            onChange={handleSearchChange}
            className="pl-10 pr-10"
          />
          <Icon 
            name="Search" 
            size={16} 
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" 
          />
          {searchTerm && (
            <button
              onClick={handleClearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <Icon name="X" size={16} />
            </button>
          )}
        </div>

        {/* Recent Searches */}
        {!searchTerm && recentSearches?.length > 0 && (
          <div className="mt-3">
            <p className="text-xs text-muted-foreground mb-2">Recent searches:</p>
            <div className="flex flex-wrap gap-1">
              {recentSearches?.map((term, index) => (
                <button
                  key={index}
                  onClick={() => handleRecentSearchClick(term)}
                  className="px-2 py-1 text-xs bg-workspace-panel text-muted-foreground rounded-md hover:bg-workspace-hover hover:text-foreground transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {/* Filter Controls */}
      <div className="px-4 pb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              iconName="Filter"
              iconPosition="left"
              iconSize={14}
            >
              Filters
              {hasActiveFilters && (
                <span className="ml-1 w-2 h-2 bg-primary rounded-full" />
              )}
            </Button>
            
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClearAll}
                iconName="X"
                iconSize={14}
                className="text-muted-foreground"
              >
                Clear
              </Button>
            )}
          </div>

          {/* Results Count */}
          <div className="text-xs text-muted-foreground">
            {searchTerm || hasActiveFilters ? (
              <span>{filteredCount} of {totalComponents} components</span>
            ) : (
              <span>{totalComponents} components</span>
            )}
          </div>
        </div>

        {/* Advanced Filters */}
        {showAdvancedFilters && (
          <div className="space-y-3 p-3 bg-workspace-panel rounded-lg animate-fade-in">
            <div className="grid grid-cols-1 gap-3">
              <Select
                label="Category"
                options={categoryOptions}
                value={filters?.category || 'all'}
                onChange={(value) => handleFilterChange('category', value)}
              />
              
              <Select
                label="Complexity"
                options={complexityOptions}
                value={filters?.complexity || 'all'}
                onChange={(value) => handleFilterChange('complexity', value)}
              />
              
              <Select
                label="Sort by"
                options={sortOptions}
                value={filters?.sortBy || 'name'}
                onChange={(value) => handleFilterChange('sortBy', value)}
              />
            </div>

            {/* Quick Filters */}
            <div className="pt-3 border-t border-workspace-border">
              <p className="text-xs text-muted-foreground mb-2">Quick filters:</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={filters?.responsive ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleFilterChange('responsive', !filters?.responsive)}
                  iconName="Smartphone"
                  iconPosition="left"
                  iconSize={14}
                >
                  Responsive
                </Button>
                <Button
                  variant={filters?.hasLogic ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleFilterChange('hasLogic', !filters?.hasLogic)}
                  iconName="Zap"
                  iconPosition="left"
                  iconSize={14}
                >
                  Interactive
                </Button>
                <Button
                  variant={filters?.favorites ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleFilterChange('favorites', !filters?.favorites)}
                  iconName="Star"
                  iconPosition="left"
                  iconSize={14}
                >
                  Favorites
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchAndFilters;