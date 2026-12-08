// platform/apps/api/src/services/logistics/shipping.gateway.ts

import { IShippingProvider, CartInfo, AddressInfo } from './types.js';
import { logger } from '../../utils/logger.js';
import { TipaxProvider } from './providers/tipax.provider.js';
import { PeykProvider } from './providers/peyk.provider.js';
import { AmadastProvider } from './providers/amadast.provider.js';
import { PostexProvider } from './providers/postex.provider.js';

export class ShippingEngine {
    private static instance: ShippingEngine;
    private providers: Map<string, IShippingProvider> = new Map();

    private constructor() {
        this.registerProvider(new TipaxProvider());
        this.registerProvider(new PeykProvider());
        this.registerProvider(new AmadastProvider());
        this.registerProvider(new PostexProvider());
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
     * If a provider exposes `calculateAllCosts` (Amadast/Postex), it expands into
     * per-courier selectable methods: `amadast:13`, `postex:IR_POST:STANDARD`, ...
     */
    public async getAvailableMethods(cart: CartInfo, address?: AddressInfo) {
        const available: Array<{ id: string; name: string; price: any }> = [];

        for (const [slug, provider] of this.providers.entries()) {
            try {
                const validation = await provider.validate(cart, address);
                if (!validation.isValid) continue;

                // Per-courier expansion (Amadast numeric ids, Postex "IR_POST:STANDARD" strings)
                const bulk = (provider as any).calculateAllCosts as
                    | ((cart: CartInfo, address?: AddressInfo) => Promise<Array<{ courierId: string | number; name: string; price: number; isPostPaid?: boolean }>>)
                    | undefined;
                if (typeof bulk === 'function') {
                    try {
                        const all = await bulk.call(provider, cart, address);
                        if (Array.isArray(all) && all.length > 0) {
                            for (const row of all) {
                                const cid = String(row.courierId);
                                const isPostPaid = Boolean((row as any).isPostPaid);
                                available.push({
                                    id: `${slug}:${cid}`,
                                    name: row.name || provider.displayName,
                                    price: {
                                        price: Number(row.price),
                                        isPostPaid,
                                        estimatedDaysMin: 2,
                                        estimatedDaysMax: 5,
                                    },
                                });
                            }
                            continue; // don't also push single cheapest
                        }
                    } catch (e: any) {
                        logger.warn(`[ShippingEngine] bulk ${slug} failed, falling back to single: ${e.message}`);
                    }
                }

                const cost = await provider.calculateCost(cart, address);
                available.push({
                    id: slug,
                    name: provider.displayName,
                    price: cost,
                });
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
