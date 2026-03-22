import { NextRequest, NextResponse } from 'next/server';

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface ProductAttribute {
  key: string;
  label: string;
  value: string | number | boolean | null;
  type: 'text' | 'number' | 'boolean' | 'price' | 'rating' | 'list';
  category?: string;
}

interface Product {
  id: string;
  name: string;
  slug: string;
  image?: string;
  price?: number;
  originalPrice?: number;
  rating?: number;
  attributes: ProductAttribute[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// GET /api/products/compare
// Product comparison API endpoint
// Accepts up to 4 product IDs and returns normalized comparison data
// ═══════════════════════════════════════════════════════════════════════════════

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const ids = searchParams.get('ids')?.split(',') || [];

    if (ids.length === 0) {
      return NextResponse.json(
        { error: 'Product IDs are required' },
        { status: 400 }
      );
    }

    if (ids.length > 4) {
      return NextResponse.json(
        { error: 'Maximum 4 products can be compared' },
        { status: 400 }
      );
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    // FETCH PRODUCTS
    // Retrieve product data from the primary API service
    // Requests are executed in parallel for optimal performance
    // ═══════════════════════════════════════════════════════════════════════════════

    const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

    const productPromises = ids.map(async (id) => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/products/${id}`, {
          headers: {
            'Content-Type': 'application/json',
          },
          next: { revalidate: 60 }, // Cache response for 60 seconds
        });

        if (!response.ok) {
          console.error(`Failed to fetch product ${id}`);
          return null;
        }

        const product = await response.json();
        return transformProduct(product);
      } catch (error) {
        console.error(`Error fetching product ${id}:`, error);
        return null;
      }
    });

    const products = (await Promise.all(productPromises)).filter(
      (p): p is Product => p !== null
    );

    if (products.length === 0) {
      return NextResponse.json(
        { error: 'No products found' },
        { status: 404 }
      );
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    // EXTRACT ATTRIBUTE CATEGORIES
    // Collect unique attribute categories for UI grouping
    // ═══════════════════════════════════════════════════════════════════════════════

    const categories = new Set<string>();

    products.forEach(product => {
      product.attributes.forEach(attr => {
        if (attr.category) {
          categories.add(attr.category);
        }
      });
    });

    return NextResponse.json({
      products,
      categories: Array.from(categories),
    });

  } catch (error) {
    console.error('Error in compare API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// TRANSFORM PRODUCT
// Converts raw product data into a normalized comparison structure
// ═══════════════════════════════════════════════════════════════════════════════

interface RawProduct {
  id: string;
  name: string;
  slug: string;
  image?: string;
  price?: number;
  originalPrice?: number;
  rating?: number;
  brand?: string;
  stock?: number;
  specifications?: Record<string, { label?: string; value: string | number | boolean; category?: string }>;
  metadata?: Record<string, { label?: string; value: string | number | boolean; category?: string }>;
  features?: Array<string | { key?: string; label?: string; name?: string; value?: string | number | boolean }>;
  dimensions?: { width?: number; height?: number; depth?: number; weight?: number };
  warranty?: string;
  shipping?: { free?: boolean };
}

function transformProduct(rawProduct: RawProduct): Product {

  // Aggregated list of attributes used in comparison
  const attributes: ProductAttribute[] = [];

  // ═══════════════════════════════════════════════════════════════════════════════
  // BASIC ATTRIBUTES
  // Core product information commonly displayed in comparisons
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.price) {
    attributes.push({
      key: 'price',
      label: 'Price',
      value: rawProduct.price,
      type: 'price',
      category: 'General Information',
    });
  }

  if (rawProduct.originalPrice && rawProduct.price && rawProduct.originalPrice > rawProduct.price) {
    const discount = Math.round(
      ((rawProduct.originalPrice - rawProduct.price) / rawProduct.originalPrice) * 100
    );

    attributes.push({
      key: 'discount',
      label: 'Discount',
      value: `${discount}%`,
      type: 'text',
      category: 'General Information',
    });
  }

  if (rawProduct.rating) {
    attributes.push({
      key: 'rating',
      label: 'Rating',
      value: rawProduct.rating,
      type: 'rating',
      category: 'General Information',
    });
  }

  if (rawProduct.brand) {
    attributes.push({
      key: 'brand',
      label: 'Brand',
      value: rawProduct.brand,
      type: 'text',
      category: 'General Information',
    });
  }

  if (rawProduct.stock !== undefined) {
    attributes.push({
      key: 'availability',
      label: 'Availability',
      value: rawProduct.stock > 0,
      type: 'boolean',
      category: 'General Information',
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // SPECIFICATION ATTRIBUTES
  // Dynamically extracted technical specifications
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.specifications) {
    Object.entries(rawProduct.specifications).forEach(([key, spec]) => {
      attributes.push({
        key: `spec_${key}`,
        label: spec.label || key,
        value: spec.value,
        type: detectType(spec.value),
        category: spec.category || 'Technical Specifications',
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // METADATA ATTRIBUTES
  // Additional structured metadata used for comparison
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.metadata) {
    Object.entries(rawProduct.metadata).forEach(([key, value]) => {
      if (typeof value === 'object' && value !== null) {
        attributes.push({
          key: `meta_${key}`,
          label: value.label || key,
          value: value.value,
          type: detectType(value.value),
          category: value.category || 'Additional Information',
        });
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // PRODUCT FEATURES
  // List of boolean or descriptive feature flags
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.features && Array.isArray(rawProduct.features)) {
    rawProduct.features.forEach((feature, index: number) => {
      if (typeof feature === 'string') {
        attributes.push({
          key: `feature_${index}`,
          label: feature,
          value: true,
          type: 'boolean',
          category: 'Features',
        });
      } else if (typeof feature === 'object') {
        attributes.push({
          key: `feature_${feature.key || index}`,
          label: feature.label || feature.name || 'Feature',
          value: feature.value !== undefined ? feature.value : true,
          type: detectType(feature.value),
          category: 'Features',
        });
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // DIMENSIONS
  // Physical measurements and weight information
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.dimensions) {
    const { width, height, depth, weight } = rawProduct.dimensions;

    if (width || height || depth) {
      attributes.push({
        key: 'dimensions',
        label: 'Dimensions',
        value: `${width || 0} × ${height || 0} × ${depth || 0} cm`,
        type: 'text',
        category: 'Dimensions & Weight',
      });
    }

    if (weight) {
      attributes.push({
        key: 'weight',
        label: 'Weight',
        value: `${weight} kg`,
        type: 'text',
        category: 'Dimensions & Weight',
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // WARRANTY & SHIPPING
  // Service and logistics related attributes
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.warranty) {
    attributes.push({
      key: 'warranty',
      label: 'Warranty',
      value: rawProduct.warranty,
      type: 'text',
      category: 'Services',
    });
  }

  if (rawProduct.shipping?.free !== undefined) {
    attributes.push({
      key: 'shipping',
      label: 'Free Shipping',
      value: rawProduct.shipping.free || false,
      type: 'boolean',
      category: 'Services',
    });
  }

  return {
    id: rawProduct.id,
    name: rawProduct.name,
    slug: rawProduct.slug,
    image: rawProduct.image,
    price: rawProduct.price,
    originalPrice: rawProduct.originalPrice,
    rating: rawProduct.rating,
    attributes,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// DETECT ATTRIBUTE TYPE
// Determines the attribute rendering type based on value structure
// ═══════════════════════════════════════════════════════════════════════════════

function detectType(value: string | number | boolean | null | unknown): ProductAttribute['type'] {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (Array.isArray(value)) return 'list';
  return 'text';
}