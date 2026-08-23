// platform/apps/api/src/services/logistics/shipping.gateway.ts

import { IShippingProvider, CartInfo, AddressInfo } from './types.js';
import { logger } from '../../utils/logger.js';
import { TipaxProvider } from './providers/tipax.provider.js';
import { PostProvider } from './providers/post.provider.js';
import { PeykProvider } from './providers/peyk.provider.js';

export class ShippingEngine {
    private static instance: ShippingEngine;
    private providers: Map<string, IShippingProvider> = new Map();

    private constructor() {
        this.registerProvider(new TipaxProvider());
        this.registerProvider(new PostProvider());
        this.registerProvider(new PeykProvider());
    }

    public static getInstance(): ShippingEngine {
        if (!ShippingEngine.instance) {
            ShippingEngine.instance = new ShippingEngine();
        }
        return ShippingEngine.instance;
    }

    /**
     * Register a new shipping provider to the engine.
     */
    public registerProvider(provider: IShippingProvider) {
        this.providers.set(provider.slug, provider);
        logger.info(`[ShippingEngine] Registered logistics provider: ${provider.slug}`);
    }

    /**
     * Get all available shipping methods for a specific cart and address.
     * Calls validate() on each provider, then calculates cost for the valid ones.
     */
    public async getAvailableMethods(cart: CartInfo, address?: AddressInfo) {
        const available = [];

        for (const [slug, provider] of this.providers.entries()) {
            try {
                const validation = await provider.validate(cart, address);
                if (validation.isValid) {
                    const cost = await provider.calculateCost(cart, address);
                    available.push({
                        id: slug,
                        name: provider.displayName,
                        price: cost,
                    });
                }
            } catch (error: any) {
                logger.warn(`[ShippingEngine] Error evaluating provider ${slug}: ${error.message}`);
            }
        }

        return available;
    }

    /**
     * Get a specific provider by slug.
     */
    public getProvider(slug: string): IShippingProvider | undefined {
        return this.providers.get(slug);
    }
}

// Export a singleton instance ready to use
export const shippingEngine = ShippingEngine.getInstance();
