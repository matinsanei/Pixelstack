import { IShippingProvider, CartInfo, AddressInfo, GatewayValidationResult, ShippingCostResult } from '../types.js';
import { getLogisticsSettings } from '../settings.util.js';

export class PeykProvider implements IShippingProvider {
    public slug = 'local_courier';
    public displayName = 'پیک موتوری (ویژه شهر تهران)';

    public async validate(_cart: CartInfo, address?: AddressInfo): Promise<GatewayValidationResult> {
        const settings = await getLogisticsSettings();
        if (!settings.peykEnabled) {
            return { isValid: false, reason: 'Local courier is disabled.' };
        }
        if (address?.city && address.city.trim() !== 'Tehran' && address.city.trim() !== 'تهران') {
            return { isValid: false, reason: 'Local courier is available only in Tehran.' };
        }
        return { isValid: true };
    }

    public async calculateCost(cart: CartInfo, _address?: AddressInfo): Promise<ShippingCostResult> {
        const settings = await getLogisticsSettings();
        let price = settings.peykPrice;

        if (settings.freeShippingThreshold > 0 && cart.subtotal >= settings.freeShippingThreshold) {
            price = 0;
        }

        return {
            price,
            isPostPaid: false,
            estimatedDaysMin: 0,
            estimatedDaysMax: 1
        };
    }
}
