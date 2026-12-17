import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Header from '../../components/ui/Header';
import Footer from '../../components/ui/Footer';
import Button from '../../components/ui/Button';
import Icon from '../../components/AppIcon';
import { useQuery, useMutation, gql } from '@apollo/client';

// Import components
import ProductGeneralInfo from './components/ProductGeneralInfo';
import ProductMediaManager from './components/ProductMediaManager';
import ProductPricing from './components/ProductPricing';
import ProductInventoryShipping from './components/ProductInventoryShipping';
import ProductMetadataManager from './components/ProductMetadataManager';
import ProductOrganization from './components/ProductOrganization';
import ProductSEO from './components/ProductSEO';
import ProductPublishStatus from './components/ProductPublishStatus';
import ProductTypeSelector from './components/ProductTypeSelector';

// --- GraphQL Queries ---
const GET_PRODUCT_DETAILS = gql`
  query GetProductDetails($id: ID!) {
    product(id: $id) {
      id
      name
      description
      category { id name }
      collections { id name }
      media { id url alt } 
      productType { 
        id 
        variantAttributes {
          id
          slug
          name
          choices(first: 10) {
            edges {
              node {
                id
                name
                slug
              }
            }
          }
        }
      }
      metadata { key value }
      variants {
        id
        sku
        trackInventory
        channelListings {
          price { amount currency }
          costPrice { amount currency }
          channel { id slug }
        }
        stocks { quantity warehouse { id } }
      }
      seoTitle
      seoDescription
      channelListings { 
        isPublished 
        channel { id slug }
      }
    }
  }
`;

const GET_PRODUCT_TYPES_QUERY = gql`
  query GetProductTypes {
    productTypes(first: 10) {
      edges {
        node {
          id
          name
          variantAttributes {
            id
            slug
            name
            choices(first: 10) {
              edges {
                node {
                  id
                  name
                  slug
                }
              }
            }
          }
        }
      }
    }
  }
`;

const GET_CATEGORIES = gql`
  query Categories {
    categories(first: 100) { edges { node { id name } } }
  }
`;
const GET_COLLECTIONS = gql`
  query Collections {
    collections(first: 100) { edges { node { id name } } }
  }
`;

const GET_CHANNELS_QUERY = gql`
  query Channels {
    channels {
      id
      name
      slug
    }
  }
`;

const GET_WAREHOUSES_QUERY = gql`
  query Warehouses {
    warehouses(first: 10) {
      edges {
        node {
          id
          name
        }
      }
    }
  }
`;


// --- GraphQL Mutations ---
const CREATE_PRODUCT_MUTATION = gql`
  mutation ProductCreate($input: ProductCreateInput!) {
    productCreate(input: $input) {
      product { id }
      errors { field message }
    }
  }
`;
const UPDATE_PRODUCT_MUTATION = gql`
  mutation ProductUpdate($id: ID!, $input: ProductInput!) {
    productUpdate(id: $id, input: $input) {
      product { id }
      errors { field message }
    }
  }
`;
const CREATE_PRODUCT_VARIANT_MUTATION = gql`
  mutation ProductVariantCreate($input: ProductVariantCreateInput!) {
    productVariantCreate(input: $input) {
      productVariant { id }
      errors { field message }
    }
  }
`;
const UPDATE_PRODUCT_VARIANT_MUTATION = gql`
    mutation ProductVariantUpdate($id: ID!, $input: ProductVariantInput!) {
        productVariantUpdate(id: $id, input: $input) {
            productVariant { id }
            errors { field message }
        }
    }
`;
const UPDATE_PRODUCT_STOCKS_MUTATION = gql`
  mutation ProductVariantStocksUpdate($variantId: ID!, $stocks: [StockInput!]!) {
    productVariantStocksUpdate(variantId: $variantId, stocks: $stocks) {
      errors { field message }
    }
  }
`;
const PRODUCT_VARIANT_CHANNEL_LISTING_UPDATE_MUTATION = gql`
  mutation ProductVariantChannelListingUpdate($id: ID!, $input: [ProductVariantChannelListingAddInput!]!) {
    productVariantChannelListingUpdate(id: $id, input: $input) {
      variant { id }
      errors { field message }
    }
  }
`;
const UPDATE_METADATA_MUTATION = gql`
  mutation UpdateMetadata($id: ID!, $input: [MetadataInput!]!) {
    updateMetadata(id: $id, input: $input) {
      item {
        ... on Product { id }
      }
      errors { field message }
    }
  }
`;
const PRODUCT_CHANNEL_LISTING_UPDATE_MUTATION = gql`
  mutation ProductChannelListingUpdate($id: ID!, $input: ProductChannelListingUpdateInput!) {
    productChannelListingUpdate(id: $id, input: $input) {
      product { id }
      errors { field message }
    }
  }
`;


