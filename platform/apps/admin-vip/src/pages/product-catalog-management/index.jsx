import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, gql } from '@apollo/client';
import Header from '../../components/ui/Header';
import Footer from '../../components/ui/Footer';
import Button from '../../components/ui/Button';
import ProductDataGrid from './components/ProductDataGrid';
import ProductSearchFilters from './components/ProductSearchFilters';
import CategoryTree from './components/CategoryTree';
import Icon from '../../components/AppIcon';
import useDebounce from '../../../hooks/useDebounce';

// =================================================================
// GraphQL Queries & Mutations
// =================================================================

const PRODUCTS_QUERY = gql`
  query Products($first: Int, $sortBy: ProductOrder, $filter: ProductFilterInput, $channel: String) {
    products(first: $first, sortBy: $sortBy, filter: $filter, channel: $channel) {
      totalCount
      edges {
        node {
          id
          name
          slug
          category { id name }
          media { url }
          channelListings {
            channel { slug }
            isPublished
          }
          variants {
            id
            sku
            stocks { quantity }
            pricing {
              price { gross { amount currency } }
            }
          }
        }
      }
    }
  }
`;

// --- New Query to fetch the category tree ---
const GET_CATEGORIES_QUERY = gql`
  query GetCategories {
    categories(first: 100, level: 0) {
      edges {
        node {
          id
          name
          children(first: 100) {
            edges {
              node {
                id
                name
              }
            }
          }
        }
      }
    }
  }
`;

const BULK_PUBLISH_MUTATION = gql`
  mutation ProductBulkPublish($ids: [ID!]!, $isPublished: Boolean!) {
    productBulkPublish(ids: $ids, isPublished: $isPublished) {
      errors { field message }
    }
  }
`;

const BULK_DELETE_MUTATION = gql`
  mutation ProductBulkDelete($ids: [ID!]!) {
    productBulkDelete(ids: $ids) {
      errors { field message }
    }
  }
`;

