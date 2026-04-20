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
    // Using a more robust regex to potentially catch variations if needed, but sticking to the original for now.
    // The 'g' flag ensures all occurrences are replaced.
    const sanitizedString = jsonString.replace(
      /http:\/\/localhost:8000/g,
      process.env.PUBLIC_SALEOR_MEDIA_URL || 'http://localhost:8000' // Fallback to localhost if env var is not set
    );
    
    // Parse back to object
    return JSON.parse(sanitizedString);
  } catch (error) {
    // Type guard to safely access error properties
    if (error instanceof Error) {
      // If it's an instance of Error, we can safely access its message property
      console.warn('[URL_SANITIZER] Failed to sanitize URLs:', error.message);
    } else {
      // If it's not an Error instance, log it as is or with a generic message
      console.warn('[URL_SANITIZER] Failed to sanitize URLs. An unknown error occurred:', error);
    }
    // Return original data if JSON operations fail
    return data;
  }
}

// Example usage (optional, for testing):
/*
const sampleData = {
  imageUrl: 'http://localhost:8000/media/products/1.jpg',
  anotherField: 'some value',
  nested: {
    deepUrl: 'http://localhost:8000/media/icons/icon.png'
  }
};

// Set a dummy environment variable for testing purposes if needed
// process.env.PUBLIC_SALEOR_MEDIA_URL = 'https://your-public-domain.com';

const sanitizedData = sanitizeSaleorUrls(sampleData);
console.log(JSON.stringify(sanitizedData, null, 2));

// Example with potential non-Error thrown
try {
  throw "Something went wrong"; // Throwing a string
} catch (error) {
  sanitizeSaleorUrls(error); // This will trigger the warning in the catch block
}
*/
