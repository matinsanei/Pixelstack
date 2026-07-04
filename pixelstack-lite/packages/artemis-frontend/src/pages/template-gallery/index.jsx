import React, { useState, useMemo } from 'react';
import { Search, Grid, List, ArrowRight, Sparkles } from 'lucide-react';
import { templateManager } from '@artemis/codegen/templates';
import TemplatePreviewModal from './TemplatePreviewModal';
import { useNavigate } from 'react-router-dom';

/**
 * Template Gallery Component
 * Displays all available premium templates with search and filtering
 */
const TemplateGallery = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const allTemplates = useMemo(() => templateManager.getAllTemplates(), []);
  const categories = useMemo(() => ['All', ...templateManager.getCategories()], []);

  // Filter templates based on search and category
  const filteredTemplates = useMemo(() => {
    let templates = allTemplates;

    // Filter by category
    if (selectedCategory !== 'All') {
      templates = templates.filter(t => t.category === selectedCategory);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      templates = templateManager.searchTemplates(searchQuery);
    }

    return templates;
  }, [allTemplates, selectedCategory, searchQuery]);

  const handleTemplateSelect = (template) => {
    setPreviewTemplate(template);
    setIsPreviewOpen(true);
  };

  const handleUseTemplate = (template) => {
    // Import template into editor
    // This would create a new project from template
    console.log('Using template:', template.id);
    
    // Navigate to editor with template data
    navigate('/editor', { state: { template } });
  };

  return (
    <>
      <div className="h-full flex flex-col bg-white">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                <Sparkles size={20} className="text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Template Gallery</h2>
                <p className="text-sm text-gray-600">Choose from our premium collection</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-blue-100 text-blue-600'
                    : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                <Grid size={20} />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'list'
                    ? 'bg-blue-100 text-blue-600'
                    : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                <List size={20} />
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Category Filters */}
          <div className="flex gap-2 flex-wrap">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  selectedCategory === category
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Templates Grid/List */}
        <div className="flex-1 overflow-y-auto p-6">
          {filteredTemplates.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400">
              <p className="text-lg mb-2">No templates found</p>
              <p className="text-sm">Try adjusting your search or filters</p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredTemplates.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  onSelect={handleTemplateSelect}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTemplates.map((template) => (
                <TemplateListItem
                  key={template.id}
                  template={template}
                  onSelect={handleTemplateSelect}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Template Preview Modal */}
      <TemplatePreviewModal
        templateId={previewTemplate?.id}
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        onUseTemplate={handleUseTemplate}
      />
    </>
  );
};

/**
 * Template Card Component (Grid View)
 */
const TemplateCard = ({ template, onSelect }) => {
  return (
    <div
      className="group bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-xl transition-all cursor-pointer"
      onClick={() => onSelect(template)}
    >
      {/* Thumbnail */}
      <div className="aspect-video bg-gradient-to-br from-blue-50 to-purple-50 flex items-center justify-center relative overflow-hidden">
        <div className="text-6xl opacity-30 group-hover:opacity-50 transition-opacity">
          {template.category === 'Landing' && '🚀'}
          {template.category === 'Portfolio' && '🎨'}
          {template.category === 'Dashboard' && '📊'}
        </div>
        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-10 transition-all flex items-center justify-center">
          <button className="px-4 py-2 bg-white text-gray-900 rounded-lg font-medium opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all">
            Use Template
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">{template.name}</h3>
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{template.description}</p>

        {/* Tags */}
        <div className="flex gap-2 flex-wrap">
          {template.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs font-medium"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * Template List Item Component (List View)
 */
const TemplateListItem = ({ template, onSelect }) => {
  return (
    <div
      className="group flex items-center gap-4 p-4 bg-white border border-gray-200 rounded-xl hover:shadow-lg transition-all cursor-pointer"
      onClick={() => onSelect(template)}
    >
      {/* Thumbnail */}
      <div className="w-32 h-24 bg-gradient-to-br from-blue-50 to-purple-50 rounded-lg flex items-center justify-center flex-shrink-0">
        <div className="text-4xl opacity-30">
          {template.category === 'Landing' && '🚀'}
          {template.category === 'Portfolio' && '🎨'}
          {template.category === 'Dashboard' && '📊'}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between mb-2">
          <h3 className="text-lg font-semibold text-gray-900">{template.name}</h3>
          <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
            {template.category}
          </span>
        </div>
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{template.description}</p>
        <div className="flex items-center gap-2">
          {template.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs font-medium"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Action */}
      <div className="flex-shrink-0">
        <button className="p-2 rounded-lg bg-gray-100 group-hover:bg-blue-600 text-gray-600 group-hover:text-white transition-all">
          <ArrowRight size={20} />
        </button>
      </div>
    </div>
  );
};

export default TemplateGallery;
