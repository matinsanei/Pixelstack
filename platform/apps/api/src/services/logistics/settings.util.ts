import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';

export interface LogisticsSettings {
    freeShippingThreshold: number;
    tipaxEnabled: boolean;
    postMaxWeight: number;
    postBasePrice: number;
    peykPrice: number;
}

const DEFAULT_SETTINGS: LogisticsSettings = {
    freeShippingThreshold: 0,
    tipaxEnabled: true,
    postMaxWeight: 30000,
    postBasePrice: 500000,
    peykPrice: 800000
};

export async function getLogisticsSettings(): Promise<LogisticsSettings> {
    try {
        const result = await db.execute(sql`
            SELECT value FROM app_settings WHERE key = 'SHIPPING_RULES' LIMIT 1
        `);
        if (result.rows[0]?.value) {
            return { ...DEFAULT_SETTINGS, ...JSON.parse(result.rows[0].value as string) };
        }
    } catch (e) {
        // Fallback silently if not set or parse error
    }
    return DEFAULT_SETTINGS;
}
