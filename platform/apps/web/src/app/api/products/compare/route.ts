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
    // FETCH PRODUCTS - از API اصلی یا دیتابیس
    // ═══════════════════════════════════════════════════════════════════════════════

    const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';
    
    // Fetch products in parallel
    const productPromises = ids.map(async (id) => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/products/${id}`, {
          headers: {
            'Content-Type': 'application/json',
          },
          next: { revalidate: 60 }, // Cache for 1 minute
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
    // EXTRACT CATEGORIES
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
// TRANSFORM PRODUCT - تبدیل محصول به فرمت مقایسه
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
  // استخراج attributes از محصول
  const attributes: ProductAttribute[] = [];

  // ═══════════════════════════════════════════════════════════════════════════════
  // BASIC ATTRIBUTES - همیشه موجود
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.price) {
    attributes.push({
      key: 'price',
      label: 'قیمت',
      value: rawProduct.price,
      type: 'price',
      category: 'اطلاعات پایه',
    });
  }

  if (rawProduct.originalPrice && rawProduct.price && rawProduct.originalPrice > rawProduct.price) {
    const discount = Math.round(
      ((rawProduct.originalPrice - rawProduct.price) / rawProduct.originalPrice) * 100
    );
    attributes.push({
      key: 'discount',
      label: 'تخفیف',
      value: `${discount}%`,
      type: 'text',
      category: 'اطلاعات پایه',
    });
  }

  if (rawProduct.rating) {
    attributes.push({
      key: 'rating',
      label: 'امتیاز',
      value: rawProduct.rating,
      type: 'rating',
      category: 'اطلاعات پایه',
    });
  }

  if (rawProduct.brand) {
    attributes.push({
      key: 'brand',
      label: 'برند',
      value: rawProduct.brand,
      type: 'text',
      category: 'اطلاعات پایه',
    });
  }

  if (rawProduct.stock !== undefined) {
    attributes.push({
      key: 'availability',
      label: 'موجودی',
      value: rawProduct.stock > 0,
      type: 'boolean',
      category: 'اطلاعات پایه',
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // DYNAMIC ATTRIBUTES - از metadata یا specifications
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.specifications) {
    Object.entries(rawProduct.specifications).forEach(([key, spec]) => {
      attributes.push({
        key: `spec_${key}`,
        label: spec.label || key,
        value: spec.value,
        type: detectType(spec.value),
        category: spec.category || 'مشخصات فنی',
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // METADATA ATTRIBUTES - اطلاعات اضافی
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.metadata) {
    Object.entries(rawProduct.metadata).forEach(([key, value]) => {
      if (typeof value === 'object' && value !== null) {
        attributes.push({
          key: `meta_${key}`,
          label: value.label || key,
          value: value.value,
          type: detectType(value.value),
          category: value.category || 'اطلاعات تکمیلی',
        });
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // FEATURES - ویژگی‌های محصول
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.features && Array.isArray(rawProduct.features)) {
    rawProduct.features.forEach((feature, index: number) => {
      if (typeof feature === 'string') {
        attributes.push({
          key: `feature_${index}`,
          label: feature,
          value: true,
          type: 'boolean',
          category: 'ویژگی‌ها',
        });
      } else if (typeof feature === 'object') {
        attributes.push({
          key: `feature_${feature.key || index}`,
          label: feature.label || feature.name || 'Feature',
          value: feature.value !== undefined ? feature.value : true,
          type: detectType(feature.value),
          category: 'ویژگی‌ها',
        });
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // DIMENSIONS - ابعاد و وزن
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.dimensions) {
    const { width, height, depth, weight } = rawProduct.dimensions;
    
    if (width || height || depth) {
      attributes.push({
        key: 'dimensions',
        label: 'ابعاد',
        value: `${width || 0} × ${height || 0} × ${depth || 0} سانتی‌متر`,
        type: 'text',
        category: 'ابعاد و وزن',
      });
    }

    if (weight) {
      attributes.push({
        key: 'weight',
        label: 'وزن',
        value: `${weight} کیلوگرم`,
        type: 'text',
        category: 'ابعاد و وزن',
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // WARRANTY & SHIPPING
  // ═══════════════════════════════════════════════════════════════════════════════

  if (rawProduct.warranty) {
    attributes.push({
      key: 'warranty',
      label: 'گارانتی',
      value: rawProduct.warranty,
      type: 'text',
      category: 'خدمات',
    });
  }

  if (rawProduct.shipping?.free !== undefined) {
    attributes.push({
      key: 'shipping',
      label: 'ارسال رایگان',
      value: rawProduct.shipping.free || false,
      type: 'boolean',
      category: 'خدمات',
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
// DETECT TYPE - تشخیص نوع داده
// ═══════════════════════════════════════════════════════════════════════════════

function detectType(value: string | number | boolean | null | unknown): ProductAttribute['type'] {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (Array.isArray(value)) return 'list';
  return 'text';
}
