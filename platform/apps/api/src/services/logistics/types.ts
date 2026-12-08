// platform/apps/api/src/services/logistics/types.ts

export interface AddressInfo {
    firstName?: string;
    lastName?: string;
    streetAddress1?: string;
    city?: string;
    postalCode?: string;
    phone?: string;
}

export interface CartInfo {
    cartId: string;
    items: any[];
    subtotal: number;
    totalWeightGrams?: number;
}

export interface ShippingCostResult {
    price: number;
    isPostPaid: boolean; // COD (pay on delivery)
    estimatedDaysMin?: number;
    estimatedDaysMax?: number;
    currency?: string;
}

export interface GatewayValidationResult {
    isValid: boolean;
    reason?: string;
}

export interface IShippingProvider {
    /**
     * Unique identifier/slug for the provider (e.g. 'tipax', 'national_post')
     */
    readonly slug: string;

    /**
     * Display name of the provider (e.g. 'Tipax - COD')
     */
    readonly displayName: string;

    /**
     * Validate if this gateway can be used for the current cart/address
     */
    validate(cart: CartInfo, address?: AddressInfo): Promise<GatewayValidationResult>;

    /**
     * Calculate the cost of delivery
     */
    calculateCost(cart: CartInfo, address?: AddressInfo): Promise<ShippingCostResult>;

    /**
     * (Future Phase) Create tracking code / sync with third-party logistics API
     */
    createShipment?(orderId: string, address: AddressInfo): Promise<{
        trackingCode: string;
        trackingUrl?: string;
    }>;
}
