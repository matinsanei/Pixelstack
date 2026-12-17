"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAuth } from "@/core/providers/AuthContext";
import Icon from "@/shared/ui/AppIcon";
import { formatMoney } from "@/lib/format-money";

const API_BASE_URL =
    typeof window === "undefined"
        ? process.env.API_BASE_URL || "http://custom-api:3000"
        : process.env.NEXT_PUBLIC_API_URL || "";

// ─── Types ───────────────────────────────────────────────────────────────────
interface OrderTransaction {
    id: string;
    status: "pending" | "processing" | "success" | "failed" | "refunded" | "refunding";
    amount: number;
    currency: string;
    createdAt: string;
    paidAt?: string | null;
    gatewayTxId?: string | null;
    gatewaySlug: string;
    gatewayName: string;
    redirectUrl?: string | null;
}

interface OrderData {
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    totalAmount: number;
    currency: string;
    createdAt: string;
    shippingCost: number;
    discountAmount: number;
    subtotal: number;
    metadata?: Record<string, any>;
    isExpired?: boolean;
    expiryDays?: number;
}

interface OrderDetailState {
    order: OrderData;
    transactions: OrderTransaction[];
    latestTransaction: OrderTransaction | null;
    resumable: boolean;
    resumeReason: "no_transaction" | "active_intent" | "expired_intent" | "failed_transaction" | "order_expired" | null;
}

// ─── Status config ────────────────────────────────────────────────────────────
const paymentStatusConfig: Record<string, { label: string; color: string; bg: string; icon: string }> = {
    unpaid: {
        label: "statusUnpaid",
        color: "text-amber-700 dark:text-amber-300",
        bg: "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800",
        icon: "Clock",
    },
    paid: {
        label: "statusPaid",
        color: "text-emerald-700 dark:text-emerald-300",
        bg: "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800",
        icon: "CheckCircle",
    },
    refunded: {
        label: "statusRefunded",
        color: "text-zinc-900 dark:text-zinc-300",
        bg: "bg-zinc-50 dark:bg-white/20 border-zinc-200 dark:border-zinc-700",
        icon: "RotateCcw",
    },
    cod_pending: {
        label: "statusCodPending",
        color: "text-zinc-900 dark:text-zinc-300",
        bg: "bg-zinc-50 dark:bg-white/20 border-zinc-200 dark:border-zinc-700",
        icon: "Banknote",
    },
    paid_but_saleor_failed: {
        label: "statusPaidButFailed",
        color: "text-orange-700 dark:text-orange-300",
        bg: "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800",
        icon: "AlertCircle",
    },
};

const orderStatusConfig: Record<string, { label: string; step: number }> = {
    pending: { label: "pending", step: 1 },
    processing: { label: "processing", step: 2 },
    shipped: { label: "shipped", step: 3 },
    delivered: { label: "delivered", step: 4 },
    cancelled: { label: "cancelled", step: 0 },
};

const txStatusConfig: Record<string, { label: string; color: string; icon: string }> = {
    pending: { label: "txPending", color: "text-amber-600 dark:text-amber-400", icon: "Clock" },
    processing: { label: "txProcessing", color: "text-zinc-900 dark:text-white", icon: "Loader2" },
    success: { label: "txSuccess", color: "text-emerald-600 dark:text-emerald-400", icon: "CheckCircle2" },
    failed: { label: "txFailed", color: "text-red-600 dark:text-red-400", icon: "XCircle" },
    refunded: { label: "txRefunded", color: "text-zinc-900 dark:text-white", icon: "RotateCcw" },
};

// ─── Component ───────────────────────────────────────────────────────────────
interface Props {
    orderId: string;
    locale: string;
}

