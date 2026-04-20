// File: src/modules/artemis/lib/api.ts
import 'server-only';
import { logger } from '@/lib/logger';

/**
 * Fetches the source code of a dynamic Artemis component from the component vault.
 */
export async function getArtemisComponentCode(componentId: string): Promise<string> {
  // ✅ استفاده از پورت صحیح mock server
  const artemisApiUrl = process.env.ARTEMIS_API_URL || 'http://localhost:3100';
  
  // ✅ استفاده از endpoint صحیح که در mock server وجود دارد
  const endpoint = `${artemisApiUrl}/api/publish/component/${componentId}`;

  logger.log(`[Artemis API] Fetching code for ${componentId} from ${endpoint}`);

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    logger.log(`[Artemis API] Response status: ${response.status}`);

    if (!response.ok) {
      const errorBody = await response.text();
      logger.error(`Failed to fetch Artemis component '${componentId}'. Status: ${response.status}. Body: ${errorBody}`);
      throw new Error(`Failed to fetch Artemis component code. Status: ${response.status}`);
    }

    const data = await response.json();
    
    // بررسی ساختار پاسخ
    if (typeof data.code !== 'string') {
      logger.error(`Artemis component response for '${componentId}' is invalid. Response:`, data);
      throw new Error('Invalid component data structure from Artemis. Expected { code: string }');
    }
    
    if (!data.code || data.code.trim().length === 0) {
      throw new Error(`Empty code received for component '${componentId}'`);
    }
    
    logger.log(`[Artemis API] Successfully fetched code for ${componentId} (length: ${data.code.length})`);
    return data.code;

  } catch (error) {
    logger.error(`An error occurred while fetching component '${componentId}' from Artemis Vault:`, error);
    throw error;
  }
}