const ProductCreationManagement = () => {
  const navigate = useNavigate();
  const { productId: editId } = useParams();
  const isEditing = Boolean(editId);
  
  const creationSteps = 3;
  const editingSteps = 7;
  const totalSteps = isEditing ? editingSteps : creationSteps;
  const [currentStep, setCurrentStep] = useState(1);
  const [createdVariantId, setCreatedVariantId] = useState(null);
  
  const [productName, setProductName] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState([]); 
  const [prices, setPrices] = useState({});
  const [sku, setSku] = useState('');
  const [trackInventory, setTrackInventory] = useState(true);
  const [stock, setStock] = useState(0);
  const [weight, setWeight] = useState(0);
  const [dimensions, setDimensions] = useState({ length: 0, width: 0, height: 0 });
  const [customMetadata, setCustomMetadata] = useState([{ key: '', value: '' }]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedCollections, setSelectedCollections] = useState([]);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [publishStatus, setPublishStatus] = useState(true);
  const [productTypeId, setProductTypeId] = useState(null);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState(null);
  
  const [saving, setSaving] = useState(false);

  const { loading, error, data: productData } = useQuery(GET_PRODUCT_DETAILS, {
    variables: { id: editId },
    skip: !isEditing,
  });
  const { data: productTypesData } = useQuery(GET_PRODUCT_TYPES_QUERY);
  const { data: categoriesData } = useQuery(GET_CATEGORIES);
  const { data: collectionsData } = useQuery(GET_COLLECTIONS);
  const { data: channelsData } = useQuery(GET_CHANNELS_QUERY);
  const { data: warehousesData } = useQuery(GET_WAREHOUSES_QUERY);

  const [createProduct] = useMutation(CREATE_PRODUCT_MUTATION);
  const [updateProduct] = useMutation(UPDATE_PRODUCT_MUTATION);
  const [createVariant] = useMutation(CREATE_PRODUCT_VARIANT_MUTATION);
  const [updateVariant] = useMutation(UPDATE_PRODUCT_VARIANT_MUTATION);
  const [updateStocks] = useMutation(UPDATE_PRODUCT_STOCKS_MUTATION);
  const [updateVariantPricing] = useMutation(PRODUCT_VARIANT_CHANNEL_LISTING_UPDATE_MUTATION);
  const [updateMetadata] = useMutation(UPDATE_METADATA_MUTATION);
  const [updateChannelListing] = useMutation(PRODUCT_CHANNEL_LISTING_UPDATE_MUTATION);

  // --- Start of moved variable declarations ---
  const availableProductTypes = productTypesData?.productTypes?.edges?.map(e => e.node) || [];
  const availableCategories = categoriesData?.categories?.edges?.map(e => e.node) || [];
  const availableCollections = collectionsData?.collections?.edges?.map(e => e.node) || [];
  const availableChannels = channelsData?.channels || [];
  const availableWarehouses = warehousesData?.warehouses?.edges?.map(e => e.node) || [];
  // --- End of moved variable declarations ---


  // Initialize prices based on available channels and existing product data
  useEffect(() => {
    if (channelsData?.channels && channelsData.channels.length > 0) {
      if (isEditing && productData?.product?.variants?.[0]?.channelListings) {
        const initialPrices = productData.product.variants?.[0]?.channelListings.reduce((acc, listing) => {
          if (listing.channel.id) {
            acc[listing.channel.id] = {
              price: listing.price?.amount || 0,
              costPrice: listing.costPrice?.amount || 0,
            };
          }
          return acc;
        }, {});
        setPrices(initialPrices);
      } else {
        const initialPrices = channelsData.channels.reduce((acc, channel) => {
          acc[channel.id] = { price: 0, costPrice: 0 };
          return acc;
        }, {});
        setPrices(initialPrices);
      }
    }
  }, [channelsData, isEditing, productData]);

  // Populate form fields for editing
  useEffect(() => {
    if (isEditing && productData?.product) {
      const p = productData.product;
      const v = p.variants?.[0] || {};
      const productListing = p.channelListings?.find(l => l.channel.slug === 'default-channel') || {};
      const stockInfo = v.stocks?.[0];
      
      let parsedDescription = '';
      if (p.description) {
          try {
              const descJson = JSON.parse(p.description);
              parsedDescription = descJson.content?.map(block => block.content?.map(inline => inline.text).join('') || '').join('\n') || '';
          } catch (e) {
              parsedDescription = p.description;
          }
      }

      setProductName(p.name || '');
      setDescription(parsedDescription);
      setImages(p.media || []); 
      setSku(v.sku || '');
      setTrackInventory(v.trackInventory ?? true);
      setStock(stockInfo?.quantity || 0);
      if (stockInfo?.warehouse?.id) {
          setSelectedWarehouseId(stockInfo.warehouse.id);
      }
      
      const metadata = p.metadata || [];
      const weightMeta = metadata.find(m => m.key === 'weight');
      const lengthMeta = metadata.find(m => m.key === 'length');
      const widthMeta = metadata.find(m => m.key === 'width');
      const heightMeta = metadata.find(m => m.key === 'height');
      
      setWeight(weightMeta ? parseFloat(weightMeta.value) : 0);
      setDimensions({
          length: lengthMeta ? parseFloat(lengthMeta.value) : 0,
          width: widthMeta ? parseFloat(widthMeta.value) : 0,
          height: heightMeta ? parseFloat(heightMeta.value) : 0,
      });

      const remainingMetadata = metadata.filter(m => !['weight', 'length', 'width', 'height'].includes(m.key));
      if (remainingMetadata.length > 0) {
        setCustomMetadata(remainingMetadata.map(({ key, value }) => ({ key, value })));
      } else {
        setCustomMetadata([{ key: '', value: '' }]);
      }

      setSelectedCategories(p.category ? [p.category.id] : []);
      setSelectedCollections((p.collections || []).map(c => c.id));
      setSeoTitle(p.seoTitle || '');
      setSeoDescription(p.seoDescription || '');
      setPublishStatus(productListing.isPublished);
      setProductTypeId(p.productType?.id);
    }
  }, [productData, isEditing]);

  // Set default product type for new product
  useEffect(() => {
    if (!isEditing && !productTypeId && productTypesData?.productTypes?.edges?.length > 0) {
      setProductTypeId(productTypesData.productTypes.edges[0].node.id);
    }
  }, [productTypesData, isEditing, productTypeId]);

  // Set default warehouse for new product if not already set
  useEffect(() => {
    if (warehousesData?.warehouses?.edges?.length > 0 && !selectedWarehouseId) {
      setSelectedWarehouseId(warehousesData.warehouses.edges[0].node.id);
    }
  }, [warehousesData, selectedWarehouseId]);

  // Handle Save (wrapped in useCallback for stable reference in useEffect)
  const handleSave = useCallback(async () => {
    if (saving) return;

    if (!isEditing && (!productName.trim() || !productTypeId)) {
        alert('Product Name and Type are required.');
        return;
    }
    // Stock can only be written to a warehouse. Saving while inventory
    // tracking is on without one would silently drop the stock value.
    if (isEditing && trackInventory && !selectedWarehouseId) {
        alert('Select a warehouse before saving stock, or turn inventory tracking off.');
        return;
    }
    setSaving(true);
    
    const descriptionJson = JSON.stringify({ type: 'doc', content: description.split('\n').map(line => ({ type: 'paragraph', content: [{ type: 'text', text: line }] })) });

    const shippingMetadata = [];
    if (weight > 0) shippingMetadata.push({ key: 'weight', value: weight.toString() });
    if (dimensions.length > 0) shippingMetadata.push({ key: 'length', value: dimensions.length.toString() });
    if (dimensions.width > 0) shippingMetadata.push({ key: 'width', value: dimensions.width.toString() });
    if (dimensions.height > 0) shippingMetadata.push({ key: 'height', value: dimensions.height.toString() });
    const filteredCustomMetadata = customMetadata.filter(m => m.key.trim() !== '' && m.value.trim() !== '');
    const fullMetadata = [...shippingMetadata, ...filteredCustomMetadata];

    const assertMutationOk = (res, key, label) => {
        const errs = res?.data?.[key]?.errors;
        if (Array.isArray(errs) && errs.length > 0) {
            throw new Error(`${label}: ${errs.map(e => e.message).filter(Boolean).join('; ') || 'Unknown error'}`);
        }
    };

    try {
        if (isEditing) {
            const productInput = {
              name: productName,
              description: descriptionJson,
              category: selectedCategories[0],
              collections: selectedCollections,
              seo: { title: seoTitle, description: seoDescription },
            };
            assertMutationOk(await updateProduct({ variables: { id: editId, input: productInput } }), 'productUpdate', 'Failed to update product');
            assertMutationOk(await updateMetadata({ variables: { id: editId, input: fullMetadata } }), 'updateMetadata', 'Failed to update metadata');
            
            const channelListingInput = {
                updateChannels: availableChannels.map(c => ({ channelId: c.id, isPublished: publishStatus }))
            };
            assertMutationOk(await updateChannelListing({ variables: { id: editId, input: channelListingInput } }), 'productChannelListingUpdate', 'Failed to update channel listing');

            const variantId = productData?.product?.variants?.[0]?.id || createdVariantId;
            
            if (!variantId) {
                const productType = productData?.product?.productType;
                if (!productType) {
                    throw new Error("Product type not found for creating a variant.");
                }

                const variantAttributesInput = productType.variantAttributes?.map(attr => ({
                    id: attr.id,
                    values: attr.choices?.edges?.map(val => val.node.id) || []
                })) || [];

                const createVariantInput = {
                    product: editId,
                    sku: sku,
                    attributes: variantAttributesInput,
                    trackInventory: trackInventory,
                    stocks: trackInventory && selectedWarehouseId ? [{ warehouse: selectedWarehouseId, quantity: parseInt(stock, 10) }] : [],
                };
                
                const variantResult = await createVariant({ variables: { input: createVariantInput } });
                const newVariantId = variantResult.data?.productVariantCreate?.productVariant?.id;
                
                if (!newVariantId) {
                    const errorMsg = variantResult.data?.productVariantCreate?.errors?.[0]?.message || "Unknown error";
                    throw new Error(`Failed to create product variant: ${errorMsg}`);
                }
                setCreatedVariantId(newVariantId);
                
                const pricingInput = Object.keys(prices).map(channelId => ({
                  channelId: channelId,
                  price: prices[channelId]?.price || 0,
                  costPrice: prices[channelId]?.costPrice || 0,
                }));
                assertMutationOk(
                  await updateVariantPricing({ variables: { id: newVariantId, input: pricingInput } }),
                  'productVariantChannelListingUpdate',
                  'Failed to update variant pricing'
                );

            } else {
                assertMutationOk(
                  await updateVariant({ variables: { id: variantId, input: { sku, trackInventory } } }),
                  'productVariantUpdate',
                  'Failed to update product variant'
                );
                if (trackInventory && selectedWarehouseId) {
                    const stockInput = [{ warehouse: selectedWarehouseId, quantity: parseInt(stock, 10) }];
                    assertMutationOk(
                      await updateStocks({ variables: { variantId: variantId, stocks: stockInput } }),
                      'productVariantStocksUpdate',
                      'Failed to update variant stocks'
                    );
                }
                const pricingInput = Object.keys(prices).map(channelId => ({
                  channelId: channelId,
                  price: prices[channelId]?.price || 0,
                  costPrice: prices[channelId]?.costPrice || 0,
                }));
                assertMutationOk(
                  await updateVariantPricing({ variables: { id: variantId, input: pricingInput } }),
                  'productVariantChannelListingUpdate',
                  'Failed to update variant pricing'
                );
            }
            alert('Product updated successfully!');
            navigate('/product-catalog-management');

        } else {
            const productInput = {
              name: productName,
              productType: productTypeId,
              description: descriptionJson,
              category: selectedCategories[0],
              collections: selectedCollections,
              seo: { title: seoTitle, description: seoDescription },
            };
            const productResult = await createProduct({ variables: { input: productInput } });
            const newProductId = productResult.data?.productCreate?.product?.id;
            
            if (!newProductId) {
              const errorMsg = productResult.data?.productCreate?.errors?.[0]?.message || "Unknown error";
              throw new Error(`Failed to create product shell: ${errorMsg}`);
            }

            alert('Product created successfully! Now you can add more details.');
            navigate(`/dashboard/products/${newProductId}/edit`);
        }
      
    } catch (err) {
      console.error('Save operation failed:', err);
      alert(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }, [
    saving, isEditing, productName, productTypeId, description, weight, dimensions, customMetadata,
    selectedCategories, selectedCollections, seoTitle, seoDescription, publishStatus,
    editId, productData, createdVariantId, sku, trackInventory, stock, selectedWarehouseId, prices, availableChannels,
    createProduct, updateProduct, updateMetadata, updateChannelListing,
    createVariant, updateVariant, updateStocks, updateVariantPricing, navigate
  ]);


  useEffect(() => {
    const handleKeyDown = (event) => {
        if (event.isComposing || event.keyCode === 229) return;
        const activeEl = document.activeElement;
        const tag = activeEl?.tagName;
        const inputType = tag === 'INPUT' ? (activeEl.getAttribute('type') || 'text').toLowerCase() : '';
        const isTextInput =
          tag === 'INPUT' &&
          !['file', 'checkbox', 'radio', 'button', 'submit', 'reset'].includes(inputType);
        const isInputFocused = isTextInput || tag === 'SELECT';
        if (event.key === 'Enter' && !saving && isInputFocused) {
            event.preventDefault(); 
            if (!isEditing && currentStep < totalSteps) { 
                setCurrentStep(prevStep => prevStep + 1);
            } else {
                handleSave();
            }
        }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
        document.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentStep, saving, totalSteps, isEditing, handleSave]);


  const handleCancel = () => navigate('/product-catalog-management');
  
  const handleNext = () => {
    setCurrentStep(prevStep => Math.min(prevStep + 1, totalSteps));
  };

  const handleBack = () => {
    setCurrentStep(prevStep => Math.max(prevStep - 1, 1));
  };

  if (loading || !channelsData || !warehousesData || (isEditing && !productData)) return <div className="p-8 text-center">Loading data...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Error loading product: {error.message}</div>;

  const renderStep = () => {
    if (!isEditing) {
        switch (currentStep) {
            case 1:
                return <ProductTypeSelector
                    productTypes={availableProductTypes}
                    selectedProductTypeId={productTypeId}
                    onProductTypeChange={setProductTypeId}
                />;
            case 2:
                return <ProductGeneralInfo
                    productName={productName}
                    onProductNameChange={setProductName}
                    description={description}
                    onDescriptionChange={setDescription}
                />;
            case 3:
                return <ProductOrganization
                    selectedCategories={selectedCategories}
                    onCategoriesChange={setSelectedCategories}
                    selectedCollections={selectedCollections}
                    onCollectionsChange={setSelectedCollections}
                    availableCategories={availableCategories}
                    availableCollections={availableCollections}
                />;
            default:
                return null;
        }
    } else {
        return (
            <>
                <ProductGeneralInfo productName={productName} onProductNameChange={setProductName} description={description} onDescriptionChange={setDescription} />
                <ProductMediaManager 
                    images={images} 
                    onImagesChange={setImages} 
                    productId={editId}
                />
                <ProductPricing 
                    prices={prices}
                    onPricesChange={setPrices}
                    availableChannels={availableChannels}
                />
                <ProductInventoryShipping
                    sku={sku}
                    onSkuChange={setSku}
                    trackInventory={trackInventory}
                    onTrackInventoryChange={setTrackInventory}
                    stock={stock}
                    onStockChange={setStock}
                    weight={weight}
                    onWeightChange={setWeight}
                    dimensions={dimensions}
                    onDimensionsChange={setDimensions}
                    availableWarehouses={availableWarehouses}
                    selectedWarehouseId={selectedWarehouseId}
                    onWarehouseChange={setSelectedWarehouseId}
                />
                <ProductOrganization selectedCategories={selectedCategories} onCategoriesChange={setSelectedCategories} selectedCollections={selectedCollections} onCollectionsChange={setSelectedCollections} availableCategories={availableCategories} availableCollections={availableCollections} />
                <ProductSEO seoTitle={seoTitle} onSeoTitleChange={setSeoTitle} seoDescription={seoDescription} onSeoDescriptionChange={setSeoDescription} productName={productName} />
                <ProductPublishStatus status={publishStatus} onStatusChange={setPublishStatus} />
                <ProductMetadataManager metadata={customMetadata} onMetadataChange={setCustomMetadata} />
            </>
        )
    }
  };


  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="pt-16 flex-1 pb-8">
        <div className="sticky top-16 z-50 border-b border-border bg-surface">
          <div className="px-8 py-4 flex items-center justify-between">
            <div className="flex items-center space-x-4 rtl:space-x-reverse">
              <Button variant="ghost" onClick={handleCancel} className="p-2">
                <Icon name="ArrowLeft" size={20} />
              </Button>
              <h1 className="text-xl font-bold text-text-primary">
                {isEditing ? `Edit Product: ${productName}` : 'Create New Product'}
              </h1>
            </div>
            {isEditing || currentStep === totalSteps ? (
              <Button variant="primary" onClick={handleSave} disabled={saving} loading={saving}>
                <Icon name="Save" size={16} />
                <span>{isEditing ? 'Save Changes' : 'Create Product'}</span>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="max-w-6xl mx-auto p-6 space-y-8">
          {renderStep()}
        </div>
        
        {!isEditing && (
            <div className="sticky bottom-0 z-50 border-t border-border bg-surface p-4 text-center">
                <div className="flex justify-center items-center space-x-4 rtl:space-x-reverse">
                    <Button 
                        variant="secondary"
                        onClick={handleBack} 
                        disabled={currentStep === 1 || saving}
                    >
                        <Icon name="ArrowLeft" size={16} />
                        <span>Previous</span>
                    </Button>
                    <span className="text-sm text-text-secondary">
                        Step {currentStep} of {totalSteps}
                    </span>
                    {currentStep < totalSteps ? (
                        <Button 
                            variant="primary"
                            onClick={handleNext}
                            disabled={saving}
                        >
                            <span>Next</span>
                            <Icon name="ArrowRight" size={16} />
                        </Button>
                    ) : (
                        <Button 
                            variant="primary"
                            onClick={handleSave}
                            disabled={saving}
                        >
                            <Icon name="Save" size={16} />
                            <span>Create Product</span>
                        </Button>
                    )}
                </div>
            </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default ProductCreationManagement;
