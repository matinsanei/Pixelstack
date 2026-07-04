import React from 'react';
import Input from '../../../components/ui/Input';
import Icon from '../../../components/AppIcon';

const ProductSEO = ({ 
  seoTitle, 
  onSeoTitleChange, 
  seoDescription, 
  onSeoDescriptionChange,
  productName
}) => {
  const maxTitleLength = 60;
  const maxDescriptionLength = 160;

  const generateSEOTitle = () => {
    if (productName) {
      const title = `${productName} - Premium Quality | Ghaem Plast`;
      onSeoTitleChange(title.substring(0, maxTitleLength));
    }
  };

  const generateSEODescription = () => {
    if (productName) {
      const description = `Discover premium ${productName} at Ghaem Plast. High-quality products with competitive prices and fast delivery. Shop now for the best deals!`;
      onSeoDescriptionChange(description.substring(0, maxDescriptionLength));
    }
  };

  const getTitleStatus = () => {
    const length = seoTitle?.length || 0;
    if (length === 0) return { color: 'text-text-muted', status: 'Empty' };
    if (length < 30) return { color: 'text-warning', status: 'Too Short' };
    if (length > maxTitleLength) return { color: 'text-error', status: 'Too Long' };
    return { color: 'text-success', status: 'Good' };
  };

  const getDescriptionStatus = () => {
    const length = seoDescription?.length || 0;
    if (length === 0) return { color: 'text-text-muted', status: 'Empty' };
    if (length < 120) return { color: 'text-warning', status: 'Too Short' };
    if (length > maxDescriptionLength) return { color: 'text-error', status: 'Too Long' };
    return { color: 'text-success', status: 'Good' };
  };

  const titleStatus = getTitleStatus();
  const descriptionStatus = getDescriptionStatus();

  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-6">
        <div className="w-8 h-8 bg-primary bg-opacity-20 rounded-lg flex items-center justify-center">
          <span className="text-sm font-bold text-primary">7</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-text-primary">SEO Optimization</h3>
          <p className="text-sm text-text-secondary">Optimize your product for search engines</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* SEO Title */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-text-secondary">
              SEO Title
            </label>
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <span className={`text-xs ${titleStatus.color}`}>
                {titleStatus.status}
              </span>
              <button
                onClick={generateSEOTitle}
                disabled={!productName}
                className="text-xs text-primary hover:text-primary-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Auto-generate
              </button>
            </div>
          </div>
          
          <Input
            type="text"
            value={seoTitle}
            onChange={(e) => onSeoTitleChange(e.target.value)}
            placeholder="Enter SEO-optimized title..."
            className="w-full"
            maxLength={maxTitleLength}
          />
          
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs text-text-muted">
              This title will appear in search engine results
            </p>
            <span className={`text-xs ${
              (seoTitle?.length || 0) > maxTitleLength ? 'text-error' : 'text-text-muted'
            }`}>
              {seoTitle?.length || 0}/{maxTitleLength}
            </span>
          </div>
        </div>

        {/* SEO Description */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-text-secondary">
              SEO Description (Meta Description)
            </label>
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <span className={`text-xs ${descriptionStatus.color}`}>
                {descriptionStatus.status}
              </span>
              <button
                onClick={generateSEODescription}
                disabled={!productName}
                className="text-xs text-primary hover:text-primary-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Auto-generate
              </button>
            </div>
          </div>
          
          <textarea
            value={seoDescription}
            onChange={(e) => onSeoDescriptionChange(e.target.value)}
            placeholder="Enter compelling description for search results..."
            rows={3}
            maxLength={maxDescriptionLength}
            className="w-full bg-surface-700 text-text-primary border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-vertical"
          />
          
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs text-text-muted">
              This description will appear under your title in search results
            </p>
            <span className={`text-xs ${
              (seoDescription?.length || 0) > maxDescriptionLength ? 'text-error' : 'text-text-muted'
            }`}>
              {seoDescription?.length || 0}/{maxDescriptionLength}
            </span>
          </div>
        </div>

        {/* Search Result Preview */}
        {(seoTitle || seoDescription) && (
          <div className="bg-surface-700 rounded-lg p-4">
            <h4 className="text-sm font-medium text-text-primary mb-3 flex items-center space-x-2 rtl:space-x-reverse">
              <Icon name="Search" size={16} />
              <span>Search Result Preview</span>
            </h4>
            
            <div className="bg-background rounded-lg p-4 border border-border">
              <div className="space-y-1">
                <h5 className="text-primary text-lg font-medium hover:underline cursor-pointer">
                  {seoTitle || productName || 'Product Title'}
                </h5>
                <div className="text-success text-sm">
                  https://ghaemplast.com/products/product-slug
                </div>
                <p className="text-text-secondary text-sm">
                  {seoDescription || 'Meta description will appear here...'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SEO Tips */}
        <div className="bg-surface-700 rounded-lg p-4">
          <h4 className="text-sm font-medium text-text-primary mb-2 flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Lightbulb" size={16} />
            <span>SEO Best Practices</span>
          </h4>
          <ul className="text-xs text-text-muted space-y-1">
            <li>• Include your primary keyword in the title, preferably at the beginning</li>
            <li>• Keep titles between 30-60 characters for optimal display</li>
            <li>• Write compelling meta descriptions that encourage clicks</li>
            <li>• Use action words and create urgency when appropriate</li>
            <li>• Include your brand name in the title for brand recognition</li>
            <li>• Avoid keyword stuffing - write for humans, not just search engines</li>
            <li>• Each product should have unique titles and descriptions</li>
          </ul>
        </div>

        {/* Keyword Suggestions */}
        <div className="bg-surface-700 rounded-lg p-4">
          <h4 className="text-sm font-medium text-text-primary mb-2">Suggested Keywords</h4>
          <div className="flex flex-wrap gap-2">
            {productName && [
              productName.toLowerCase(),
              `${productName.toLowerCase()} online`,
              `buy ${productName.toLowerCase()}`,
              `${productName.toLowerCase()} price`,
              `best ${productName.toLowerCase()}`,
              `${productName.toLowerCase()} review`
            ].map((keyword, index) => (
              <span
                key={index}
                className="px-2 py-1 bg-surface text-text-muted text-xs rounded cursor-pointer hover:bg-surface-600 hover:text-text-primary transition-colors duration-200"
                onClick={() => {
                  // In a real app, this would add the keyword to the SEO fields
                  console.log('Keyword clicked:', keyword);
                }}
              >
                {keyword}
              </span>
            ))}
          </div>
          <p className="text-xs text-text-muted mt-2">
            Click on keywords to add them to your SEO content
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProductSEO;