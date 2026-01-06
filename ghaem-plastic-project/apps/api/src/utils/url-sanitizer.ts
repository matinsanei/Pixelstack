/**
 * URL Sanitizer Utility for Saleor GraphQL Responses
 * 
 * This utility recursively sanitizes Saleor API responses by replacing
 * internal localhost URLs with public URLs for proper frontend consumption.
 */

/**
 * Sanitizes Saleor URLs in a JSON object by replacing localhost URLs with public URLs
 * @param data - The data object to sanitize (can be any type)
 * @returns The sanitized data object
 */
export function sanitizeSaleorUrls(data: any): any {
  try {
    // Convert to JSON string for regex replacement
    const jsonString = JSON.stringify(data);
    
    // Replace all occurrences of localhost:8000 with the public URL
    const sanitizedString = jsonString.replace(
      /http:\/\/localhost:8000/g,
      process.env.PUBLIC_SALEOR_MEDIA_URL || 'http://localhost:8000'
    );
    
    // Parse back to object
    return JSON.parse(sanitizedString);
  } catch (error) {
    // If JSON operations fail, return original data
    console.warn('[URL_SANITIZER] Failed to sanitize URLs:', error.message);
    return data;
  }
}