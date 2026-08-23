import { IShippingProvider, CartInfo, AddressInfo, GatewayValidationResult, ShippingCostResult } from '../types.js';
import { getLogisticsSettings } from '../settings.util.js';

export class PostProvider implements IShippingProvider {
    public slug = 'national_post';
    public displayName = 'پست پیشتاز';

    public async validate(cart: CartInfo, _address?: AddressInfo): Promise<GatewayValidationResult> {
        const settings = await getLogisticsSettings();
        if (cart.totalWeightGrams && cart.totalWeightGrams > settings.postMaxWeight) {
            return { isValid: false, reason: 'وزن سبد خرید بیشتر از سقف مجاز پست پیشتاز است' };
        }
        return { isValid: true };
    }

    public async calculateCost(cart: CartInfo, _address?: AddressInfo): Promise<ShippingCostResult> {
        const settings = await getLogisticsSettings();
        let price = settings.postBasePrice;

        if (settings.freeShippingThreshold > 0 && cart.subtotal >= settings.freeShippingThreshold) {
            price = 0;
        }

        return {
            price,
            isPostPaid: false,
            estimatedDaysMin: 3,
            estimatedDaysMax: 7
        };
    }
}
