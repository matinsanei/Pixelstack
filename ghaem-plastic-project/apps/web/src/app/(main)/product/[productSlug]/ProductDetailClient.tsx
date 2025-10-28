// src/app/(main)/product/[productSlug]/ProductDetailClient.tsx

"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense, useTransition } from 'react';
import { useParams } from 'next/navigation';
import Head from 'next/head';
import NavigationMenu from '@/components/ui/NavigationMenu';
import Icon from '@/components/AppIcon';
import Button from '@/components/ui/Button';
import VariantSelectorButtons from './components/VariantSelectorButtons';
import StickyFooter from './components/StickyFooter';
import { Product } from '@/types/product';
import type { Variant } from '@/types/variant';
import type { Specification } from './components/ProductTabs';
import { useCart } from '@/contexts/CartContext';

// Lazy-loaded components
const ProductImageGallery = React.lazy(() => import('./components/ProductImageGallery'));
const ProductInfo = React.lazy(() => import('./components/ProductInfo'));
const ProductTabs = React.lazy(() => import('./components/ProductTabs'));
const RelatedProducts = React.lazy(() => import('./components/RelatedProducts'));
const BreadcrumbNavigation = React.lazy(() => import('./components/BreadcrumbNavigation'));
const FrequentlyBoughtTogether = React.lazy(() => import('./components/FrequentlyBoughtTogether'));
const YouMayAlsoLike = React.lazy(() => import('./components/YouMayAlsoLike'));



interface ProductInfoForDisplay {
  id: string;
  name: string;
  slug: string;
  description: string;
  fullDescription: string;
  rating: number | null;
  reviewCount: number;
  sku: string;
  category?: string;
  categorySlug?: string;
  brand: string;
  warranty: string;
  features: Array<{ label: string; value: string }>;
  specifications: Specification[];
  usageInstructions: unknown[];
  careInstructions: unknown[];
  images: string[];
  isAvailable: boolean;
  price: number;
  originalPrice: number;
  stock: number;
}

interface ProductDetailClientProps {
  initialProduct: Product;
  channelSlug: string;
}

