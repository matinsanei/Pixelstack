import { logger } from '../utils/logger.js';
import { executeGraphQL } from './saleor.client.js';

/**
 * Bootstrapper to ensure default Shipping Zones and Methods exist in Saleor.
 * This runs once during application startup. If the admin has already set up 
 * shipping rules, it detects them and safely skips re-creation.
 */

const GET_SETUP_DATA = `
  query GetSetupData {
    shippingZones(first: 10) {
      edges {
        node {
          id
          name
        }
      }
    }
    channels(first: 10) {
      edges {
        node {
          id
          slug
        }
      }
    }
    warehouses(first: 10) {
      edges {
        node {
          id
          name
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

const UPDATE_METHOD_CHANNEL = `
  mutation UpdateMethodChannel($id: ID!, $input: ShippingMethodChannelListingInput!) {
    shippingMethodChannelListingUpdate(id: $id, input: $input) {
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
  { name: 'National Freight (Pay at delivery)', type: 'PRICE', price: 0 },
  { name: 'Standard Postal', type: 'PRICE', price: 500000 }, // 50,000 Toman (Saleor uses lowest denom, so 500,000 IRR)
  { name: 'In-Person Pickup', type: 'PRICE', price: 0 }
];

export const startShippingBootstrapper = async (): Promise<void> => {
  try {
    logger.info('[ShippingBootstrapper] Checking default shipping configs in Saleor...');

    // 1. Fetch current status of channels, warehouses, and zones
    const setupResp = (await executeGraphQL(GET_SETUP_DATA, {})) as any;
    
    if (setupResp?.errors) {
      logger.error('[ShippingBootstrapper] Error fetching setup data', setupResp.errors);
      return;
    }

    const zones = setupResp?.data?.shippingZones?.edges || [];
    const channels = setupResp?.data?.channels?.edges || [];
    const warehouses = setupResp?.data?.warehouses?.edges || [];

    // 2. Smart Bail-Out: If ANY zones exist, the admin has configured the shipping rules.
    // We stop here to respect their Enterprise configurations and avoid spamming zones.
    if (zones.length > 0) {
      logger.info(`[ShippingBootstrapper] Found ${zones.length} existing shipping zone(s). Skipping initialization to respect Admin configurations.`);
      return;
    }

    const defaultChannelId = channels.find((c: any) => c.node.slug === 'default-channel')?.node?.id || channels[0]?.node?.id;
    const firstWarehouseId = warehouses[0]?.node?.id;

    if (!defaultChannelId) {
      logger.warn('[ShippingBootstrapper] No channels found! Cannot bootstrap shipping. Please create a channel first.');
      return;
    }

    // 3. Create 'Iran - General' Zone and bind it safely to the channel and warehouse
    logger.info('[ShippingBootstrapper] No shipping zones found. Bootstrapping "Iran - General" with smart defaults...');
    
    const zoneInput: any = {
      name: 'Iran - General',
      countries: ['IR'],
      addChannels: [defaultChannelId],
    };

    if (firstWarehouseId) {
      zoneInput.addWarehouses = [firstWarehouseId];
    } else {
      logger.warn('[ShippingBootstrapper] No warehouses found. The shipping zone will be created but might lack stock allocation.');
    }

    const createZoneResp = (await executeGraphQL(CREATE_SHIPPING_ZONE, { input: zoneInput })) as any;
    const zoneErrors = createZoneResp?.data?.shippingZoneCreate?.errors;

    if (zoneErrors && zoneErrors.length > 0) {
      logger.error('[ShippingBootstrapper] Failed to create shipping zone:', zoneErrors);
      return;
    }

    const zoneId = createZoneResp?.data?.shippingZoneCreate?.shippingZone?.id;

    // 4. Create and Bind Methods
    for (const methodDef of REQUIRED_METHODS) {
      logger.info(`[ShippingBootstrapper] Creating method "${methodDef.name}"...`);
      
      const createMethodResp = (await executeGraphQL(CREATE_SHIPPING_METHOD, {
        input: {
          shippingZone: zoneId,
          name: methodDef.name,
          type: methodDef.type,
        }
      })) as any;

      const methodErrors = createMethodResp?.data?.shippingPriceCreate?.errors;
      if (methodErrors && methodErrors.length > 0) {
        logger.error(`[ShippingBootstrapper] Failed to create method "${methodDef.name}":`, methodErrors);
        continue;
      }

      const methodId = createMethodResp?.data?.shippingPriceCreate?.shippingMethod?.id;

      // Crucial Step: Add the price mapping for the method in the Channel!
      // Otherwise, the frontend and API won't return this method as available for the cart.
      const priceResp = (await executeGraphQL(UPDATE_METHOD_CHANNEL, {
        id: methodId,
        input: {
          addChannels: [{
            channelId: defaultChannelId,
            price: methodDef.price
          }]
        }
      })) as any;

      const priceErrors = priceResp?.data?.shippingMethodChannelListingUpdate?.errors;
      if (priceErrors && priceErrors.length > 0) {
        logger.error(`[ShippingBootstrapper] Failed to assign price for "${methodDef.name}":`, priceErrors);
      } else {
        logger.info(`[ShippingBootstrapper] Successfully configured method "${methodDef.name}".`);
      }
    }

    logger.info('[ShippingBootstrapper] Enterprise shipping bootstrap completed successfully.');

  } catch (error) {
    logger.error('[ShippingBootstrapper] Fatal error during shipping bootstrap:', error);
  }
};
