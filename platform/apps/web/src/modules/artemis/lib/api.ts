// File: src/modules/artemis/lib/api.ts
// ACTION: Replace the file content with this corrected version.

import 'server-only';
import { logger } from '@/lib/logger';

/**
 * Fetches the source code of a dynamic Artemis component from the component vault.
 * This is the single, centralized function for server-side communication with Artemis.
 *
 * @param {string} componentId - The unique identifier of the component to fetch.
 * @returns {Promise<string>} A promise that resolves with the component's source code.
 * @throws {Error} Throws if the fetch fails or the service is not configured.
 */
export async function getArtemisComponentCode(componentId: string): Promise<string> {
  // CORRECTED: Use the ARTEMIS_API_URL from your existing API route.
  // This ensures consistency across the application.
  const artemisApiUrl = process.env.ARTEMIS_API_URL || 'http://localhost:3100';
  
  // NOTE: If you add API Key authentication to your main Artemis service later,
  // you would read `process.env.ARTEMIS_API_KEY` here and add the
  // 'Authorization' header. For now, we match your existing setup.

  // CORRECTED: The endpoint path matches the one from your found API route.
  const endpoint = `${artemisApiUrl}/api/publish/component/${componentId}`;

  try {
    const response = await fetch(endpoint, {
      headers: {
        'Content-Type': 'application/json',
      },
      // IMPORTANT: Use 'no-store' to ensure the latest version is always fetched
      // during server-side enrichment, matching the behavior of your API route.
      cache: 'no-store',
    });

    if (!response.ok) {
      const errorBody = await response.text();
      logger.error(`Failed to fetch Artemis component '${componentId}'. Status: ${response.status}. Body: ${errorBody}`);
      throw new Error(`Failed to fetch Artemis component code.`);
    }

    const data = await response.json();
    
    // CORRECTED: The response field is `code`, not `sourceCode`.
    if (typeof data.code !== 'string') {
        logger.error(`Artemis component response for '${componentId}' is invalid. "code" field is missing or not a string.`);
        throw new Error('Invalid component data structure from Artemis.');
    }
    
    return data.code;

  } catch (error) {
    logger.error(`An error occurred while fetching component '${componentId}' from Artemis Vault:`, error);
    throw error;
  }
}
