import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Input from '../../../components/ui/Input';
import { useMutation, gql } from '@apollo/client';

const CREATE_CATEGORY = gql`
  mutation CategoryCreate($input: CategoryInput!) {
    categoryCreate(input: $input) {
      category {
        id
        name
      }
      errors {
        field
        message
      }
    }
  }
`;
const CREATE_COLLECTION = gql`
  mutation CollectionCreate($input: CollectionCreateInput!) {
    collectionCreate(input: $input) {
      collection {
        id
        name
      }
      errors {
        field
        message
      }
    }
  }
`;

const ProductOrganization = ({ 
  selectedCategories, 
  onCategoriesChange, 
  selectedCollections, 
  onCollectionsChange,
  availableCategories = [],
  availableCollections = []
}) => {
  // جستجو و محدودیت نمایش
  const [categorySearch, setCategorySearch] = useState('');
  const [collectionSearch, setCollectionSearch] = useState('');
  const CATEGORY_LIMIT = 12;
  const COLLECTION_LIMIT = 8;
  // افزودن واقعی کتگوری و کالکشن به Saleor
  const [newCategory, setNewCategory] = useState('');
  const [newCollection, setNewCollection] = useState('');
  const [createCategory] = useMutation(CREATE_CATEGORY);
  const [createCollection] = useMutation(CREATE_COLLECTION);

  const addCustomCategory = async () => {
    if (newCategory.trim()) {
      try {
        const res = await createCategory({ variables: { input: { name: newCategory.trim() } } });
        const cat = res.data?.categoryCreate?.category;
        if (cat) {
          setNewCategory('');
          setCategorySearch('');
          onCategoriesChange([...selectedCategories, cat.id]);
        } else {
          alert(res.data?.categoryCreate?.errors?.map(e => e.message).join('\n') || 'خطا در ساخت کتگوری');
        }
      } catch (err) {
        alert('خطا در ارتباط با سرور');
      }
    }
  };

  const addCustomCollection = async () => {
    if (newCollection.trim()) {
      try {
        const res = await createCollection({ variables: { input: { name: newCollection.trim() } } });
        const col = res.data?.collectionCreate?.collection;
        if (col) {
          setNewCollection('');
          setCollectionSearch('');
          onCollectionsChange([...selectedCollections, col.id]);
        } else {
          alert(res.data?.collectionCreate?.errors?.map(e => e.message).join('\n') || 'خطا در ساخت کالکشن');
        }
      } catch (err) {
        alert('خطا در ارتباط با سرور');
      }
    }
  };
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

          {/* Search & Available Categories */}
          <Input
            type="text"
            value={categorySearch}
            onChange={e => setCategorySearch(e.target.value)}
            placeholder="جستجو در کتگوری‌ها..."
            className="mb-3"
          />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-4">
            {availableCategories
              .filter(cat => cat.name.toLowerCase().includes(categorySearch.toLowerCase()))
              .slice(0, CATEGORY_LIMIT)
              .map((category) => (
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
          {availableCategories.filter(cat => cat.name.toLowerCase().includes(categorySearch.toLowerCase())).length > CATEGORY_LIMIT && (
            <div className="text-xs text-text-muted mb-2">نمایش {CATEGORY_LIMIT} مورد اول از {availableCategories.filter(cat => cat.name.toLowerCase().includes(categorySearch.toLowerCase())).length} نتیجه</div>
          )}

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

          {/* Search & Available Collections */}
          <Input
            type="text"
            value={collectionSearch}
            onChange={e => setCollectionSearch(e.target.value)}
            placeholder="جستجو در کالکشن‌ها..."
            className="mb-3"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
            {availableCollections
              .filter(col => col.name.toLowerCase().includes(collectionSearch.toLowerCase()))
              .slice(0, COLLECTION_LIMIT)
              .map((collection) => (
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
          {availableCollections.filter(col => col.name.toLowerCase().includes(collectionSearch.toLowerCase())).length > COLLECTION_LIMIT && (
            <div className="text-xs text-text-muted mb-2">نمایش {COLLECTION_LIMIT} مورد اول از {availableCollections.filter(col => col.name.toLowerCase().includes(collectionSearch.toLowerCase())).length} نتیجه</div>
          )}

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