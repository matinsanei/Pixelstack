import { logger } from '../utils/logger.js';
import { executeGraphQL } from './saleor.client.js';

/**
 * Bootstrapper to ensure default Shipping Zones and Methods exist in Saleor.
 * This should run once during application startup.
 */

const GET_SHIPPING_ZONES = `
  query GetShippingZones {
    shippingZones(first: 100) {
      edges {
        node {
          id
          name
          shippingMethods {
            id
            name
          }
        }
      }
    }
  }
`;

const CREATE_SHIPPING_ZONE = `
  mutation CreateShippingZone($input: ShippingZoneCreateInput!) {
    shippingZoneCreate(input: $input) {
      shippingZone {
        id
        name
      }
      errors {
        field
        message
      }
    }
  }
`;

const CREATE_SHIPPING_METHOD = `
  mutation CreateShippingMethod($input: ShippingPriceInput!) {
    shippingPriceCreate(input: $input) {
      shippingMethod {
        id
        name
      }
      errors {
        field
        message
      }
    }
  }
`;

interface ShippingMethodDef {
    name: string;
    type: string;
    price: number;
}

const REQUIRED_METHODS: ShippingMethodDef[] = [
    { name: 'ارسال با باربری (پس کرایه)', type: 'PRICE', price: 0 },
    { name: 'پست پیشتاز', type: 'PRICE', price: 50000 },
    { name: 'تحویل حضوری', type: 'PRICE', price: 0 }
];

export const startShippingBootstrapper = async (): Promise<void> => {
    try {
        logger.info('[ShippingBootstrapper] Checking default shipping configs in Saleor...');

        // 1. Get existing shipping zones
        const zonesResponse = (await executeGraphQL(GET_SHIPPING_ZONES, {})) as any;

        if (zonesResponse?.errors) {
            logger.error('[ShippingBootstrapper] Error fetching shipping zones', zonesResponse.errors);
            return;
        }

        let defaultZone = zonesResponse?.data?.shippingZones?.edges?.find(
            (edge: any) => edge.node.name === 'Iran - General'
        )?.node;

        // 2. Create zone if it doesn't exist
        if (!defaultZone) {
            logger.info('[ShippingBootstrapper] "Iran - General" shipping zone not found. Creating...');
            const createZoneResp = (await executeGraphQL(CREATE_SHIPPING_ZONE, {
                input: {
                    name: 'Iran - General',
                    countries: ['IR']
                }
            })) as any;

            const errors = createZoneResp?.data?.shippingZoneCreate?.errors;
            if (errors && errors.length > 0) {
                logger.error('[ShippingBootstrapper] Failed to create shipping zone:', errors);
                return;
            }

            defaultZone = createZoneResp?.data?.shippingZoneCreate?.shippingZone;
            // Initialize with empty methods since we just created it
            defaultZone.shippingMethods = [];
        }

        const zoneId = defaultZone.id;
        const existingMethodNames = defaultZone.shippingMethods.map((m: any) => m.name);

        // 3. Create missing shipping methods
        for (const methodDef of REQUIRED_METHODS) {
            if (!existingMethodNames.includes(methodDef.name)) {
                logger.info(`[ShippingBootstrapper] Method "${methodDef.name}" not found. Creating...`);
                const createMethodResp = (await executeGraphQL(CREATE_SHIPPING_METHOD, {
                    input: {
                        shippingZone: zoneId,
                        name: methodDef.name,
                        type: methodDef.type, // e.g., 'PRICE' or 'WEIGHT'
                    }
                })) as any;

                const errors = createMethodResp?.data?.shippingPriceCreate?.errors;
                if (errors && errors.length > 0) {
                    logger.error(`[ShippingBootstrapper] Failed to create method "${methodDef.name}":`, errors);
                } else {
                    logger.info(`[ShippingBootstrapper] Successfully created method "${methodDef.name}".`);
                }
            }
        }

        logger.info('[ShippingBootstrapper] Shipping bootstrap completed successfully.');

    } catch (error) {
        logger.error('[ShippingBootstrapper] Fatal error during shipping bootstrap:', error);
    }
};
