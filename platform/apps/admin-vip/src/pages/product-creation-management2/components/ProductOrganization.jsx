import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Input from '../../../components/ui/Input';

const ProductOrganization = ({ 
  selectedCategories, 
  onCategoriesChange, 
  selectedCollections, 
  onCollectionsChange 
}) => {
  const [newCategory, setNewCategory] = useState('');
  const [newCollection, setNewCollection] = useState('');

  const [availableCategories, setAvailableCategories] = useState([
    { id: 'electronics', name: 'Electronics' },
    { id: 'clothing', name: 'Clothing' },
    { id: 'home-garden', name: 'Home & Garden' },
    { id: 'sports', name: 'Sports' },
    { id: 'books', name: 'Books' },
    { id: 'toys', name: 'Toys' },
    { id: 'beauty', name: 'Beauty' },
    { id: 'automotive', name: 'Automotive' }
  ]);

  const [availableCollections, setAvailableCollections] = useState([
    { id: 'summer-sale', name: 'Summer Sale 2024' },
    { id: 'new-arrivals', name: 'New Arrivals' },
    { id: 'bestsellers', name: 'Best Sellers' },
    { id: 'featured', name: 'Featured Products' },
    { id: 'clearance', name: 'Clearance' },
    { id: 'premium', name: 'Premium Collection' }
  ]);

  const toggleCategory = (categoryId) => {
    if (selectedCategories.includes(categoryId)) {
      onCategoriesChange(selectedCategories.filter(id => id !== categoryId));
    } else {
      onCategoriesChange([...selectedCategories, categoryId]);
    }
  };

  const toggleCollection = (collectionId) => {
    if (selectedCollections.includes(collectionId)) {
      onCollectionsChange(selectedCollections.filter(id => id !== collectionId));
    } else {
      onCollectionsChange([...selectedCollections, collectionId]);
    }
  };

  const addCustomCategory = () => {
    if (newCategory.trim()) {
      const customId = `custom-${Date.now()}`;
      const customCategory = { id: customId, name: newCategory.trim() };
      
      // In a real app, this would be sent to the backend
      setAvailableCategories(prev => [...prev, customCategory]);
      onCategoriesChange([...selectedCategories, customId]);
      setNewCategory('');
    }
  };

  const addCustomCollection = () => {
    if (newCollection.trim()) {
      const customId = `custom-${Date.now()}`;
      const customCollection = { id: customId, name: newCollection.trim() };
      
      // In a real app, this would be sent to the backend
      setAvailableCollections(prev => [...prev, customCollection]);
      onCollectionsChange([...selectedCollections, customId]);
      setNewCollection('');
    }
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-6">
        <div className="w-8 h-8 bg-accent bg-opacity-20 rounded-lg flex items-center justify-center">
          <span className="text-sm font-bold text-accent">6</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-text-primary">Organization</h3>
          <p className="text-sm text-text-secondary">Categorize and organize your product</p>
        </div>
      </div>

      <div className="space-y-8">
        {/* Categories Section */}
        <div>
          <h4 className="text-sm font-semibold text-text-primary mb-4">Categories</h4>
          <p className="text-xs text-text-muted mb-4">
            Select one or more categories that best describe your product
          </p>

          {/* Available Categories */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-4">
            {availableCategories.map((category) => (
              <button
                key={category.id}
                onClick={() => toggleCategory(category.id)}
                className={`p-3 rounded-lg border-2 transition-all duration-200 text-left ${
                  selectedCategories.includes(category.id)
                    ? 'border-primary bg-primary bg-opacity-10 text-primary' :'border-border bg-surface-700 text-text-secondary hover:border-border-medium hover:text-text-primary'
                }`}
              >
                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                    selectedCategories.includes(category.id)
                      ? 'border-primary bg-primary' :'border-border'
                  }`}>
                    {selectedCategories.includes(category.id) && (
                      <Icon name="Check" size={12} color="#FFFFFF" />
                    )}
                  </div>
                  <span className="text-sm font-medium">{category.name}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Add Custom Category */}
          <div className="bg-surface-700 rounded-lg p-4">
            <h5 className="text-sm font-medium text-text-primary mb-2">Add Custom Category</h5>
            <div className="flex space-x-2 rtl:space-x-reverse">
              <Input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Enter custom category name..."
                className="flex-1"
                onKeyPress={(e) => e.key === 'Enter' && addCustomCategory()}
              />
              <button
                onClick={addCustomCategory}
                disabled={!newCategory.trim()}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* Collections Section */}
        <div>
          <h4 className="text-sm font-semibold text-text-primary mb-4">Collections</h4>
          <p className="text-xs text-text-muted mb-4">
            Add your product to relevant collections for better organization and marketing
          </p>

          {/* Available Collections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
            {availableCollections.map((collection) => (
              <button
                key={collection.id}
                onClick={() => toggleCollection(collection.id)}
                className={`p-4 rounded-lg border-2 transition-all duration-200 text-left ${
                  selectedCollections.includes(collection.id)
                    ? 'border-accent bg-accent bg-opacity-10 text-accent' :'border-border bg-surface-700 text-text-secondary hover:border-border-medium hover:text-text-primary'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3 rtl:space-x-reverse">
                    <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                      selectedCollections.includes(collection.id)
                        ? 'border-accent bg-accent' :'border-border'
                    }`}>
                      {selectedCollections.includes(collection.id) && (
                        <Icon name="Check" size={14} color="#FFFFFF" />
                      )}
                    </div>
                    <span className="text-sm font-medium">{collection.name}</span>
                  </div>
                  <Icon name="Tag" size={16} color="currentColor" className="opacity-50" />
                </div>
              </button>
            ))}
          </div>

          {/* Add Custom Collection */}
          <div className="bg-surface-700 rounded-lg p-4">
            <h5 className="text-sm font-medium text-text-primary mb-2">Add Custom Collection</h5>
            <div className="flex space-x-2 rtl:space-x-reverse">
              <Input
                type="text"
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value)}
                placeholder="Enter custom collection name..."
                className="flex-1"
                onKeyPress={(e) => e.key === 'Enter' && addCustomCollection()}
              />
              <button
                onClick={addCustomCollection}
                disabled={!newCollection.trim()}
                className="px-4 py-2 bg-accent text-primary-foreground rounded-md hover:bg-accent-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* Selected Summary */}
        {(selectedCategories.length > 0 || selectedCollections.length > 0) && (
          <div className="bg-surface-700 rounded-lg p-4">
            <h5 className="text-sm font-medium text-text-primary mb-3">Organization Summary</h5>
            
            {selectedCategories.length > 0 && (
              <div className="mb-3">
                <span className="text-xs text-text-secondary">Categories: </span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedCategories.map((categoryId) => {
                    const category = availableCategories.find(c => c.id === categoryId);
                    return (
                      <span
                        key={categoryId}
                        className="px-2 py-1 bg-primary bg-opacity-20 text-primary text-xs rounded-full"
                      >
                        {category?.name}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedCollections.length > 0 && (
              <div>
                <span className="text-xs text-text-secondary">Collections: </span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedCollections.map((collectionId) => {
                    const collection = availableCollections.find(c => c.id === collectionId);
                    return (
                      <span
                        key={collectionId}
                        className="px-2 py-1 bg-accent bg-opacity-20 text-accent text-xs rounded-full"
                      >
                        {collection?.name}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductOrganization;