import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Header from '../../components/ui/Header';
import Footer from '../../components/ui/Footer';
import Button from '../../components/ui/Button';
import Icon from '../../components/AppIcon';
import { productApi } from '../../services/adminApi';

// Import components
import ProductGeneralInfo from './components/ProductGeneralInfo';
import ProductMediaManager from './components/ProductMediaManager';
import ProductPricing from './components/ProductPricing';
import ProductInventoryShipping from './components/ProductInventoryShipping';
import ProductVariantsManager from './components/ProductVariantsManager';
import ProductOrganization from './components/ProductOrganization';
import ProductSEO from './components/ProductSEO';
import ProductPublishStatus from './components/ProductPublishStatus';

const ProductCreationManagement = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const isEditing = Boolean(editId);

  // Form state
  const [productName, setProductName] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState([]);
  const [primaryImageIndex, setPrimaryImageIndex] = useState(0);
  const [price, setPrice] = useState(0);
  const [comparePrice, setComparePrice] = useState(0);
  const [currency, setCurrency] = useState('IRR');
  const [sku, setSku] = useState('');
  const [stock, setStock] = useState(0);
  const [trackInventory, setTrackInventory] = useState(true);
  const [weight, setWeight] = useState(0);
  const [dimensions, setDimensions] = useState({ length: 0, width: 0, height: 0 });
  const [variants, setVariants] = useState([]);
  const [attributes, setAttributes] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedCollections, setSelectedCollections] = useState([]);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [publishStatus, setPublishStatus] = useState('draft');
  const [scheduledDate, setScheduledDate] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [lastSaved, setLastSaved] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Load product data if editing
  useEffect(() => {
    if (isEditing && editId) {
      setLoading(true);
      // 🔌 Connect to API to load product
      productApi.getProduct(editId)
        .then((product) => {
          // Set form data from API response
          setProductName(product.name || '');
          setDescription(product.description || '');
          setImages(product.images || []);
          setPrimaryImageIndex(product.primaryImageIndex ?? 0);
          setPrice(product.price || 0);
          setComparePrice(product.comparePrice || 0);
          setCurrency(product.currency || 'IRR');
          setSku(product.sku || '');
          setStock(product.stock || 0);
          setTrackInventory(product.trackInventory || false);
          setWeight(product.weight || 0);
          setDimensions(product.dimensions || { length: 0, width: 0, height: 0 });
          setVariants(product.variants || []);
          setAttributes(product.attributes || []);
          setSelectedCategories(product.selectedCategories || []);
          setSelectedCollections(product.selectedCollections || []);
          setSeoTitle(product.seoTitle || '');
          setSeoDescription(product.seoDescription || '');
          setPublishStatus(product.publishStatus || 'draft');
          setScheduledDate(product.scheduledDate || '');
        })
        .catch((error) => {
          console.error('Failed to load product:', error);
          // Show error to the user
          alert('Failed to load product. Please try again.');
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [isEditing, editId]);

  // A key of the current form values. It restarts the auto-save timer on every
  // edit, so the timer never runs with a stale snapshot of the form.
  const imageSnapshotKeys = images.map((img, i) =>
    typeof img === 'string'
      ? `${i}:${img.length}:${img.slice(0, 32)}`
      : `${i}:${img?.id ?? ''}:${img?.url?.length ?? 0}`,
  );
  const autoSaveSnapshotKey = JSON.stringify({
    productName, description, images: imageSnapshotKeys, primaryImageIndex, price, comparePrice,
    currency, sku, stock, trackInventory, weight, dimensions, variants,
    attributes, selectedCategories, selectedCollections, seoTitle,
    seoDescription, publishStatus, scheduledDate,
  });

  // Auto-save functionality
  useEffect(() => {
    if (autoSaveEnabled && hasUnsavedChanges && !saving) {
      const autoSaveTimer = setTimeout(() => {
        handleAutoSave();
      }, 30000); // Auto-save every 30 seconds

      return () => clearTimeout(autoSaveTimer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUnsavedChanges, autoSaveEnabled, saving, autoSaveSnapshotKey]);

  // Mark as having unsaved changes when form data changes
  useEffect(() => {
    setHasUnsavedChanges(true);
  }, [
    productName, description, images, price, comparePrice, currency,
    sku, stock, trackInventory, weight, dimensions, variants, attributes,
    selectedCategories, selectedCollections, seoTitle, seoDescription,
    publishStatus, scheduledDate, primaryImageIndex
  ]);

  const handleAutoSave = async () => {
    if (!hasUnsavedChanges || !isEditing || !editId) return;

    try {
      setSaving(true);
      await productApi.updateProduct(editId, {
        name: productName,
        description,
        images,
        primaryImageIndex,
        price,
        comparePrice,
        currency,
        sku,
        stock,
        trackInventory,
        weight,
        dimensions,
        variants,
        attributes,
        selectedCategories,
        selectedCollections,
        seoTitle,
        seoDescription,
        publishStatus,
        scheduledDate
      });
      setLastSaved(new Date());
      setHasUnsavedChanges(false);
    } catch (error) {
      console.error('Auto-save failed:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);

      // Validate required fields
      if (!productName.trim()) {
        alert('Product name is required');
        return;
      }

      if (!sku.trim()) {
        alert('SKU is required');
        return;
      }

      if (price <= 0) {
        alert('Price must be greater than 0');
        return;
      }

      // Collect all form data
      const productData = {
        name: productName,
        description,
        images,
        primaryImageIndex,
        price,
        comparePrice,
        currency,
        sku,
        stock,
        trackInventory,
        weight,
        dimensions,
        variants,
        attributes,
        selectedCategories,
        selectedCollections,
        seoTitle,
        seoDescription,
        publishStatus,
        scheduledDate
      };

      if (isEditing && editId) {
        await productApi.updateProduct(editId, productData);
      } else {
        await productApi.createProduct(productData);
      }
      
      setLastSaved(new Date());
      setHasUnsavedChanges(false);

      // Redirect based on action
      if (publishStatus === 'published') {
        alert('Product published successfully!');
      } else if (publishStatus === 'scheduled') {
        alert('Product scheduled for publication!');
      } else {
        alert('Product saved as draft!');
      }

      // Navigate back to catalog
      navigate('/product-catalog-management');

    } catch (error) {
      console.error('Save failed:', error);
      alert('Failed to save product. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = () => {
    // In a real app, this would open a preview modal or new tab
    alert('Product preview functionality would be implemented here');
  };

  const handleCancel = () => {
    if (hasUnsavedChanges) {
      if (window.confirm('You have unsaved changes. Are you sure you want to leave?')) {
        navigate('/product-catalog-management');
      }
    } else {
      navigate('/product-catalog-management');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="flex items-center justify-center h-96">
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              <span className="text-text-secondary">Loading product...</span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      
      <main className="pt-16 flex-1 pb-8">
        {/* Page Header */}
        <div className="sticky top-16 z-50 border-b border-border bg-surface">
          <div className="px-8 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4 rtl:space-x-reverse">
                <Button
                  variant="ghost"
                  onClick={handleCancel}
                  className="p-2"
                >
                  <Icon name="ArrowLeft" size={20} />
                </Button>
                
                <div>
                  <h1 className="text-xl font-bold text-text-primary">
                    {isEditing ? 'Edit Product' : 'Create New Product'}
                  </h1>
                  <div className="flex items-center space-x-4 rtl:space-x-reverse text-sm text-text-secondary">
                    <span>
                      {isEditing ? `Editing: ${productName || 'Untitled Product'}` : 'New Product'}
                    </span>
                    {lastSaved && (
                      <span>
                        Last saved: {lastSaved.toLocaleTimeString()}
                      </span>
                    )}
                    {hasUnsavedChanges && (
                      <span className="text-warning">Unsaved changes</span>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="flex items-center space-x-2 rtl:space-x-reverse text-sm text-text-secondary">
                  <input
                    type="checkbox"
                    id="autoSave"
                    checked={autoSaveEnabled}
                    onChange={(e) => setAutoSaveEnabled(e.target.checked)}
                    className="w-4 h-4 text-primary bg-surface border-border rounded focus:ring-primary-500"
                  />
                  <label htmlFor="autoSave">Auto-save</label>
                </div>
                
                <Button
                  variant="secondary"
                  onClick={handlePreview}
                  className="hidden md:flex items-center space-x-2 rtl:space-x-reverse"
                >
                  <Icon name="Eye" size={16} />
                  <span>Preview</span>
                </Button>
                
                <Button
                  variant="primary"
                  onClick={handleSave}
                  disabled={saving}
                  loading={saving}
                  className="flex items-center space-x-2 rtl:space-x-reverse"
                >
                  <Icon name="Save" size={16} />
                  <span>
                    {publishStatus === 'published' ? 'Save & Publish' : publishStatus === 'scheduled' ? 'Save & Schedule' : 'Save Draft'}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-6xl mx-auto p-6 space-y-8">
          {/* Progress Indicator */}
          <div className="bg-surface rounded-lg border border-border p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-secondary">Product Creation Progress</span>
              <span className="text-text-primary">
                {[productName, sku, price > 0].filter(Boolean).length}/3 required fields completed
              </span>
            </div>
            <div className="mt-2 w-full bg-surface-700 rounded-full h-2">
              <div 
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ 
                  width: `${([productName, sku, price > 0].filter(Boolean).length / 3) * 100}%` 
                }}
              ></div>
            </div>
          </div>

          {/* Form Sections */}
          <ProductGeneralInfo
            productName={productName}
            onProductNameChange={setProductName}
            description={description}
            onDescriptionChange={setDescription}
          />

          <ProductMediaManager
            images={images}
            onImagesChange={setImages}
            primaryImageIndex={primaryImageIndex}
            onPrimaryImageChange={setPrimaryImageIndex}
          />

          <ProductPricing
            price={price}
            onPriceChange={setPrice}
            comparePrice={comparePrice}
            onComparePriceChange={setComparePrice}
            currency={currency}
            onCurrencyChange={setCurrency}
          />

          <ProductInventoryShipping
            sku={sku}
            onSkuChange={setSku}
            stock={stock}
            onStockChange={setStock}
            trackInventory={trackInventory}
            onTrackInventoryChange={setTrackInventory}
            weight={weight}
            onWeightChange={setWeight}
            dimensions={dimensions}
            onDimensionsChange={setDimensions}
          />

          <ProductVariantsManager
            variants={variants}
            onVariantsChange={setVariants}
            attributes={attributes}
            onAttributesChange={setAttributes}
          />

          <ProductOrganization
            selectedCategories={selectedCategories}
            onCategoriesChange={setSelectedCategories}
            selectedCollections={selectedCollections}
            onCollectionsChange={setSelectedCollections}
          />

          <ProductSEO
            seoTitle={seoTitle}
            onSeoTitleChange={setSeoTitle}
            seoDescription={seoDescription}
            onSeoDescriptionChange={setSeoDescription}
            productName={productName}
          />

          <ProductPublishStatus
            status={publishStatus}
            onStatusChange={setPublishStatus}
            scheduledDate={scheduledDate}
            onScheduledDateChange={setScheduledDate}
            onSave={handleSave}
            onPreview={handlePreview}
            isSaving={saving}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ProductCreationManagement;
