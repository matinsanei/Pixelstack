import { IShippingProvider, CartInfo, AddressInfo, GatewayValidationResult, ShippingCostResult } from '../types.js';
import { getLogisticsSettings } from '../settings.util.js';

export class TipaxProvider implements IShippingProvider {
    public slug = 'tipax';
    public displayName = 'تیپاکس - پس کرایه';

    public async validate(_cart: CartInfo, _address?: AddressInfo): Promise<GatewayValidationResult> {
        const settings = await getLogisticsSettings();
        if (!settings.tipaxEnabled) {
            return { isValid: false, reason: 'سرویس تیپاکس موقتاً غیرفعال است.' };
        }
        return { isValid: true };
    }

    public async calculateCost(_cart: CartInfo, _address?: AddressInfo): Promise<ShippingCostResult> {
        return {
            price: 0,
            isPostPaid: true,
            estimatedDaysMin: 1,
            estimatedDaysMax: 3
        };
    }
}