const ProductDetailClient: React.FC<ProductDetailClientProps> = ({ initialProduct, channelSlug }) => {
   const params = useParams();
   const productSlug = typeof params.productSlug === 'string' ? params.productSlug : '';
   const { addToCart } = useCart();
   const [, startTransition] = useTransition();
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [product] = useState<Product | null>(initialProduct);
  const [isClient, setIsClient] = useState(false);
  const [toast, setToast] = useState<{ id: string; message: string; tone?: 'success' | 'info' | 'error' } | null>(null);

  // small toast helper (local, lightweight)
  const showToast = useCallback((message: string, tone: 'success' | 'info' | 'error' = 'success') => {
    const tid = `${Date.now()}`;
    setToast({ id: tid, message, tone });
    setTimeout(() => setToast((t) => (t && t.id === tid ? null : t)), 3500);
  }, []);

  // Mark as client after hydration
  useEffect(() => {
    setIsClient(true);
  }, []);

  const variants = useMemo(() => product?.variants || [], [product?.variants]);

  useEffect(() => {
    if (variants.length > 0) {
      const firstAvailableVariant = variants.find((v) => v.quantityAvailable > 0);
      setSelectedVariant(firstAvailableVariant || variants[0]);
    } else {
      setSelectedVariant(null);
    }
  }, [variants, productSlug]);

  useEffect(() => {
    try {
      if (isClient) {
        const savedWishlist = JSON.parse(localStorage.getItem('wishlist') || '[]') as string[];
        setWishlist(Array.isArray(savedWishlist) ? savedWishlist : []);
      }
    } catch (error) {
      console.error('Failed to parse wishlist from localStorage:', error);
      setWishlist([]);
    }
  }, [isClient]);

  const productInfoForDisplay = useMemo<ProductInfoForDisplay | null>(() => {
    if (!product) return null;

    const baseInfo: ProductInfoForDisplay = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description || '',
      fullDescription: product.seoDescription || product.description || '',
      rating: product.rating || null,
      reviewCount: product.reviewCount || 0,
      sku: product.externalReference || product.id,
      category: product.category?.name,
      categorySlug: product.category?.slug,
      brand: 'Redragon',
      warranty: '18 ماه گارانتی جمشید',
      features: [
        { label: 'نوع رابط', value: 'با سیم' },
        { label: 'اتصال', value: 'USB' },
        { label: 'نورپردازی', value: 'RGB' },
        { label: 'رنگ سوئیچ', value: 'آبی (Blue)' },
      ],
      specifications: [],
      usageInstructions: [],
      careInstructions: [],
      images: product.media?.map((img) => img.url) || [],
      isAvailable: !!product.isAvailable,
      price: product.pricing?.priceRange?.start?.gross?.amount || 0,
      originalPrice: product.pricing?.priceRange?.stop?.gross?.amount || 0,
      stock: (product as unknown as { stock?: number }).stock || 0,
    };

    if (selectedVariant) {
      return {
        ...baseInfo,
        id: selectedVariant.id,
        name: selectedVariant.name || baseInfo.name,
        price: selectedVariant.pricing?.price?.gross?.amount || baseInfo.price,
        originalPrice: selectedVariant.pricing?.priceUndiscounted?.gross?.amount || baseInfo.originalPrice,
        stock: selectedVariant.quantityAvailable,
        images: selectedVariant.media && selectedVariant.media.length > 0 ? selectedVariant.media.map((m) => m.url) : baseInfo.images,
        sku: selectedVariant.sku || product.externalReference || product.id,
      };
    }

    return baseInfo;
  }, [product, selectedVariant]);

  const breadcrumbProduct = useMemo(() => ({
    id: productInfoForDisplay?.id || product?.id || '',
    name: productInfoForDisplay?.name || product?.name || '',
    slug: productInfoForDisplay?.slug || product?.slug || '',
    price: productInfoForDisplay?.price || 0,
    thumbnail: productInfoForDisplay?.images?.[0] ? { url: productInfoForDisplay.images[0] } : undefined,
    image: productInfoForDisplay?.images?.[0],
    category: productInfoForDisplay?.category || 'نامشخص',
    categorySlug: productInfoForDisplay?.categorySlug || 'unknown',
  }), [product, productInfoForDisplay]);

  const handleAddToCart = useCallback(
    async (quantity: number = 1) => {
      if (!selectedVariant) {
        showToast('لطفاً یک نوع محصول انتخاب کنید', 'info');
        return;
      }

      // Optimistic UI: show success quickly and run in transition to keep UI responsive
      setIsAddingToCart(true);
      showToast('در حال افزودن به سبد خرید...', 'info');

      try {
        startTransition(() => {
          // keep UI responsive while adding
        });

        await addToCart(selectedVariant.id, quantity, channelSlug);

        // On success show a success toast and highlight
        showToast('محصول با موفقیت به سبد خرید اضافه شد', 'success');
        setShowSuccessMessage(true);
        setTimeout(() => setShowSuccessMessage(false), 3000);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'خطای ناشناخته';
        console.error('خطا در افزودن به سبد خرید:', error);
        showToast(`خطا در افزودن به سبد خرید: ${message}`, 'error');
      } finally {
        setIsAddingToCart(false);
      }
    },
    [selectedVariant, channelSlug, addToCart, showToast]
  );

  const handleAddToWishlist = useCallback(
    (productIdToToggle: string) => {
      setWishlist((prev) => {
        const isIn = prev.includes(productIdToToggle);
        const updated = isIn ? prev.filter((id) => id !== productIdToToggle) : [...prev, productIdToToggle];
        try {
          if (typeof window !== 'undefined') {
            localStorage.setItem('wishlist', JSON.stringify(updated));
          }
        } catch (e) {
          console.error('Failed to persist wishlist', e);
        }
        showToast(isIn ? 'از علاقه‌مندی‌ها حذف شد' : 'به علاقه‌مندی‌ها اضافه شد', 'success');
        return updated;
      });
    },
    [showToast]
  );

  const isInWishlist = useMemo(() => {
    return !!(product && wishlist.includes(product.id));
  }, [wishlist, product]);

  // --- Mock-enabled UI (local only) -------------------------------------------------
  const [useMocks, setUseMocks] = useState(true); // toggle to switch between mock/local

  // Mock Reviews
  const [mockReviews, setMockReviews] = useState(() => [
    { id: 'r1', author: 'علی', rating: 5, title: 'عالی بود', body: 'کیفیت عالی، ارسال سریع.' },
    { id: 'r2', author: 'سمیرا', rating: 4, title: 'خوب', body: 'قیمت مناسب، پیشنهاد می‌کنم.' },
  ]);
  const [showAllReviews, setShowAllReviews] = useState(false);

  // Mock Q&A
  const [mockQnA, setMockQnA] = useState(() => [
    { id: 'q1', question: 'آیا کابل همراه دارد؟', answer: 'بله، کابل USB-C در جعبه موجود است.' },
  ]);
  const [newQuestion, setNewQuestion] = useState('');

  // Mock delivery estimator
  const [zipCode, setZipCode] = useState('');
  const [deliveryEstimate, setDeliveryEstimate] = useState<string | null>(null);

  // Mock sale countdown
  const [saleEndsAt] = useState(() => Date.now() + 1000 * 60 * 60 * 24 * 2); // 2 days from now
  const [timeLeft, setTimeLeft] = useState(() => Math.max(0, saleEndsAt - Date.now()));

  useEffect(() => {
    const t = setInterval(() => {
      setTimeLeft(Math.max(0, saleEndsAt - Date.now()));
    }, 1000);
    return () => clearInterval(t);
  }, [saleEndsAt]);

  const formatTime = (ms: number) => {
    const s = Math.floor(ms / 1000);
    const days = Math.floor(s / (60 * 60 * 24));
    const hours = Math.floor((s % (60 * 60 * 24)) / 3600);
    const minutes = Math.floor((s % 3600) / 60);
    const seconds = s % 60;
    return `${days}روز ${hours}س ${minutes}د ${seconds}ث`;
  };

  const handleAskQuestion = useCallback(() => {
    if (!newQuestion.trim()) return;
    const q = { id: `q${Date.now()}`, question: newQuestion.trim(), answer: '' };
    setMockQnA((p) => [q, ...p]);
    setNewQuestion('');
    showToast('پرسش شما ثبت شد — پاسخ در صورت افزودن نمایش داده می‌شود', 'info');
  }, [newQuestion, showToast]);

  const handleEstimateDelivery = useCallback(() => {
    if (!zipCode.trim()) {
      setDeliveryEstimate('لطفاً کد پستی را وارد کنید');
      return;
    }
    // Mocked estimate
    const days = 1 + Math.floor(Math.random() * 5);
    setDeliveryEstimate(`حدود ${days} روز کاری`);
  }, [zipCode]);

  const generateMoreMocks = useCallback(() => {
    // Adds a few mocked reviews and related items
    setMockReviews((p) => [
      ...p,
      { id: `r${Date.now()}`, author: 'مریم', rating: 5, title: 'نسبت به قیمت فوق‌العاده', body: 'ظاهر زیبا و کیفیت مناسب.' },
    ]);
    showToast('داده‌های ماک اضافه شد', 'success');
  }, [showToast]);
  // --- end mock UI ----------------------------------------------------------------

  if (!product || !productSlug) {
    return (
      <div className="min-h-screen bg-gray-50">
        <NavigationMenu />
        <div className="py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="space-y-4">
              <Icon name="Package" size={40} className="mx-auto text-gray-400" />
              <h1 className="text-lg font-bold text-gray-900">محصول یافت نشد</h1>
              <p className="text-gray-600">محصول مورد نظر شما یافت نشد یا ممکن است حذف شده باشد.</p>
              <Button
                variant="primary"
                onClick={() => window.location.assign('/products')}
                iconName="ArrowRight"
                iconPosition="right"
              >
                بازگشت به لیست محصولات
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-gray-50 to-gray-100 pb-28">
      {/* Developer mock toggle (quick) */}
      <div className="fixed bottom-6 left-6 z-40">
        <div className="flex items-center gap-2 bg-white/90 backdrop-blur rounded-full px-3 py-2 shadow-md">
          <label className="text-xs text-gray-600">MAK</label>
          <button
            onClick={() => setUseMocks((s) => !s)}
            className={`px-2 py-1 rounded text-sm ${useMocks ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-700'}`}>
            {useMocks ? 'Mocks: ON' : 'Mocks: OFF'}
          </button>
          <button onClick={generateMoreMocks} className="px-2 py-1 rounded bg-gray-100 text-gray-700 text-sm">Gen</button>
        </div>
      </div>

      <Head>
        <title>{productInfoForDisplay?.name || product.name} | IgniteStack</title>
        <meta name="description" content={product.seoDescription || product.description} />
        {productInfoForDisplay?.images?.[0] && (
          <link rel="preload" href={productInfoForDisplay.images[0]} as="image" />
        )}
        <link rel="preconnect" href="https://api.ghaemplast.com" />
        {/* Structured data for richer snippets */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org/",
          "@type": "Product",
          name: product.name,
          image: productInfoForDisplay?.images || [],
          description: product.seoDescription || product.description || '',
          sku: product.externalReference || product.id,
          offers: {
            "@type": "Offer",
            priceCurrency: 'IRR',
            price: productInfoForDisplay?.price || 0,
            availability: product.isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            url: `${process.env.NEXT_PUBLIC_BASE_URL || ''}/product/${product.slug}`
          }
        }) }} />
      </Head>

      <NavigationMenu />

      {/* Toast */}
      {toast && (
        <div className={`fixed top-20 right-4 z-50 transform transition-all duration-300 ${toast.tone === 'success' ? 'bg-green-600' : toast.tone === 'error' ? 'bg-red-600' : 'bg-blue-600'} text-white px-4 py-2 rounded-lg shadow-lg`}
             role="status" aria-live="polite">
          <div className="flex items-center gap-2">
            <Icon name={toast.tone === 'success' ? 'CheckCircle' : toast.tone === 'error' ? 'AlertCircle' : 'Info'} size={16} />
            <span className="text-sm">{toast.message}</span>
          </div>
        </div>
      )}

      {showSuccessMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-green-600 text-white px-6 py-2 rounded-lg shadow-md animate-slide-down">
          <div className="flex items-center gap-2">
            <Icon name="CheckCircle" size={16} />
            <span>محصول با موفقیت به سبد خرید اضافه شد</span>
          </div>
        </div>
      )}

      <main className="py-6 sm:py-10">
        <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8">
          <Suspense fallback={<div className="h-4 w-24 bg-gray-100 rounded animate-pulse mb-4" />}>
            <BreadcrumbNavigation product={breadcrumbProduct} />
          </Suspense>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            <div className="lg:col-span-6">
              <Suspense fallback={<div className="aspect-video bg-gray-100 rounded-lg animate-pulse" />}>
                {productInfoForDisplay && (
                  <ProductImageGallery
                    images={productInfoForDisplay.images}
                    productName={productInfoForDisplay.name}
                  />
                )}
              </Suspense>
            </div>

            <div className="lg:col-span-6 space-y-6 sticky top-24">
              <div className="space-y-3">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 leading-tight">{product.name}</h1>
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <span className="inline-flex items-center gap-2"><strong className="text-gray-800">دسته:</strong> {product.category?.name || 'نامشخص'}</span>
                  <div className="flex items-center gap-1">
                    <Icon name="Star" size={16} className="text-yellow-400" />
                    <span className="text-sm">{productInfoForDisplay?.rating || 0} ({productInfoForDisplay?.reviewCount || 0})</span>
                  </div>
                </div>
              </div>

              {variants.length > 0 && (
                <VariantSelectorButtons
                  variants={variants}
                  onSelect={setSelectedVariant}
                  selectedVariantId={selectedVariant?.id}
                />
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-3">
                <div className="flex-1">
                  <div className="text-2xl sm:text-3xl font-bold text-emerald-600">{productInfoForDisplay?.price?.toLocaleString('fa-IR')} تومان</div>
                  {productInfoForDisplay && productInfoForDisplay.originalPrice > productInfoForDisplay.price && (
                    <div className="text-sm text-gray-500 line-through">{productInfoForDisplay.originalPrice.toLocaleString('fa-IR')} تومان</div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    aria-label={isInWishlist ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
                    onClick={() => handleAddToWishlist(product.id)}
                    variant="ghost"
                    className={`h-11 w-11 rounded-lg ${isInWishlist ? 'bg-pink-50 text-pink-600' : 'text-gray-600 hover:bg-gray-100'}`}
                    aria-pressed={isInWishlist}
                  >
                    <Icon name={isInWishlist ? 'Heart' : 'HeartOutline'} size={18} />
                  </Button>

                  <Button
                    onClick={() => handleAddToCart(1)}
                    disabled={isAddingToCart || !productInfoForDisplay?.isAvailable}
                    variant="primary"
                    className="px-5 py-3 shadow-lg"
                    aria-live="polite"
                  >
                    {isAddingToCart ? 'در حال افزودن...' : productInfoForDisplay?.isAvailable ? 'افزودن به سبد خرید' : 'ناموجود'}
                  </Button>
                </div>
              </div>

              <div className="mt-4">
                <div className="prose max-w-none text-sm text-gray-700">
                  <strong>ویژگی‌ها:</strong>
                  <ul className="list-disc list-inside mt-2">
                    {productInfoForDisplay?.features.map((f) => (
                      <li key={f.label}><span className="font-medium">{f.label}:</span> {f.value}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-6">
                <Suspense fallback={<div className="h-24 w-full bg-gray-100 rounded animate-pulse" />}>
                  {productInfoForDisplay && (
                    <ProductInfo
                      product={productInfoForDisplay}
                      onAddToCart={() => handleAddToCart(1)}
                      onAddToWishlist={() => handleAddToWishlist(product.id)}
                      isInWishlist={isInWishlist}
                      isLoading={isAddingToCart}
                    />
                  )}
                </Suspense>
              </div>

              <div className="pt-4">
                <Suspense fallback={<div className="h-4 w-full bg-gray-100 rounded animate-pulse" />}>
                  {productInfoForDisplay && <ProductTabs product={productInfoForDisplay} />}
                </Suspense>
              </div>
            </div>
          </div>

          <div className="mt-16 space-y-16">
            {/* Promotion banner + countdown (mock) */}
            {useMocks && (
              <div className="rounded-lg bg-gradient-to-r from-rose-50 to-yellow-50 p-4 shadow-inner">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-rose-700">فروش ویژه</h3>
                    <p className="text-sm text-rose-600">٪20 تخفیف روی این کالا تا پایان زمان</p>
                  </div>
                  <div className="text-sm font-mono bg-white/60 px-3 py-1 rounded text-rose-800">{formatTime(timeLeft)}</div>
                </div>
              </div>
            )}

            {/* Video + 360 placeholder */}
            {useMocks && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 bg-white rounded-lg p-4 shadow">
                  <div className="aspect-video bg-black/5 rounded overflow-hidden flex items-center justify-center">
                    <span className="text-gray-500">ویدیو محصول (ماک)</span>
                  </div>
                </div>
                <div className="bg-white rounded-lg p-4 shadow flex flex-col gap-3 items-center justify-center">
                  <div className="h-40 w-40 rounded-full bg-gradient-to-br from-gray-100 to-gray-50 flex items-center justify-center">360°</div>
                  <div className="text-sm text-gray-600">نمای 360 درجه (ماک)</div>
                </div>
              </div>
            )}

            {/* Reviews (mock) */}
            {useMocks && (
              <section aria-labelledby="reviews-heading" className="bg-white rounded-lg p-4 shadow">
                <div className="flex items-start justify-between">
                  <h2 id="reviews-heading" className="text-lg font-semibold">نظرات کاربران</h2>
                  <div className="text-sm text-gray-500">{mockReviews.length} نظر</div>
                </div>

                <div className="mt-3 space-y-3">
                  {(showAllReviews ? mockReviews : mockReviews.slice(0, 2)).map((r) => (
                    <div key={r.id} className="border rounded p-3">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-medium">{r.author}</div>
                        <div className="text-sm text-yellow-400">{'★'.repeat(r.rating)}</div>
                      </div>
                      <div className="mt-1">
                        <div className="font-semibold">{r.title}</div>
                        <p className="text-sm text-gray-600">{r.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  {!showAllReviews && mockReviews.length > 2 && (
                    <Button variant="ghost" onClick={() => setShowAllReviews(true)}>نمایش همه نظرات</Button>
                  )}
                </div>
              </section>
            )}

            {/* Q&A (mock) */}
            {useMocks && (
              <section className="bg-white rounded-lg p-4 shadow">
                <h3 className="text-lg font-semibold">سوالات و پاسخ‌ها</h3>
                <div className="mt-3 space-y-2">
                  {mockQnA.map((q) => (
                    <div key={q.id} className="border rounded p-3">
                      <div className="font-medium">Q: {q.question}</div>
                      <div className="text-sm text-gray-600 mt-1">A: {q.answer || <em>هنوز پاسخی ثبت نشده</em>}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex gap-2">
                  <input value={newQuestion} onChange={(e) => setNewQuestion(e.target.value)} placeholder="پرسش خود را بنویسید" className="flex-1 border rounded px-3 py-2 text-sm" />
                  <Button onClick={handleAskQuestion} variant="primary">ثبت پرسش</Button>
                </div>
              </section>
            )}

            {/* Delivery estimator & Price history (mock) */}
            {useMocks && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-lg p-4 shadow">
                  <h4 className="font-semibold">برآورد تحویل</h4>
                  <div className="mt-2 flex gap-2">
                    <input value={zipCode} onChange={(e) => setZipCode(e.target.value)} placeholder="کد پستی" className="flex-1 border rounded px-3 py-2 text-sm" />
                    <Button onClick={handleEstimateDelivery} variant="ghost">بررسی</Button>
                  </div>
                  {deliveryEstimate && <div className="mt-2 text-sm text-gray-600">{deliveryEstimate}</div>}
                </div>

                <div className="bg-white rounded-lg p-4 shadow">
                  <h4 className="font-semibold">تاریخچه قیمت (ماک)</h4>
                  <div className="mt-3 h-20 flex items-center">
                    {/* Simple sparkline placeholder */}
                    <svg className="w-full h-12" viewBox="0 0 100 25" preserveAspectRatio="none">
                      <polyline fill="none" stroke="#34D399" strokeWidth="2" points="0,18 20,14 40,10 60,12 80,8 100,6" />
                    </svg>
                  </div>
                </div>
              </div>
            )}

            {/* Stock timeline (mock) */}
            {useMocks && (
              <section className="bg-white rounded-lg p-4 shadow">
                <h4 className="font-semibold">تاریخچه موجودی</h4>
                <ol className="mt-3 space-y-2 text-sm text-gray-700">
                  <li>دو روز قبل — موجودی 120 عدد</li>
                  <li>دیروز — موجودی 48 عدد</li>
                  <li>امروز — موجودی 12 عدد</li>
                </ol>
              </section>
            )}

            {/* Existing related / frequently bought sections follow... */}
            <Suspense fallback={<div className="h-6 w-1/3 bg-gray-100 rounded animate-pulse" />}>
              <RelatedProducts productId={product.id} onAddToCart={handleAddToCart} />
            </Suspense>
            <Suspense fallback={<div className="h-6 w-1/3 bg-gray-100 rounded animate-pulse" />}>
              <FrequentlyBoughtTogether onAddToCart={handleAddToCart} />
            </Suspense>
            <Suspense fallback={<div className="h-6 w-1/3 bg-gray-100 rounded animate-pulse" />}>
              <YouMayAlsoLike onAddToCart={handleAddToCart} />
            </Suspense>
          </div>
        </div>
      </main>

      {productInfoForDisplay && (
        <Suspense fallback={<div className="h-12 w-full bg-gray-100 rounded animate-pulse" />}>
          <StickyFooter
            product={productInfoForDisplay}
            onAddToCart={() => handleAddToCart(1)}
            isLoading={isAddingToCart}
          />
        </Suspense>
      )}
    </div>
  );
};

export default ProductDetailClient;