// =================================================================
// Main Component
// =================================================================
const ProductCatalogManagement = () => {
  const navigate = useNavigate();
  const channelSlug = 'default-channel';

  // State management
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [searchInput, setSearchInput] = useState(''); 
  const debouncedSearchQuery = useDebounce(searchInput, 500); 
  const [selectedCategory, setSelectedCategory] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortConfig, setSortConfig] = useState({ field: 'NAME', direction: 'ASC' });

  // GraphQL Data Fetching
  const { data, loading, error, refetch } = useQuery(PRODUCTS_QUERY, {
    variables: {
      first: 100,
      sortBy: { field: sortConfig.field, direction: sortConfig.direction },
      channel: channelSlug,
      filter: {
        search: debouncedSearchQuery, 
        categories: selectedCategory ? [selectedCategory] : undefined,
        stockAvailability: stockFilter ? stockFilter.toUpperCase() : undefined,
        isPublished: statusFilter ? statusFilter === 'published' : undefined,
      },
    },
    fetchPolicy: 'network-only',
  });

  // Fetch categories separately
  const { data: categoriesData, loading: categoriesLoading } = useQuery(GET_CATEGORIES_QUERY);

  // GraphQL Mutations
  const [bulkPublish] = useMutation(BULK_PUBLISH_MUTATION);
  const [bulkDelete] = useMutation(BULK_DELETE_MUTATION);

  // Process data with useMemo for performance
  const allProducts = useMemo(() => {
    return data?.products?.edges?.map(edge => {
      const variant = edge.node.variants?.[0] || {};
      const stock = variant.stocks?.reduce((sum, s) => sum + s.quantity, 0) ?? null;
      return {
        id: edge.node.id,
        name: edge.node.name,
        sku: variant.sku || 'N/A',
        price: variant.pricing?.price?.gross?.amount ?? 0,
        stock,
        image: edge.node.media?.[0]?.url,
        categoryId: edge.node.category?.id, // Use ID for reliable counting
        category: edge.node.category?.name || 'Uncategorized',
        status: edge.node.channelListings?.find(l => l.channel.slug === channelSlug)?.isPublished ? 'published' : 'draft',
      };
    }) || [];
  }, [data]);

  // --- New logic to build the real category tree with counts ---
  const categoryTreeWithCounts = useMemo(() => {
    if (!categoriesData?.categories?.edges) return [];

    // 1. Calculate counts for each category ID
    const counts = allProducts.reduce((acc, product) => {
      if (product.categoryId) {
        acc[product.categoryId] = (acc[product.categoryId] || 0) + 1;
      }
      return acc;
    }, {});

    // 2. Build the tree structure and inject the counts
    const buildTree = (edges) => {
      if (!edges) return [];
      return edges.map(edge => {
        const node = edge.node;
        const children = buildTree(node.children?.edges);
        // Sum counts of children to get parent count
        const childrenCount = children.reduce((sum, child) => sum + child.count, 0);
        return {
          id: node.id,
          name: node.name,
          count: (counts[node.id] || 0) + childrenCount,
          children: children,
        };
      });
    };

    return buildTree(categoriesData.categories.edges);
  }, [categoriesData, allProducts]);


  // Event handlers
  const handleProductEdit = (productId) => navigate(`/dashboard/products/${productId}`);
  const handleAddProduct = () => navigate('/dashboard/products/add');

  const handleBulkAction = async (action, targetIds = selectedProducts) => {
    if (!targetIds || targetIds.length === 0) return;
    try {
      if (action === 'publish' || action === 'unpublish') {
        const res = await bulkPublish({ variables: { ids: targetIds, isPublished: action === 'publish' } });
        const errs = res?.data?.productBulkPublish?.errors;
        if (errs?.length) throw new Error(errs.map((e) => e.message).join(', '));
      } else if (action === 'delete') {
        if (!window.confirm(`Are you sure you want to delete ${targetIds.length} product(s)?`)) {
          return;
        }
        const res = await bulkDelete({ variables: { ids: targetIds } });
        const errs = res?.data?.productBulkDelete?.errors;
        if (errs?.length) throw new Error(errs.map((e) => e.message).join(', '));
      }
      setSelectedProducts([]);
      refetch();
    } catch (err) {
      console.error(`Error during bulk ${action}:`, err);
      alert(`An error occurred: ${err.message}`);
    }
  };
  
  const handleProductDelete = async (productId) => {
    await handleBulkAction('delete', [productId]);
  };

  const handleClearFilters = () => {
    setSearchInput(''); 
    setSelectedCategory('');
    setStockFilter('');
    setStatusFilter('');
  };

  const handleExport = () => {
    console.log('Exporting products...', allProducts);
    alert('Export functionality would be implemented here');
  };

  if (error) {
    return <div>Error loading data: {error.message}</div>;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="pt-16 flex-1 pb-8">
        <div className="border-b border-border bg-surface">
          <div className="px-8 py-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-text-primary mb-2">Product Catalog Management</h1>
              <p className="text-text-secondary">Manage your product inventory, pricing, and publication status</p>
            </div>
            <Button variant="primary" onClick={handleAddProduct} className="flex items-center space-x-2">
              <Icon name="Plus" size={16} />
              <span>Add New Product</span>
            </Button>
          </div>
        </div>
        <div className="p-6 space-y-6">
          <ProductSearchFilters
            searchQuery={searchInput} 
            onSearchChange={setSearchInput}
            selectedCategory={selectedCategory} onCategoryChange={setSelectedCategory}
            stockFilter={stockFilter} onStockFilterChange={setStockFilter}
            statusFilter={statusFilter} onStatusFilterChange={setStatusFilter}
            onClearFilters={handleClearFilters} onExport={handleExport}
          />
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
            <div className="xl:col-span-1">
              <div className="sticky top-24">
                <CategoryTree
                  isLoading={categoriesLoading}
                  categories={categoryTreeWithCounts} // Pass the real tree
                  totalProductCount={data?.products?.totalCount || 0} // Pass the real total count
                  selectedCategory={selectedCategory}
                  onCategorySelect={setSelectedCategory}
                />
              </div>
            </div>
            <div className="xl:col-span-3">
              <ProductDataGrid
                loading={loading}
                products={allProducts}
                selectedProducts={selectedProducts}
                onProductSelect={setSelectedProducts}
                onProductEdit={handleProductEdit}
                onProductDelete={handleProductDelete}
                onBulkAction={handleBulkAction}
                sortConfig={sortConfig}
                onSort={setSortConfig}
              />
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ProductCatalogManagement;
