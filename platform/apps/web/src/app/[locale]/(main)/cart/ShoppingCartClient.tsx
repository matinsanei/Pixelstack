"use client";

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/shared/ui/AppIcon';
import { formatMoney } from '@/lib/format-money';
import { productHref } from '@/shared/utils/product-url';
import { useCart } from '@/core/providers/CartContext';
import { useAuth } from '@/core/providers/AuthContext';
import { useTranslations, useLocale } from 'next-intl';
import { toast } from 'sonner';
import CartRecommendations from './components/CartRecommendations';
import CartBenefits from './components/CartBenefits';
import CartExpandableSection from './components/CartExpandableSection';
import StickyCheckoutBar from './components/StickyCheckoutBar';
import InvoiceModal from './components/InvoiceModal';
import VoucherInput from './components/VoucherInput';
import { CartLine } from '@/shared/types';

export default function ShoppingCartClient() {
  const t = useTranslations('cart');
  const inv = useTranslations('invoice');
  const router = useRouter();
  const { user } = useAuth();
  const { cart, isCartLoaded, updateQuantity, removeFromCart, clearCart } = useCart();
  const [processingItems, setProcessingItems] = useState<Set<string>>(new Set());
  const [contentVisible, setContentVisible] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  useEffect(() => {
    if (isCartLoaded) {
      requestAnimationFrame(() => setContentVisible(true));
    }
  }, [isCartLoaded]);

  const handleQuantityChange = useCallback(async (variantId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    setProcessingItems(prev => new Set(prev).add(variantId));
    try {
      await updateQuantity(variantId, newQuantity);
    } catch {
      toast.error(t('failedUpdate'));
    } finally {
      setProcessingItems(prev => {
        const next = new Set(prev);
        next.delete(variantId);
        return next;
      });
    }
  }, [updateQuantity]);

  const handleRemoveItem = useCallback(async (variantId: string) => {
    setProcessingItems(prev => new Set(prev).add(variantId));
    try {
      await removeFromCart(variantId);
      toast.success(t('itemRemoved'));
    } catch {
      toast.error(t('failedRemove'));
    } finally {
      setProcessingItems(prev => {
        const next = new Set(prev);
        next.delete(variantId);
        return next;
      });
    }
  }, [removeFromCart]);

  const handleClearCart = useCallback(async () => {
    if (!confirm(t('confirmClearCart'))) return;
    try {
      await clearCart();
      toast.success(t('cartCleared'));
    } catch {
      toast.error(t('failedClear'));
    }
  }, [clearCart]);

  const handleCheckout = useCallback(() => {
    if (!cart || cart.lines.length === 0) return;
    router.push('/checkout/payment');
  }, [cart, router]);

  const formatPrice = useCallback((amount: number) => {
    return formatMoney(amount, cart?.currency, 'fa-IR');
  }, [cart?.currency]);

  // The storefront always shows GROSS (tax-included / final) amounts; the
  // Saleor "Show gross prices in storefront" toggle only controls the VAT
  // breakdown on the product page, never the cart subtotal.
  const subtotalDisplay =
    cart?.grossSubtotal ??
    (cart?.subtotalPrice.gross.amount ?? 0) + (cart?.tax ?? 0);
  const showSeparateTax = false;

  // ── Enterprise breakdown: undiscounted (compare-at) vs catalogue promo vs voucher ──
  const voucherDiscount = cart?.discount?.amount ?? 0;
  const undiscountedGross = useMemo(() => {
    if (!cart?.lines?.length) return 0;
    return cart.lines.reduce((sum, l) => {
      const p = l.product;
      if (!p) return sum;
      const unitGross = p.grossPrice ?? p.price ?? 0;
      // Prefer gross compare-at; fall back to net compare-at when gross is absent
      let unitOriginalGross = 0;
      if (p.originalPriceGross && p.originalPriceGross > 0) {
        unitOriginalGross = p.originalPriceGross;
      } else if (p.originalPrice && p.originalPrice > 0) {
        // originalPrice is net; if we have tax info we could convert, but grossPrice vs netPrice ratio gives us tax factor
        // Fallback: treat originalPrice as gross when originalPriceGross missing (conservative, avoids inflating savings)
        unitOriginalGross = p.originalPrice;
        // If we have a grossPrice and price (net) we can derive tax factor to convert net original to gross
        if (p.grossPrice && p.price && p.price > 0) {
          const taxFactor = p.grossPrice / p.price;
          if (taxFactor > 0.9 && taxFactor < 2) unitOriginalGross = Math.round(p.originalPrice * taxFactor);
        }
      } else {
        unitOriginalGross = unitGross;
      }
      const effectiveUndiscounted = unitOriginalGross > unitGross ? unitOriginalGross : unitGross;
      return sum + effectiveUndiscounted * l.quantity;
    }, 0);
  }, [cart?.lines]);
  const catalogueDiscount = Math.max(0, undiscountedGross - subtotalDisplay);
  const totalSavings = catalogueDiscount + voucherDiscount;
  const rawShipping = cart?.shippingPrice?.gross.amount ?? 0;
  const isPostPaid = !!((cart as any)?.isPostPaid || (cart?.deliveryMethod as any)?.isPostPaid);
  const shippingCost = cart?.isFreeShipping ? 0 : isPostPaid ? 0 : rawShipping;

  if (!isCartLoaded) return <CartPageSkeleton />;

  const isCartEmpty = !cart || cart.lines.length === 0;

  return (
    <div className={`min-h-screen bg-white dark:bg-[#0c0c0e]${!isCartEmpty ? ' pb-28 lg:pb-0' : ''}`}>
      <div className={`transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]${contentVisible ? ' opacity-100 translate-y-0' : ' opacity-0 translate-y-1.5'}`}>
      {/* HEADER */}
      <div className="bg-gray-50 dark:bg-[#101015] border-b border-gray-200 dark:border-white/10 pt-18 sm:pt-16 pb-4 sm:pb-4">
        <div className="container mx-auto px-4">
          {/* Mobile Layout */}
          <div className="sm:hidden">
            <div className="relative bg-white/80 dark:bg-[#141419]/80 rounded-2xl border border-gray-200/80 dark:border-white/5 p-3 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-purple-100 dark:bg-purple-500/10 rounded-lg flex-shrink-0">
                    <Icon name="ShoppingCart" size={20} className="text-purple-600 dark:text-[#C084FC]" />
                  </div>
                  <h1 className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-[#E6E6E6] leading-tight">
                    {t('title')}
                  </h1>
                </div>

                {!isCartEmpty && (
                  <div className="flex items-center gap-1.5 bg-purple-50 dark:bg-purple-500/10 px-2.5 py-1 rounded-full border border-purple-200 dark:border-white/5">
                    <Icon name="Package" size={12} className="text-purple-600 dark:text-[#C084FC]" />
                    <span className="text-xs font-bold text-purple-700 dark:text-[#C084FC]">
                      {cart.lines.length}
                    </span>
                  </div>
                )}
              </div>

              {!isCartEmpty && (
                <div className="mt-2.5">
                  <button
                    onClick={handleClearCart}
                    className="flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-xl transition-all border border-red-200 dark:border-red-500/20 active:scale-[0.98]"
                  >
                    <Icon name="Trash2" size={14} />
                    {t('clearCart')}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Layout */}
          <div className="hidden sm:flex sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 dark:bg-purple-500/10 rounded-lg">
                <Icon name="ShoppingCart" size={20} className="text-purple-600 dark:text-[#C084FC]" />
              </div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-gray-900 dark:text-[#E6E6E6]">
                  {t('title')}
                </h1>
                {!isCartEmpty && (
                  <span className="flex items-center gap-1.5 bg-purple-50 dark:bg-purple-500/10 px-2.5 py-0.5 rounded-full border border-purple-200 dark:border-white/5">
                    <Icon name="Package" size={12} className="text-purple-600 dark:text-[#C084FC]" />
                    <span className="text-xs font-semibold text-purple-700 dark:text-[#C084FC]">
                      {cart.lines.length} {cart.lines.length === 1 ? t('item') : t('items')}
                    </span>
                  </span>
                )}
              </div>
            </div>
            {!isCartEmpty && (
              <button
                onClick={handleClearCart}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-500 dark:text-red-400 bg-transparent hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors border border-red-200 dark:border-red-500/20 hover:border-red-300 dark:hover:border-red-500/30"
              >
                <Icon name="Trash2" size={14} />
                {t('clearCart')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* MAIN CONTENT LAYOUT */}
      <div className="container mx-auto px-4 py-10">
        {!isCartEmpty ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Cart Items List */}
            <div className="lg:col-span-2 space-y-4">
              {cart.lines.map((line, index) => (
                <div
                  key={line.variantId}
                  className="animate-fade-in-up"
                  style={{ animationDelay: `${Math.min(index * 90, 450)}ms` }}
                >
                  <CartItemCard
                    item={line}
                    isProcessing={processingItems.has(line.variantId)}
                    onQuantityChange={handleQuantityChange}
                    onRemove={handleRemoveItem}
                    formatPrice={formatPrice}
                  />
                </div>
              ))}
            </div>

            {/* Order Summary + Info Panels */}
            <div className="lg:col-span-1">
              <div className="bg-white dark:bg-[#141419]/80 dark:backdrop-blur-xl rounded-2xl border border-gray-200 dark:border-white/10 p-6 sticky top-24 shadow-lg shadow-purple-500/5 dark:shadow-[0_0_35px_rgba(0,0,0,0.35)]">
                <h2 className="text-lg font-bold text-gray-900 dark:text-[#E6E6E6] mb-6">
                  {t('orderSummary')}
                </h2>

                {/* Line items breakdown — complete financial transparency */}
                <div className="space-y-3 mb-5">
                  {/* Undiscounted total + catalogue promo — only when a product-level sale is active */}
                  {catalogueDiscount > 0 && (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500 dark:text-[#9CA3AF]">مبلغ بدون تخفیف</span>
                        <span className="font-medium text-gray-400 dark:text-[#6B7280] line-through">
                          {formatPrice(undiscountedGross)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm animate-fade-in-up">
                        <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
                          <Icon name="Percent" size={13} />
                          تخفیف کالاها
                        </span>
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          -{formatPrice(catalogueDiscount)}
                        </span>
                      </div>
                    </>
                  )}

                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 dark:text-[#9CA3AF]">{t('subtotalItems', { count: cart.lines.length })}</span>
                    <span className="font-medium text-gray-900 dark:text-[#E6E6E6]">
                      {formatPrice(subtotalDisplay)}
                    </span>
                  </div>

                  {isPostPaid ? (
                    <div className="flex justify-between text-sm animate-fade-in-up">
                      <span className="flex items-center gap-1.5 text-gray-500 dark:text-[#9CA3AF]">
                        <Icon name="Truck" size={13} />
                        {t('shipping')}
                      </span>
                      <span className="font-medium text-gray-900 dark:text-[#E6E6E6]">
                        {formatPrice(rawShipping)} <span className="text-xs text-gray-500 dark:text-[#9CA3AF]">(پس‌کرایه)</span>
                      </span>
                    </div>
                  ) : cart.shippingPrice && cart.shippingPrice.gross.amount > 0 && !cart.isFreeShipping ? (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500 dark:text-[#9CA3AF]">{t('shipping')}</span>
                      <span className="font-medium text-gray-900 dark:text-[#E6E6E6]">
                        {formatPrice(cart.shippingPrice.gross.amount)}
                      </span>
                    </div>
                  ) : null}

                  {/* Free shipping voucher row */}
                  {cart.isFreeShipping && !isPostPaid && (
                    <div className="flex justify-between text-sm animate-fade-in-up">
                      <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                        <Icon name="Truck" size={13} />
                        {t('shipping')}
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        رایگان
                      </span>
                    </div>
                  )}

                  {showSeparateTax && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500 dark:text-[#9CA3AF]">{t('tax')}</span>
                      <span className="font-medium text-gray-900 dark:text-[#E6E6E6]">
                        {formatPrice(cart.tax ?? 0)}
                      </span>
                    </div>
                  )}

                  {/* Voucher discount — only shown when a voucher is active */}
                  {voucherDiscount > 0 && (
                    <div className="flex justify-between text-sm animate-fade-in-up">
                      <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                        <Icon name="Tag" size={13} />
                        {t('discount')}
                        {cart.voucherCode && (
                          <span className="font-mono text-xs bg-emerald-100 dark:bg-emerald-500/15 px-1.5 py-0.5 rounded-md tracking-wider">
                            {cart.voucherCode}
                          </span>
                        )}
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        -{formatPrice(voucherDiscount)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Voucher input — sits between line items and total */}
                <div className="mb-5">
                  <VoucherInput currency={cart.currency} />
                </div>

                <div className="border-t border-gray-200 dark:border-white/10 pt-4 mb-6">
                  <div className="flex justify-between">
                    <span className="text-base font-bold text-gray-900 dark:text-[#E6E6E6]">
                      {t('total')}
                    </span>
                    <div className="text-right">
                      <span className="text-xl font-bold text-gray-900 dark:text-[#E6E6E6]">
                        {formatPrice(cart.totalPrice.gross.amount)}
                      </span>
                      {totalSavings > 0 && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {catalogueDiscount > 0 && voucherDiscount > 0
                            ? `${formatPrice(totalSavings)} صرفه‌جویی کردید (کالا ${formatPrice(catalogueDiscount)} + کد ${formatPrice(voucherDiscount)})`
                            : `${formatPrice(totalSavings)} صرفه‌جویی کردید`}
                        </p>
                      )}
                    </div>
                  </div>
                  {/* Optional secondary line: undiscounted total reference */}
                  {catalogueDiscount > 0 && voucherDiscount === 0 && (
                    <p className="text-xs text-gray-400 dark:text-[#6B7280] mt-1 text-end">
                      بدون تخفیف: {formatPrice(undiscountedGross + shippingCost)}
                    </p>
                  )}
                </div>

                {user ? (
                  <button
                    onClick={handleCheckout}
                    className="w-full bg-purple-600 hover:bg-purple-700 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white py-3.5 rounded-xl font-bold transition-all duration-200 shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.45)] active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    {t('proceedToCheckout')}
                  </button>
                ) : (
                  <Link
                    href={`/auth?redirect=/cart`}
                    className="w-full bg-purple-600 hover:bg-purple-700 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white py-3.5 rounded-xl font-bold transition-all duration-200 shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.45)] active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    {t('signInToCheckout')}
                    <Icon name="LogIn" size={20} />
                  </Link>
                )}

                <Link
                  href="/products"
                  className="block text-center text-sm font-medium text-purple-600 dark:text-[#C084FC] hover:text-purple-700 dark:hover:text-[#D8B4FE] mt-4 transition-colors"
                >
                  {t('continueShopping')}
                </Link>
              </div>

              {/* Invoice (Inamad) card */}
              <div className="mt-6">
                <div className="bg-white dark:bg-[#141419]/80 dark:backdrop-blur-xl rounded-2xl border border-gray-200 dark:border-white/10 p-6 shadow-lg shadow-purple-500/5 dark:shadow-[0_0_35px_rgba(0,0,0,0.35)]">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-purple-50 dark:bg-white/5 border border-purple-100 dark:border-white/10">
                      <Icon name="Receipt" size={20} className="text-purple-600 dark:text-[#C084FC]" />
                    </div>
                    <h3 className="font-bold text-lg text-gray-900 dark:text-white">{inv('cardTitle')}</h3>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-[#9CA3AF] leading-6 mb-5">{inv('cardDescription')}</p>
                  <button
                    onClick={() => setInvoiceOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-purple-600 hover:bg-purple-700 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white font-bold shadow-[0_0_25px_rgba(168,85,247,0.35)] hover:shadow-[0_0_35px_rgba(168,85,247,0.5)] transition-all duration-200 active:scale-[0.98]"
                  >
                    <Icon name="FileText" size={18} />
                    {inv('getInvoice')}
                  </button>
                </div>
              </div>

              {/* Extra Info Panels */}
              <div className="mt-6 space-y-4 text-sm">
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-white/5 p-3 rounded-xl transition-all">
                  <Icon name="Truck" size={18} className="text-purple-500 dark:text-purple-400" />
                  <span className="text-gray-600 dark:text-[#9CA3AF]">{t('freeShipping')}</span>
                </div>
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-white/5 p-3 rounded-xl transition-all">
                  <Icon name="Shield" size={18} className="text-purple-500 dark:text-purple-400" />
                  <span className="text-gray-600 dark:text-[#9CA3AF]">{t('secureCheckout')}</span>
                </div>
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-white/5 p-3 rounded-xl transition-all">
                  <Icon name="Headphones" size={18} className="text-purple-500 dark:text-purple-400" />
                  <span className="text-gray-600 dark:text-[#9CA3AF]">{t('support247')}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <EmptyCartContent />
        )}
      </div>

      <CartBenefits />
      <CartRecommendations />
      <CartExpandableSection />
      </div>

      {!isCartEmpty && (
        <StickyCheckoutBar
          itemCount={cart.lines.length}
          total={cart.totalPrice.gross.amount}
          formatPrice={formatPrice}
          isLoggedIn={!!user}
          onCheckout={handleCheckout}
        />
      )}

      {!isCartEmpty && cart && (
        <InvoiceModal
          open={invoiceOpen}
          cart={cart}
          user={user}
          onClose={() => setInvoiceOpen(false)}
        />
      )}
    </div>
  );
}

// ===============================================================================
// CART ITEM CARD
// ===============================================================================

interface CartItemCardProps {
  item: CartLine;
  isProcessing: boolean;
  onQuantityChange: (variantId: string, quantity: number) => void;
  onRemove: (variantId: string) => void;
  formatPrice: (amount: number) => string;
}

function CartItemCard({ item, isProcessing, onQuantityChange, onRemove, formatPrice }: CartItemCardProps) {
  const t = useTranslations('cart');
  const locale = useLocale();
  const product = item.product;
  // The line always shows the gross (tax-included) price — the VAT is baked in.
  const price = product?.grossPrice ?? product?.price ?? 0;
  const originalPriceNet =
    product?.originalPrice && product.originalPrice > (product.price || 0)
      ? product.originalPrice
      : 0;
  const originalPrice = product?.originalPriceGross ?? originalPriceNet;
  const lineTotal = price * item.quantity;
  const maxQuantity = product?.maxQuantityPerCheckout ?? null;
  const atMaxQuantity = maxQuantity != null && maxQuantity > 0 && item.quantity >= maxQuantity;

  return (
    <div className={`
      group relative bg-white dark:bg-[#141419] rounded-2xl 
      border border-gray-200 dark:border-white/10 
      hover:border-purple-300 dark:hover:border-purple-500/30 
      hover:shadow-lg dark:hover:shadow-purple-500/5
      transition-all duration-300 p-3 sm:p-4 md:p-5
      ${isProcessing ? 'opacity-50 pointer-events-none' : ''}
    `}>
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 md:gap-5">
        <div className="flex items-start gap-3 sm:gap-4 md:gap-5">
<Link
                href={product?.slug ? productHref(product, locale) || `/${locale}/product/${product.slug}` : '#'}
            className="relative w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 flex-shrink-0 
              bg-gray-100 dark:bg-[#0c0c0e] rounded-xl overflow-hidden group/image"
          >
            <Image
              src={product?.image || '/no-image.png'}
              alt={product?.name || t('unknownProduct')}
              fill
              className="object-contain p-1.5 sm:p-2 group-hover/image:scale-105 transition-transform duration-300"
              sizes="(max-width: 640px) 80px, 112px"
            />
          </Link>

          <div className="flex-1 min-w-0 pt-0.5">
            <div className="flex items-start justify-between gap-2">
              <Link
href={product?.slug ? productHref(product, locale) || `/${locale}/product/${product.slug}` : '#'}
                className="font-semibold text-gray-900 dark:text-[#E6E6E6] 
                  hover:text-purple-600 dark:hover:text-[#C084FC] 
                  transition-colors line-clamp-2 text-sm sm:text-base md:text-lg
                  break-words"
              >
                {product?.name || t('unknownProduct')}
              </Link>

              {product?.variantName && (
                <span className="block mt-0.5 text-xs text-gray-500 dark:text-[#9CA3AF]">
                  {product.variantName}
                </span>
              )}
              
              <button
                onClick={() => onRemove(item.variantId)}
                className="text-gray-400 dark:text-[#9CA3AF] hover:text-red-500 dark:hover:text-red-400 
                  transition-all flex-shrink-0 p-1 -mt-1 sm:mt-0 active:scale-90 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg"
                aria-label={t('removeItem')}
              >
                <Icon name="Trash2" size={18} />
              </button>
            </div>

            <div className="mt-1 sm:hidden">
              <div className="flex items-baseline gap-2">
                <span className="text-base font-bold text-gray-900 dark:text-[#E6E6E6]">
                  {formatPrice(price)}
                </span>
                {originalPrice > 0 && (
                  <span className="text-xs text-gray-400 dark:text-[#6B7280] line-through">
                    {formatPrice(originalPrice)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 
          sm:ms-auto sm:flex-nowrap
          border-t border-gray-100 dark:border-white/5 pt-3 sm:pt-0 sm:border-t-0
          mt-1 sm:mt-0"
        >
          <div className="hidden sm:flex items-baseline gap-2 flex-wrap">
            <span className="text-lg md:text-xl font-bold text-gray-900 dark:text-[#E6E6E6]">
              {formatPrice(price)}
            </span>
            {originalPrice > 0 && (
              <span className="text-sm text-gray-400 dark:text-[#6B7280] line-through">
                {formatPrice(originalPrice)}
              </span>
            )}
          </div>

          <div dir="ltr" className="flex items-center gap-2 sm:gap-3 
            bg-gray-100 dark:bg-[#0c0c0e] 
            rounded-full border border-gray-200 dark:border-white/10 p-1"
          >
            <button
              onClick={() => onQuantityChange(item.variantId, item.quantity - 1)}
              disabled={item.quantity <= 1 || isProcessing}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-full flex items-center justify-center 
                hover:bg-purple-100 dark:hover:bg-purple-500/20 active:bg-purple-200 dark:active:bg-purple-500/30
                text-gray-700 dark:text-[#E6E6E6] disabled:opacity-40 
                transition-all active:scale-90"
              aria-label={t('decreaseQuantity')}
            >
              <Icon name="Minus" size={14} />
            </button>
            
            <span key={item.quantity} className="w-7 sm:w-8 text-center font-mono text-sm font-bold 
              text-gray-900 dark:text-[#E6E6E6] animate-scale-in"
            >
              {item.quantity}
            </span>
            
            <button
              onClick={() => onQuantityChange(item.variantId, item.quantity + 1)}
              disabled={isProcessing || atMaxQuantity}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-full flex items-center justify-center 
                hover:bg-purple-100 dark:hover:bg-purple-500/20 active:bg-purple-200 dark:active:bg-purple-500/30
                text-gray-700 dark:text-[#E6E6E6] disabled:opacity-40 
                transition-all active:scale-90"
              aria-label={t('increaseQuantity')}
            >
              <Icon name="Plus" size={14} />
            </button>
          </div>

          {atMaxQuantity && (
            <span className="w-full text-[11px] text-amber-600 dark:text-amber-400">
              {t('maxQuantityHint', { count: maxQuantity })}
            </span>
          )}

          <div className="text-end min-w-[70px] sm:min-w-[80px]">
            <div className="text-[10px] sm:text-xs text-gray-400 dark:text-[#9CA3AF] uppercase tracking-wide">
              {t('lineTotal')}
            </div>
            <div className="text-sm sm:text-base md:text-lg font-bold text-gray-900 dark:text-[#E6E6E6]">
              {formatPrice(lineTotal)}
            </div>
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-px 
        bg-gradient-to-r from-transparent via-purple-500/50 to-transparent 
        opacity-0 group-hover:opacity-100 transition-opacity duration-500" 
      />
    </div>
  );
}

// ===============================================================================
// EMPTY CART CONTENT
// ===============================================================================

function EmptyCartContent() {
  const t = useTranslations('cart');
  return (
    <div className="max-w-md mx-auto text-center py-12 animate-fade-in-up">
      <div className="relative w-24 h-24 mx-auto mb-6">
        <div className="absolute inset-0 rounded-full bg-purple-400/15 dark:bg-purple-500/10 animate-ping" />
        <div className="relative w-full h-full bg-gray-100 dark:bg-[#141419] rounded-full flex items-center justify-center border border-gray-200 dark:border-white/10">
          <Icon name="ShoppingCart" size={48} className="text-gray-400 dark:text-[#6B7280]" />
        </div>
      </div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-[#E6E6E6] mb-2">
        {t('emptyTitle')}
      </h2>
      <p className="text-gray-500 dark:text-[#9CA3AF] mb-8">
        {t('emptyDescription')}
      </p>
      <Link
        href="/products"
        className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-700 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white rounded-xl font-medium transition-all shadow-md shadow-purple-600/20 dark:shadow-purple-500/30 active:scale-[0.97]"
      >
        {t('startShopping')}
        <Icon name="ArrowRight" size={20} />
      </Link>
    </div>
  );
}

// ===============================================================================
// SKELETON LOADER (single, enterprise-grade)
// ===============================================================================

function CartPageSkeleton() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#0c0c0e]">
      <div className="bg-gray-50 dark:bg-[#101015] border-b border-gray-200 dark:border-white/10 pt-18 sm:pt-16 pb-4">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse">
              <Icon name="ShoppingCart" size={20} className="text-gray-300 dark:text-gray-700" />
            </div>
            <div>
              <div className="h-6 w-48 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse" />
              <div className="h-3.5 w-24 bg-gray-200 dark:bg-gray-800 rounded mt-1.5 animate-pulse" />
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white dark:bg-[#141419] rounded-2xl border border-gray-200 dark:border-white/10 p-5 animate-pulse">
                <div className="flex gap-4">
                  <div className="w-24 h-24 bg-gray-200 dark:bg-gray-800 rounded-xl" />
                  <div className="flex-1 space-y-3">
                    <div className="h-5 bg-gray-200 dark:bg-gray-800 rounded w-3/4" />
                    <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/4" />
                    <div className="flex items-center gap-3 mt-4">
                      <div className="w-8 h-8 bg-gray-200 dark:bg-gray-800 rounded-full" />
                      <div className="w-8 h-4 bg-gray-200 dark:bg-gray-800 rounded" />
                      <div className="w-8 h-8 bg-gray-200 dark:bg-gray-800 rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white dark:bg-[#141419] rounded-2xl border border-gray-200 dark:border-white/10 p-6 animate-pulse">
            <div className="h-6 bg-gray-200 dark:bg-gray-800 rounded w-1/2 mb-6" />
            <div className="space-y-4 mb-6">
              <div className="flex justify-between">
                <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/3" />
                <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/6" />
              </div>
              <div className="flex justify-between">
                <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/4" />
                <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/6" />
              </div>
            </div>
            <div className="border-t border-gray-200 dark:border-white/10 pt-4 mb-6">
              <div className="flex justify-between">
                <div className="h-5 bg-gray-200 dark:bg-gray-800 rounded w-1/4" />
                <div className="h-6 bg-gray-200 dark:bg-gray-800 rounded w-1/5" />
              </div>
            </div>
            <div className="h-12 bg-gray-200 dark:bg-gray-800 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