export default function OrderDetailClient({ orderId, locale }: Props) {
    const t = useTranslations("dashboard.orderDetail");
    const { accessToken } = useAuth();
    const router = useRouter();

    const [data, setData] = useState<OrderDetailState | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [resuming, setResuming] = useState(false);
    const [resumeError, setResumeError] = useState<string | null>(null);
    const [availableGateways, setAvailableGateways] = useState<{ id: string; slug: string; name: string }[]>([]);
    const [selectedGateway, setSelectedGateway] = useState<string>("");
    const [showGatewayPicker, setShowGatewayPicker] = useState(false);
    const [retryingFinalize, setRetryingFinalize] = useState(false);
    const [retryFinalizeError, setRetryFinalizeError] = useState<string | null>(null);
    const [retryFinalizeSuccess, setRetryFinalizeSuccess] = useState(false);

    // ── Fetch order detail ──────────────────────────────────────────────────────
    const fetchOrderDetail = useCallback(async () => {
        if (!accessToken) return;
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${API_BASE_URL}/api/payments/order/${orderId}/status`, {
                headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || `HTTP ${res.status}`);
            }
            const json = await res.json();
            setData(json.data);
        } catch (e: any) {
            setError(e.message || t("loadError"));
        } finally {
            setLoading(false);
        }
    }, [accessToken, orderId, t]);

    // ── Fetch gateways for picker ───────────────────────────────────────────────
    // Returns null when the list cannot be loaded, so callers never mistake a
    // failed request for "no gateways available".
    const fetchGateways = useCallback(async (currency?: string): Promise<any[] | null> => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/payments/gateways`);
            if (!res.ok) return null;
            const json = await res.json();
            const gws = (json.data || [])
                .filter((g: any) => g.slug !== "cod")
                // Only offer gateways that transact the order currency: a
                // mismatch would send the amount to the wrong currency.
                .filter((g: any) =>
                    !currency ||
                    !Array.isArray(g.supportedCurrencies) ||
                    g.supportedCurrencies.length === 0 ||
                    g.supportedCurrencies.includes(currency)
                );
            setAvailableGateways(gws);
            if (gws.length > 0) setSelectedGateway(gws[0].slug);
            return gws;
        } catch {
            return null;
        }
    }, []);

    useEffect(() => {
        fetchOrderDetail();
    }, [fetchOrderDetail]);

    // ── Retry Saleor finalization only (paid_but_saleor_failed) ────────────────
    // Never goes to the gateway - only calls OrderFinalizer
    const handleRetryFinalize = async () => {
        if (!accessToken || !data) return;
        setRetryingFinalize(true);
        setRetryFinalizeError(null);
        try {
            const res = await fetch(`${API_BASE_URL}/api/payments/retry-finalize/${orderId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(json.error || `HTTP ${res.status}`);
            }
            if (json.data?.alreadyFinalized) {
                setRetryFinalizeSuccess(true);
                await fetchOrderDetail();
                return;
            }
            if (json.data?.finalized) {
                setRetryFinalizeSuccess(true);
                await fetchOrderDetail();
                return;
            }
            throw new Error(t("retryFinalize.unknownError"));
        } catch (e: any) {
            setRetryFinalizeError(e.message || t("retryFinalize.error"));
        } finally {
            setRetryingFinalize(false);
        }
    };

    // ── Resume / retry payment ──────────────────────────────────────────────────
    const handleResumePayment = async (gatewayOverride?: string) => {
        if (!accessToken || !data) return;
        setResuming(true);
        setResumeError(null);
        try {
            const body: any = { locale };
            const gatewaysList = availableGateways.length > 0
                ? availableGateways
                : await fetchGateways(data?.order?.currency);
            if (!gatewaysList) {
                throw new Error("Could not load payment gateways. Please retry.");
            }
            const latestSlug = data.latestTransaction?.gatewaySlug;
            const latestEligible = latestSlug && gatewaysList.some((g: any) => g.slug === latestSlug)
                ? latestSlug
                : undefined;
            const fallbackGateway = selectedGateway || gatewaysList[0]?.slug || undefined;
            const gwSlug = gatewayOverride ?? (latestEligible || fallbackGateway);
            if (gwSlug) body.gatewaySlug = gwSlug;

            const res = await fetch(`${API_BASE_URL}/api/payments/resume/${orderId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(body),
            });

            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.error || `HTTP ${res.status}`);
            }

            const redirectUrl = json.data?.redirectUrl;
            if (redirectUrl) {
                window.location.href = redirectUrl;
            } else {
                throw new Error(t("noRedirectUrl"));
            }
        } catch (e: any) {
            setResumeError(e.message || t("resumeError"));
            setResuming(false);
        }
    };

    // ── Loading skeleton ────────────────────────────────────────────────────────
    if (loading) {
        return (
            <div className="max-w-2xl mx-auto px-4 py-3 lg:py-6">
                <div className="animate-pulse space-y-4">
                    <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
                    <div className="h-40 bg-gray-200 dark:bg-gray-700 rounded-2xl" />
                    <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded-2xl" />
                    <div className="h-24 bg-gray-200 dark:bg-gray-700 rounded-2xl" />
                </div>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="max-w-2xl mx-auto">
                {/* Mobile header — outside padded container so sticky works */}
                <div className="lg:hidden sticky top-0 z-20 bg-white/95 dark:bg-[#1c1c22]/95 backdrop-blur-sm border-b border-gray-200 dark:border-white/10 px-4">
                    <div className="flex items-center justify-between h-12">
                        <button
                            onClick={() => router.push(`/${locale}/dashboard`)}
                            className="p-2 -ms-2 text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg transition-colors"
                        >
                            <Icon name="ArrowRight" className="w-5 h-5" />
                        </button>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white">{t("back")}</span>
                        <div className="w-9" />
                    </div>
                </div>
                <div className="px-4 py-3 lg:py-6">
                <button
                    onClick={() => router.back()}
                    className="hidden lg:flex items-center gap-2 text-sm text-gray-500 dark:text-zinc-400 mb-4 hover:text-gray-700 dark:hover:text-zinc-200 transition-colors"
                >
                    <Icon name="ArrowRight" className="w-4 h-4" />
                    {t("back")}
                </button>
                <div className="bg-red-50 dark:bg-red-900/15 border border-red-200 dark:border-red-800/50 rounded-2xl p-6 text-center">
                    <Icon name="AlertCircle" className="w-10 h-10 text-red-500 mx-auto mb-3" />
                    <p className="text-red-700 dark:text-red-300 font-medium">{error || t("notFound")}</p>
                    <button
                        onClick={fetchOrderDetail}
                        className="mt-4 px-4 py-2 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-sm hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
                    >
                        {t("retry")}
                    </button>
                </div>
                </div>
            </div>
        );
    }

    const { order, transactions, latestTransaction, resumable, resumeReason } = data;
    const psConfig = paymentStatusConfig[order.paymentStatus] || paymentStatusConfig.unpaid;
    const osConfig = orderStatusConfig[order.status] || { label: order.status, step: 1 };
    const isUnpaid = order.paymentStatus === "unpaid";
    const isCancelled = order.status === "cancelled";

    // Timeline steps
    const timelineSteps = [
        { key: "pending", label: t("timeline.pending"), icon: "ShoppingBag" },
        { key: "paid", label: t("timeline.paid"), icon: "CreditCard" },
        { key: "processing", label: t("timeline.processing"), icon: "Package" },
        { key: "shipped", label: t("timeline.shipped"), icon: "Truck" },
        { key: "delivered", label: t("timeline.delivered"), icon: "CheckCircle" },
    ];

    return (
        <div className="max-w-2xl mx-auto">
            {/* ── Mobile navbar — sticky, outside padded container so it sticks to viewport */}
            <div className="lg:hidden sticky top-0 z-20 bg-white/95 dark:bg-[#1c1c22]/95 backdrop-blur-sm border-b border-gray-200 dark:border-white/10 px-4">
                <div className="flex items-center justify-between h-12 max-w-2xl mx-auto">
                    <button
                        onClick={() => router.push(`/${locale}/dashboard`)}
                        className="p-2 -ms-2 text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <Icon name="ArrowRight" className="w-5 h-5" />
                    </button>
                    <span className="text-sm font-semibold text-gray-900 dark:text-white truncate max-w-[60%]">{order.orderNumber}</span>
                    <div className="w-9" />
                </div>
            </div>
            <div className="px-4 py-3 lg:py-6 space-y-3">

            {/* ── Header (desktop) ── */}
            <div className="hidden lg:flex items-center justify-between">
                <button
                    onClick={() => router.push(`/${locale}/dashboard`)}
                    className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
                >
                    <Icon name="ArrowRight" className="w-4 h-4" />
                    {t("back")}
                </button>
                <span className="text-xs text-gray-400 dark:text-gray-500">
                    {t("placedOn", { date: new Date(order.createdAt).toLocaleDateString(locale === "en" ? "en-US" : "fa-IR") })}
                </span>
            </div>
            {/* Mobile inline header */}
            <div className="flex lg:hidden items-center justify-between -mt-2">
                <span className="text-xs text-gray-400 dark:text-gray-500">
                    {t("placedOn", { date: new Date(order.createdAt).toLocaleDateString(locale === "en" ? "en-US" : "fa-IR") })}
                </span>
            </div>

            {/* ── Order Header Card ── */}
            <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                        <h1 className="text-lg font-bold text-gray-900 dark:text-white">{order.orderNumber}</h1>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                            {new Date(order.createdAt).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                        </p>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border ${psConfig.bg} ${psConfig.color}`}>
                        <Icon name={psConfig.icon as any} className="w-3.5 h-3.5" />
                        {t(`status.${order.paymentStatus}` as any)}
                    </span>
                </div>

                {/* Financial summary */}
                <div className="space-y-2 pt-4 border-t border-gray-100 dark:border-white/10">
                    {order.subtotal > 0 && (
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500 dark:text-gray-400">{t("summary.subtotal")}</span>
                            <span className="text-gray-700 dark:text-gray-300">
                                {formatMoney(order.subtotal, order.currency, locale === "en" ? "en-US" : "fa-IR")}
                            </span>
                        </div>
                    )}
                    {order.shippingCost > 0 && (
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500 dark:text-gray-400">{t("summary.shipping")}</span>
                            <span className="text-gray-700 dark:text-gray-300">
                                {formatMoney(order.shippingCost, order.currency, locale === "en" ? "en-US" : "fa-IR")}
                            </span>
                        </div>
                    )}
                    {order.discountAmount > 0 && (
                        <div className="flex justify-between text-sm">
                            <span className="text-emerald-600 dark:text-emerald-400">{t("summary.discount")}</span>
                            <span className="text-emerald-600 dark:text-emerald-400">
                                -{formatMoney(order.discountAmount, order.currency, locale === "en" ? "en-US" : "fa-IR")}
                            </span>
                        </div>
                    )}
                    <div className="flex justify-between items-center pt-2 border-t border-gray-100 dark:border-white/10">
                        <span className="font-semibold text-gray-900 dark:text-white">{t("summary.total")}</span>
                        <span className="text-lg font-bold text-gray-900 dark:text-white">
                            {formatMoney(order.totalAmount, order.currency, locale === "en" ? "en-US" : "fa-IR")}
                        </span>
                    </div>
                </div>
            </div>

            {/* ── Expired Order Banner ── */}
            {isUnpaid && !isCancelled && !resumable && data.resumeReason === "order_expired" && (
                <div className="bg-orange-50 dark:bg-orange-900/10 border border-orange-200 dark:border-orange-800/50 rounded-2xl p-5">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center flex-shrink-0">
                            <Icon name="TimerOff" className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-orange-800 dark:text-orange-200 text-sm">
                                {t("expired.title")}
                            </h3>
                            <p className="text-orange-700 dark:text-orange-300 text-xs mt-1">
                                {t("expired.description", { days: order.expiryDays ?? 3 })}
                            </p>
                            <button
                                onClick={() => router.push(`/${locale}/cart`)}
                                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors"
                            >
                                <Icon name="ShoppingCart" className="w-3.5 h-3.5" />
                                {t("expired.newCheckout")}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Unpaid Action Banner ── */}
            {isUnpaid && !isCancelled && resumable && (
                <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/50 rounded-2xl p-5">
                    <div className="flex items-start gap-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center flex-shrink-0">
                            <Icon name="AlertTriangle" className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-amber-800 dark:text-amber-200 text-sm">
                                {t("unpaid.title")}
                            </h3>
                            <p className="text-amber-700 dark:text-amber-300 text-xs mt-1">
                                {resumeReason === "active_intent" ? t("unpaid.activeIntent") : t("unpaid.description")}
                            </p>
                        </div>
                    </div>

                    {/* Resume error */}
                    {resumeError && (
                        <div className="mb-3 px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                            <Icon name="XCircle" className="w-3.5 h-3.5 flex-shrink-0" />
                            {resumeError}
                        </div>
                    )}

                    {/* Gateway picker (only when no previous tx or user explicitly wants to change) */}
                    {(resumeReason === "no_transaction" || showGatewayPicker) && availableGateways.length > 1 && (
                        <div className="mb-3">
                            <label className="text-xs font-medium text-amber-800 dark:text-amber-200 mb-1.5 block">
                                {t("unpaid.selectGateway")}
                            </label>
                            <div className="flex gap-2 flex-wrap">
                                {availableGateways.map((gw) => (
                                    <button
                                        key={gw.slug}
                                        onClick={() => setSelectedGateway(gw.slug)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${selectedGateway === gw.slug
                                            ? "bg-amber-600 text-white border-amber-600"
                                            : "bg-white dark:bg-[#2a2a30] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:border-amber-400"
                                            }`}
                                    >
                                        {gw.name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="flex gap-2 flex-wrap">
                        {/* Main CTA */}
                        <button
                            onClick={() =>
                                // The handler loads the gateway list once when it
                                // is still empty, so a second fetch cannot fail
                                // after the first one succeeded.
                                handleResumePayment(
                                    resumeReason === "no_transaction"
                                        ? selectedGateway || undefined
                                        : undefined
                                )
                            }
                            disabled={resuming}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-semibold text-sm transition-all transform hover:scale-[1.01] active:scale-[0.99] shadow-md hover:shadow-lg"
                        >
                            {resuming ? (
                                <Icon name="Loader2" className="w-4 h-4 animate-spin" />
                            ) : (
                                <Icon name="CreditCard" className="w-4 h-4" />
                            )}
                            {resuming ? t("unpaid.redirecting") : resumeReason === "active_intent" ? t("unpaid.continuePayment") : t("unpaid.retryPayment")}
                        </button>

                        {/* Change gateway button (only if prev tx exists) */}
                        {latestTransaction && !showGatewayPicker && resumeReason !== "no_transaction" && (
                            <button
                                onClick={() => { fetchGateways(data?.order?.currency); setShowGatewayPicker(true); }}
                                className="px-4 py-3 rounded-xl bg-white dark:bg-[#2a2a30] border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm font-medium hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
                            >
                                {t("unpaid.changeGateway")}
                            </button>
                        )}

                        {/* If they selected a different gateway */}
                        {showGatewayPicker && selectedGateway && selectedGateway !== latestTransaction?.gatewaySlug && (
                            <button
                                onClick={() => handleResumePayment(selectedGateway)}
                                disabled={resuming}
                                className="px-4 py-3 rounded-xl bg-amber-100 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-sm font-medium hover:bg-amber-200 transition-colors disabled:opacity-60"
                            >
                                {t("unpaid.payWithSelected")}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {order.paymentStatus === "paid_but_saleor_failed" && (
                <div className="bg-orange-50 dark:bg-orange-900/10 border border-orange-200 dark:border-orange-800/50 rounded-2xl p-5">
                    <div className="flex items-start gap-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center flex-shrink-0">
                            <Icon name="AlertTriangle" className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                        </div>
                        <div className="flex-1">
                            <h3 className="font-semibold text-orange-800 dark:text-orange-200 text-sm">
                                {t("retryFinalize.title")}
                            </h3>
                            <p className="text-orange-700 dark:text-orange-300 text-xs mt-1 leading-relaxed">
                                {t("retryFinalize.description")}
                            </p>
                            <p className="text-orange-600 dark:text-orange-400 text-[11px] mt-2">
                                {t("retryFinalize.walletNote")}
                            </p>
                        </div>
                    </div>

                    {retryFinalizeError && (
                        <div className="mb-3 px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                            <Icon name="XCircle" className="w-3.5 h-3.5 flex-shrink-0" />
                            {retryFinalizeError}
                        </div>
                    )}
                    {retryFinalizeSuccess && (
                        <div className="mb-3 px-3 py-2 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                            <Icon name="CheckCircle" className="w-3.5 h-3.5 flex-shrink-0" />
                            {t("retryFinalize.success")}
                        </div>
                    )}

                    <button
                        onClick={handleRetryFinalize}
                        disabled={retryingFinalize || retryFinalizeSuccess}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-semibold text-sm transition-all shadow-md"
                    >
                        {retryingFinalize ? (
                            <Icon name="Loader2" className="w-4 h-4 animate-spin" />
                        ) : retryFinalizeSuccess ? (
                            <Icon name="CheckCircle" className="w-4 h-4" />
                        ) : (
                            <Icon name="RefreshCw" className="w-4 h-4" />
                        )}
                        {retryingFinalize ? t("retryFinalize.retrying") : retryFinalizeSuccess ? t("retryFinalize.done") : t("retryFinalize.action")}
                    </button>
                    <p className="text-[11px] text-orange-600/70 dark:text-orange-400/60 mt-2 text-center">
                        {t("retryFinalize.noChargeHint")}
                    </p>
                </div>
            )}

            {/* ── Cancelled banner ── */}
            {isCancelled && (
                <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/50 rounded-2xl p-5 flex items-center gap-3">
                    <Icon name="XCircle" className="w-5 h-5 text-red-500 dark:text-red-400 flex-shrink-0" />
                    <p className="text-sm text-red-700 dark:text-red-300">{t("cancelled.description")}</p>
                </div>
            )}

            {/* ── Order status timeline (not cancelled, not pure unpaid with no tx) ── */}
            {!isCancelled && order.paymentStatus !== "unpaid" && (
                <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                    <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">{t("orderStatusTitle")}</h2>
                    <div className="relative">
                        <div className="absolute top-5 left-0 right-0 h-0.5 bg-gray-100 dark:bg-white/5 mx-8" />
                        <div className="flex justify-between relative">
                            {timelineSteps.map((step, idx) => {
                                const done = osConfig.step > idx;
                                const active = osConfig.step === idx + 1;
                                return (
                                    <div key={step.key} className="flex flex-col items-center gap-2 flex-1">
                                        <div
                                            className={`w-10 h-10 rounded-full flex items-center justify-center relative z-10 transition-colors ${done
                                                ? "bg-emerald-500 text-white"
                                                : active
                                                    ? "bg-zinc-900 text-white ring-4 ring-zinc-400 dark:ring-white/30"
                                                    : "bg-gray-100 dark:bg-[#2a2a30] text-gray-400 dark:text-gray-600"
                                                }`}
                                        >
                                            <Icon name={step.icon as any} className="w-4 h-4" />
                                        </div>
                                        <span className={`text-xs font-medium text-center ${done || active ? "text-gray-900 dark:text-white" : "text-gray-400 dark:text-gray-600"}`}>
                                            {step.label}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* ── Transactions History ── */}
            {transactions.length > 0 && (
                <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                    <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">{t("transactions.title")}</h2>
                    <div className="space-y-2">
                        {transactions.map((tx, idx) => {
                            const txCfg = txStatusConfig[tx.status] || txStatusConfig.pending;
                            const isLatest = idx === 0;
                            return (
                                <div
                                    key={tx.id}
                                    className={`flex items-center justify-between p-3 rounded-xl border ${isLatest
                                        ? "bg-gray-50 dark:bg-[#2a2a30] border-gray-200 dark:border-white/8"
                                        : "border-transparent opacity-60"
                                        }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tx.status === "success" ? "bg-emerald-100 dark:bg-emerald-900/30" : tx.status === "failed" ? "bg-red-100 dark:bg-red-900/30" : "bg-amber-100 dark:bg-amber-900/30"}`}>
                                            <Icon name={txCfg.icon as any} className={`w-4 h-4 ${txCfg.color} ${tx.status === "processing" ? "animate-spin" : ""}`} />
                                        </div>
                                        <div>
                                            <p className="text-xs font-medium text-gray-900 dark:text-white flex items-center gap-1">
                                                {tx.gatewayName}
                                                {isLatest && <span className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-white/30 text-zinc-900 dark:text-zinc-300">{t("transactions.latest")}</span>}
                                            </p>
                                            <p className="text-[11px] text-gray-400 dark:text-gray-500">
                                                {new Date(tx.createdAt).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className={`text-xs font-semibold ${txCfg.color}`}>{t(`transactions.status.${tx.status}` as any)}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            {formatMoney(tx.amount, tx.currency, locale === "en" ? "en-US" : "fa-IR")}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ── Shipping Address ── */}
            {order.metadata && (order.metadata.firstName || order.metadata.streetAddress1) && (
                <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                    <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                        <Icon name="MapPin" className="w-4 h-4 text-zinc-700" />
                        {t("shippingAddress")}
                    </h2>
                    <div className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                        {(order.metadata.firstName || order.metadata.lastName) && (
                            <p className="font-medium text-gray-900 dark:text-white">
                                {[order.metadata.firstName, order.metadata.lastName].filter(Boolean).join(" ")}
                            </p>
                        )}
                        {order.metadata.streetAddress1 && <p>{order.metadata.streetAddress1}</p>}
                        {(order.metadata.city || order.metadata.postalCode) && (
                            <p>
                                {[order.metadata.city, order.metadata.postalCode].filter(Boolean).join(", ")}
                            </p>
                        )}
                        {order.metadata.phone && (
                            <p className="flex items-center gap-1">
                                <Icon name="Phone" className="w-3 h-3" />
                                {order.metadata.phone}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* ── Actions footer ── */}
            <div className="flex gap-3">
                <button
                    onClick={() => router.push(`/${locale}/dashboard`)}
                    className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                >
                    {t("backToDashboard")}
                </button>
                {order.paymentStatus === "paid" && (
                    <button
                        onClick={() => router.push(`/${locale}/products`)}
                        className="flex-1 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-900 text-white text-sm font-medium transition-colors"
                    >
                        {t("continueShopping")}
                    </button>
                )}
            </div>
            </div>
        </div>
    );
}
