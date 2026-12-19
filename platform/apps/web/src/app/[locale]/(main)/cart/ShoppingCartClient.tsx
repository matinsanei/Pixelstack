"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import SmartImage from "@/shared/ui/SmartImage";
import { formatMoney, intlLocale } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import { useCart } from "@/core/providers/CartContext";
import { useShop } from "@/core/providers/ShopContext";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations, useLocale } from "next-intl";
import { toast } from "sonner";
import CartRecommendations from "./components/CartRecommendations";
import CartBenefits from "./components/CartBenefits";
import CartExpandableSection from "./components/CartExpandableSection";
import EmptyCart from "./components/EmptyCart";
import InvoiceModal from './components/InvoiceModal';
import VoucherInput from './components/VoucherInput';
import { CartLine } from '@/shared/types';
import {
  EmbroideryHoopIcon,
  StitchedBagIcon,
  StitchedLogInIcon,
  StitchedMinusIcon,
  StitchedPercentIcon,
  StitchedPlusIcon,
  StitchedReceiptIcon,
  StitchedShieldIcon,
  StitchedSupportIcon,
  StitchedTagIcon,
  StitchedTrashIcon,
  StitchedTruckIcon,
} from '@/shared/ui/EmbroideryIcons';

export default function ShoppingCartClient() {
  const t = useTranslations('cart');
  const inv = useTranslations('invoice');
  const router = useRouter();
  const { user } = useAuth();
  const { cart, isCartLoaded, updateQuantity, removeFromCart, clearCart } = useCart();
  const locale = useLocale();
  const shop = useShop();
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
  }, [updateQuantity, t]);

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
  }, [removeFromCart, t]);

  const handleClearCart = useCallback(async () => {
    if (!confirm(t('confirmClearCart'))) return;
    try {
      await clearCart();
      toast.success(t('cartCleared'));
    } catch {
      toast.error(t('failedClear'));
    }
  }, [clearCart, t]);

  const handleCheckout = useCallback(() => {
    if (!cart || cart.lines.length === 0) return;
    router.push('/checkout/payment');
  }, [cart, router]);

  const formatPrice = useCallback((amount: number) => {
    return formatMoney(amount, cart?.currency, intlLocale(locale), shop.settings.currency);
  }, [cart?.currency, locale, shop.settings.currency]);

  const subtotalDisplay =
    cart?.grossSubtotal ??
    (cart?.subtotalPrice.gross.amount ?? 0) + (cart?.tax ?? 0);
  const showSeparateTax = false;

  const voucherDiscount = cart?.discount?.amount ?? 0;
  const undiscountedGross = useMemo(() => {
    if (!cart?.lines?.length) return 0;
    return cart.lines.reduce((sum, l) => {
      const p = l.product;
      if (!p) return sum;
      const unitGross = p.grossPrice ?? p.price ?? 0;
      let unitOriginalGross = 0;
      if (p.originalPriceGross && p.originalPriceGross > 0) {
        unitOriginalGross = p.originalPriceGross;
      } else if (p.originalPrice && p.originalPrice > 0) {
        unitOriginalGross = p.originalPrice;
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
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#1c261a] pb-20 lg:pb-0 transition-colors duration-300">
      <div
        className={`transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]${
          contentVisible ? ' opacity-100 translate-y-0' : ' opacity-0 translate-y-1.5'
        }`}
      >
        {/* HEADER */}
        <div className="bg-[#F5F2DF] dark:bg-[#262f25] border-b border-dashed border-[#8CA86E]/60 dark:border-[#5b6258]/70 pt-20 sm:pt-20 pb-4 sm:pb-5">
          <div className="container mx-auto px-4">
            {/* Mobile Layout */}
            <div className="sm:hidden">
              <div className="bg-[#FAF7F2] dark:bg-[#1c261a] rounded-2xl border border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 bg-[#F5F2DF] dark:bg-[#262f25] border border-[#8CA86E]/40 dark:border-[#5b6258]/50 rounded-xl flex items-center justify-center flex-shrink-0 text-[#5B7344] dark:text-[#8CA86E]">
                      <StitchedBagIcon size={20} />
                    </div>
                    <h1 className="text-lg font-medium text-[#172118] dark:text-[#d7d7cb] leading-tight">
                      {t('title')}
                    </h1>
                  </div>

                  {!isCartEmpty && (
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <div className="flex items-center gap-1.5 bg-[#F5F2DF] dark:bg-[#262f25] px-2.5 py-1 rounded-full border border-[#8CA86E]/40 dark:border-[#5b6258]/60">
                        <EmbroideryHoopIcon size={13} className="text-[#5B7344] dark:text-[#8CA86E]" />
                        <span className="text-xs font-medium text-[#172118] dark:text-[#d7d7cb]">
                          {cart.lines.length}
                        </span>
                      </div>
                      <button
                        onClick={handleClearCart}
                        aria-label={t('clearCart')}
                        title={t('clearCart')}
                        className="grid h-8 w-8 place-items-center rounded-full text-[#9c4f3d] dark:text-[#e2a396] hover:bg-[#9c4f3d]/10 active:scale-95 transition-all"
                      >
                        <StitchedTrashIcon size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Desktop Layout */}
            <div className="hidden sm:flex sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 bg-[#FAF7F2] dark:bg-[#1c261a] border border-dashed border-[#8CA86E]/60 dark:border-[#5b6258]/70 rounded-xl flex items-center justify-center text-[#5B7344] dark:text-[#8CA86E]">
                  <StitchedBagIcon size={22} />
                </div>
                <div className="flex items-center gap-3">
                  <h1 className="text-xl md:text-2xl font-medium text-[#172118] dark:text-[#d7d7cb]">
                    {t('title')}
                  </h1>
                  {!isCartEmpty && (
                    <span className="flex items-center gap-1.5 bg-[#FAF7F2] dark:bg-[#1c261a] px-3 py-1 rounded-full border border-[#8CA86E]/40 dark:border-[#5b6258]/60">
                      <EmbroideryHoopIcon size={14} className="text-[#5B7344] dark:text-[#8CA86E]" />
                      <span className="text-xs font-medium text-[#172118] dark:text-[#d7d7cb]">
                        {cart.lines.length} {cart.lines.length === 1 ? t('item') : t('items')}
                      </span>
                    </span>
                  )}
                </div>
              </div>
              {!isCartEmpty && (
                <button
                  onClick={handleClearCart}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#9c4f3d] dark:text-[#e2a396] bg-[#FAF7F2] dark:bg-[#1c261a] hover:bg-[#9c4f3d]/10 rounded-xl transition-colors border border-dashed border-[#9c4f3d]/40 dark:border-[#e2a396]/30"
                >
                  <StitchedTrashIcon size={16} />
                  <span>{t('clearCart')}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* MAIN CONTENT LAYOUT */}
        <div className="container mx-auto px-4 py-8">
          {!isCartEmpty ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
              {/* Cart Items List */}
              <div className="lg:col-span-2 space-y-4">
                {cart.lines.map((line, index) => (
                  <div
                    key={line.variantId}
                    className="animate-fade-in-up"
                    style={{ animationDelay: `${Math.min(index * 80, 400)}ms` }}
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
                <div className="bg-white dark:bg-[#262f25] rounded-2xl border border-dashed border-[#8CA86E]/60 dark:border-[#5b6258]/70 p-6 sticky top-24">
                  <h2 className="text-lg font-medium text-[#172118] dark:text-[#d7d7cb] mb-5 pb-3 border-b border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50">
                    {t('orderSummary')}
                  </h2>

                  {/* Line items breakdown */}
                  <div className="space-y-3 mb-5">
                    {catalogueDiscount > 0 && (
                      <>
                        <div className="flex justify-between text-sm">
                          <span className="text-[#535C52] dark:text-[#d7d7cb]/70">مبلغ بدون تخفیف</span>
                          <span className="font-medium text-[#535C52]/70 dark:text-[#d7d7cb]/50 line-through">
                            {formatPrice(undiscountedGross)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm animate-fade-in-up">
                          <span className="flex items-center gap-1.5 text-[#8c5a2b] dark:text-[#e3b788] font-medium">
                            <StitchedPercentIcon size={14} />
                            تخفیف آثار
                          </span>
                          <span className="font-semibold text-[#8c5a2b] dark:text-[#e3b788]">
                            -{formatPrice(catalogueDiscount)}
                          </span>
                        </div>
                      </>
                    )}

                    <div className="flex justify-between text-sm">
                      <span className="text-[#535C52] dark:text-[#d7d7cb]/75">
                        {t('subtotalItems', { count: cart.lines.length })}
                      </span>
                      <span className="font-medium text-[#172118] dark:text-[#d7d7cb]">
                        {formatPrice(subtotalDisplay)}
                      </span>
                    </div>

                    {isPostPaid ? (
                      <div className="flex justify-between text-sm animate-fade-in-up">
                        <span className="flex items-center gap-1.5 text-[#535C52] dark:text-[#d7d7cb]/75">
                          <StitchedTruckIcon size={15} className="text-[#5B7344] dark:text-[#8CA86E]" />
                          {t('shipping')}
                        </span>
                        <span className="font-medium text-[#172118] dark:text-[#d7d7cb]">
                          {formatPrice(rawShipping)}{' '}
                          <span className="text-xs text-[#535C52] dark:text-[#d7d7cb]/65">(پس‌کرایه)</span>
                        </span>
                      </div>
                    ) : cart.shippingPrice && cart.shippingPrice.gross.amount > 0 && !cart.isFreeShipping ? (
                      <div className="flex justify-between text-sm">
                        <span className="text-[#535C52] dark:text-[#d7d7cb]/75">{t('shipping')}</span>
                        <span className="font-medium text-[#172118] dark:text-[#d7d7cb]">
                          {formatPrice(cart.shippingPrice.gross.amount)}
                        </span>
                      </div>
                    ) : null}

                    {cart.isFreeShipping && !isPostPaid && (
                      <div className="flex justify-between text-sm animate-fade-in-up">
                        <span className="flex items-center gap-1.5 text-[#5B7344] dark:text-[#8CA86E] font-medium">
                          <StitchedTruckIcon size={15} />
                          {t('shipping')}
                        </span>
                        <span className="font-semibold text-[#5B7344] dark:text-[#8CA86E]">
                          رایگان
                        </span>
                      </div>
                    )}

                    {showSeparateTax && (
                      <div className="flex justify-between text-sm">
                        <span className="text-[#535C52] dark:text-[#d7d7cb]/75">{t('tax')}</span>
                        <span className="font-medium text-[#172118] dark:text-[#d7d7cb]">
                          {formatPrice(cart.tax ?? 0)}
                        </span>
                      </div>
                    )}

                    {voucherDiscount > 0 && (
                      <div className="flex justify-between text-sm animate-fade-in-up">
                        <span className="flex items-center gap-1.5 text-[#5B7344] dark:text-[#8CA86E] font-medium">
                          <StitchedTagIcon size={15} />
                          {t('discount')}
                          {cart.voucherCode && (
                            <span className="font-mono text-xs bg-[#F5F2DF] dark:bg-[#1c261a] text-[#172118] dark:text-[#d7d7cb] px-1.5 py-0.5 rounded-md border border-[#8CA86E]/40">
                              {cart.voucherCode}
                            </span>
                          )}
                        </span>
                        <span className="font-semibold text-[#5B7344] dark:text-[#8CA86E]">
                          -{formatPrice(voucherDiscount)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Voucher input */}
                  <div className="mb-5">
                    <VoucherInput currency={cart.currency} />
                  </div>

                  <div className="border-t border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 pt-4 mb-6">
                    <div className="flex justify-between items-baseline gap-2">
                      <span className="text-base font-medium text-[#172118] dark:text-[#d7d7cb]">
                        {t('total')}
                      </span>
                      <div className="text-end">
                        <span className="text-xl font-semibold text-[#172118] dark:text-[#d7d7cb]">
                          {formatPrice(cart.totalPrice.gross.amount)}
                        </span>
                        {totalSavings > 0 && (
                          <p className="text-xs text-[#5B7344] dark:text-[#8CA86E] mt-0.5">
                            {catalogueDiscount > 0 && voucherDiscount > 0
                              ? `${formatPrice(totalSavings)} صرفه‌جویی کردید (کالا ${formatPrice(catalogueDiscount)} + کد ${formatPrice(voucherDiscount)})`
                              : `${formatPrice(totalSavings)} صرفه‌جویی کردید`}
                          </p>
                        )}
                      </div>
                    </div>
                    {catalogueDiscount > 0 && voucherDiscount === 0 && (
                      <p className="text-xs text-[#535C52] dark:text-[#d7d7cb]/60 mt-1 text-end">
                        بدون تخفیف: {formatPrice(undiscountedGross + shippingCost)}
                      </p>
                    )}
                  </div>

                  {user ? (
                    <button
                      onClick={handleCheckout}
                      className="w-full h-12 bg-[#5B7344] hover:bg-[#4a5f36] text-[#FAF7F2] rounded-xl font-medium transition-colors duration-200 flex items-center justify-center gap-2"
                    >
                      {t('proceedToCheckout')}
                    </button>
                  ) : (
                    <Link
                      href={`/auth?redirect=/cart`}
                      className="w-full h-12 bg-[#5B7344] hover:bg-[#4a5f36] text-[#FAF7F2] rounded-xl font-medium transition-colors duration-200 flex items-center justify-center gap-2"
                    >
                      <span>{t('signInToCheckout')}</span>
                      <StitchedLogInIcon size={18} />
                    </Link>
                  )}

                  <div className="mt-3.5 flex gap-2">
                    <Link
                      href="/products"
                      className="flex-1 inline-flex items-center justify-center rounded-xl border border-[#172118]/15 dark:border-[#5b6258] bg-[#FAF7F2] dark:bg-[#1c261a] px-3 py-2.5 text-sm font-medium text-[#172118] dark:text-[#d7d7cb] hover:bg-[#F5F2DF] dark:hover:bg-[#363e33] transition-colors text-center"
                    >
                      {t('continueShopping')}
                    </Link>
                    <button
                      onClick={() => setInvoiceOpen(true)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F5F2DF] dark:bg-[#1c261a] border border-dashed border-[#8CA86E]/60 dark:border-[#5b6258]/70 px-3 py-2.5 text-sm font-medium text-[#172118] dark:text-[#d7d7cb] hover:border-[#5B7344] dark:hover:border-[#8CA86E] transition-colors"
                      title={inv('cardDescription')}
                    >
                      <StitchedReceiptIcon size={16} className="text-[#5B7344] dark:text-[#8CA86E]" />
                      <span>{inv('getInvoice')}</span>
                    </button>
                  </div>
                </div>

                {/* Extra Atelier Info Panels */}
                <div className="mt-5 space-y-3 text-sm">
                  <div className="flex items-center gap-3 bg-[#F5F2DF] dark:bg-[#262f25] border border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50 p-3.5 rounded-xl">
                    <StitchedTruckIcon size={18} className="text-[#5B7344] dark:text-[#8CA86E] flex-shrink-0" />
                    <span className="text-[#172118] dark:text-[#d7d7cb]/85">{t('freeShipping')}</span>
                  </div>
                  <div className="flex items-center gap-3 bg-[#F5F2DF] dark:bg-[#262f25] border border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50 p-3.5 rounded-xl">
                    <StitchedShieldIcon size={18} className="text-[#5B7344] dark:text-[#8CA86E] flex-shrink-0" />
                    <span className="text-[#172118] dark:text-[#d7d7cb]/85">{t('secureCheckout')}</span>
                  </div>
                  <div className="flex items-center gap-3 bg-[#F5F2DF] dark:bg-[#262f25] border border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50 p-3.5 rounded-xl">
                    <StitchedSupportIcon size={18} className="text-[#5B7344] dark:text-[#8CA86E] flex-shrink-0" />
                    <span className="text-[#172118] dark:text-[#d7d7cb]/85">{t('support247')}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <EmptyCart />
          )}
        </div>

        <CartBenefits />
        <CartRecommendations />
        <CartExpandableSection />
      </div>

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
    <div
      className={`group relative bg-white dark:bg-[#262f25] rounded-2xl border border-[#172118]/10 dark:border-[#5b6258]/50 hover:border-[#8CA86E]/70 dark:hover:border-[#8CA86E]/60 transition-colors duration-200 p-4 sm:p-5 ${
        isProcessing ? 'opacity-50 pointer-events-none' : ''
      }`}
    >
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex items-start gap-4">
          <Link
            href={product?.slug ? productHref(product) || `/product/${product.slug}` : '#'}
            locale={locale}
            className="relative w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 flex-shrink-0 bg-[#F4F2EC] dark:bg-[#1c261a] rounded-xl overflow-hidden border border-[#172118]/10 dark:border-[#5b6258]/40"
          >
            <SmartImage
              src={product?.image || undefined}
              alt={product?.name || t('unknownProduct')}
              fill
              className="object-cover group-hover:opacity-95 transition-opacity duration-200"
              sizes="(max-width: 640px) 80px, 112px"
            />
          </Link>

          <div className="flex-1 min-w-0 pt-0.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Link
                  href={product?.slug ? productHref(product) || `/product/${product.slug}` : '#'}
                  locale={locale}
                  className="font-medium text-[#172118] dark:text-[#d7d7cb] hover:text-[#5B7344] dark:hover:text-[#8CA86E] transition-colors line-clamp-2 text-sm sm:text-base break-words"
                >
                  {product?.name || t('unknownProduct')}
                </Link>

                {product?.variantName && (
                  <span className="block mt-1 text-xs text-[#535C52] dark:text-[#d7d7cb]/70">
                    {product.variantName}
                  </span>
                )}
              </div>

              <button
                onClick={() => onRemove(item.variantId)}
                className="text-[#535C52] dark:text-[#d7d7cb]/65 hover:text-[#9c4f3d] dark:hover:text-[#e2a396] transition-colors flex-shrink-0 p-1.5 -mt-1 sm:mt-0 hover:bg-[#9c4f3d]/10 rounded-lg"
                aria-label={t('removeItem')}
              >
                <StitchedTrashIcon size={17} />
              </button>
            </div>

            <div className="mt-2 sm:hidden">
              <div className="flex items-baseline gap-2">
                <span className="text-base font-semibold text-[#172118] dark:text-[#d7d7cb]">
                  {formatPrice(price)}
                </span>
                {originalPrice > 0 && (
                  <span className="text-xs text-[#535C52]/70 dark:text-[#d7d7cb]/50 line-through">
                    {formatPrice(originalPrice)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:ms-auto sm:flex-nowrap border-t border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50 pt-3 sm:pt-0 sm:border-t-0 mt-1 sm:mt-0">
          <div className="hidden sm:flex items-baseline gap-2 flex-wrap">
            <span className="text-lg font-semibold text-[#172118] dark:text-[#d7d7cb]">
              {formatPrice(price)}
            </span>
            {originalPrice > 0 && (
              <span className="text-sm text-[#535C52]/70 dark:text-[#d7d7cb]/50 line-through">
                {formatPrice(originalPrice)}
              </span>
            )}
          </div>

          <div
            dir="ltr"
            className="flex items-center gap-2 bg-[#F5F2DF] dark:bg-[#1c261a] rounded-full border border-[#8CA86E]/40 dark:border-[#5b6258]/60 p-1"
          >
            <button
              onClick={() => onQuantityChange(item.variantId, item.quantity - 1)}
              disabled={item.quantity <= 1 || isProcessing}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white dark:hover:bg-[#363e33] text-[#172118] dark:text-[#d7d7cb] disabled:opacity-40 transition-colors"
              aria-label={t('decreaseQuantity')}
            >
              <StitchedMinusIcon size={14} />
            </button>

            <span
              key={item.quantity}
              className="w-7 text-center font-mono text-sm font-semibold text-[#172118] dark:text-[#d7d7cb]"
            >
              {item.quantity}
            </span>

            <button
              onClick={() => onQuantityChange(item.variantId, item.quantity + 1)}
              disabled={isProcessing || atMaxQuantity}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white dark:hover:bg-[#363e33] text-[#172118] dark:text-[#d7d7cb] disabled:opacity-40 transition-colors"
              aria-label={t('increaseQuantity')}
            >
              <StitchedPlusIcon size={14} />
            </button>
          </div>

          {atMaxQuantity && (
            <span className="w-full text-[11px] text-[#8c5a2b] dark:text-[#e3b788]">
              {t('maxQuantityHint', { count: maxQuantity })}
            </span>
          )}

          <div className="text-end min-w-[76px] sm:min-w-[88px]">
            <div className="text-[11px] text-[#535C52] dark:text-[#d7d7cb]/65">
              {t('lineTotal')}
            </div>
            <div className="text-sm sm:text-base font-semibold text-[#172118] dark:text-[#d7d7cb]">
              {formatPrice(lineTotal)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ===============================================================================
// SKELETON LOADER
// ===============================================================================

function CartPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#1c261a]">
      <div className="bg-[#F5F2DF] dark:bg-[#262f25] border-b border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 pt-20 pb-5">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-[#FAF7F2] dark:bg-[#1c261a] rounded-xl flex items-center justify-center animate-pulse">
              <StitchedBagIcon size={20} className="text-[#8CA86E]/50 dark:text-[#5b6258]" />
            </div>
            <div>
              <div className="h-6 w-40 bg-[#FAF7F2] dark:bg-[#1c261a] rounded-lg animate-pulse" />
              <div className="h-3.5 w-24 bg-[#FAF7F2] dark:bg-[#1c261a] rounded mt-1.5 animate-pulse" />
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#262f25] rounded-2xl border border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50 p-5 animate-pulse"
              >
                <div className="flex gap-4">
                  <div className="w-24 h-24 bg-[#F5F2DF] dark:bg-[#1c261a] rounded-xl" />
                  <div className="flex-1 space-y-3">
                    <div className="h-5 bg-[#F5F2DF] dark:bg-[#1c261a] rounded w-3/4" />
                    <div className="h-4 bg-[#F5F2DF] dark:bg-[#1c261a] rounded w-1/4" />
                    <div className="flex items-center gap-3 mt-4">
                      <div className="w-8 h-8 bg-[#F5F2DF] dark:bg-[#1c261a] rounded-full" />
                      <div className="w-8 h-4 bg-[#F5F2DF] dark:bg-[#1c261a] rounded" />
                      <div className="w-8 h-8 bg-[#F5F2DF] dark:bg-[#1c261a] rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white dark:bg-[#262f25] rounded-2xl border border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50 p-6 animate-pulse">
            <div className="h-6 bg-[#F5F2DF] dark:bg-[#1c261a] rounded w-1/2 mb-6" />
            <div className="space-y-4 mb-6">
              <div className="flex justify-between">
                <div className="h-4 bg-[#F5F2DF] dark:bg-[#1c261a] rounded w-1/3" />
                <div className="h-4 bg-[#F5F2DF] dark:bg-[#1c261a] rounded w-1/6" />
              </div>
              <div className="flex justify-between">
                <div className="h-4 bg-[#F5F2DF] dark:bg-[#1c261a] rounded w-1/4" />
                <div className="h-4 bg-[#F5F2DF] dark:bg-[#1c261a] rounded w-1/6" />
              </div>
            </div>
            <div className="border-t border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50 pt-4 mb-6">
              <div className="flex justify-between">
                <div className="h-5 bg-[#F5F2DF] dark:bg-[#1c261a] rounded w-1/4" />
                <div className="h-6 bg-[#F5F2DF] dark:bg-[#1c261a] rounded w-1/5" />
              </div>
            </div>
            <div className="h-12 bg-[#F5F2DF] dark:bg-[#1c261a] rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
