/**
 * @fileoverview Input Sanitization Utilities
 * @module utils/sanitize
 * 
 * Security-focused sanitization for user inputs
 */

/**
 * Sanitize Tailwind className string
 * 
 * Security rules:
 * 1. Only allow Tailwind class patterns
 * 2. Block arbitrary values with []
 * 3. Block JavaScript expressions
 * 4. Block HTML/script tags
 * 5. Limit length to prevent DoS
 * 
 * @param className - Raw className string from user
 * @returns Sanitized className or empty string
 */
export function sanitizeClassName(className: string | undefined): string {
  if (!className || typeof className !== 'string') {
    return '';
  }

  // Length limit (prevent DoS)
  if (className.length > 500) {
    return '';
  }

  // Whitelist: Tailwind patterns only
  const allowedPatterns = [
    // Simple utilities: grid, flex, block, inline, etc.
    /^[a-z]+$/,
    
    // With single value: text-sm, p-4, mt-2, gap-4, grid-cols-2, etc.
    /^[a-z]+(-[a-z0-9]+)+$/,
    
    // With colon (variant): text-*, bg-*, border-*, etc.
    /^[a-z-]+:[a-z-]+$/,
    
    // Responsive: md:text-lg, lg:p-8, etc.
    /^(sm|md|lg|xl|2xl):[a-z-]+(-[a-z0-9]+)*$/,
    
    // State: hover:, focus:, active:, etc.
    /^(hover|focus|active|disabled|group-hover):[a-z-]+(-[a-z0-9]+)*$/,
    
    // Dark mode: dark:bg-gray-800
    /^dark:[a-z-]+(-[a-z0-9]+)*$/,
    
    // Combined: md:hover:text-blue-500
    /^(sm|md|lg|xl|2xl):(hover|focus|active|dark):[a-z-]+(-[a-z0-9]+)*$/,
  ];

  // Blocklist: Dangerous patterns
  const blockedPatterns = [
    /[<>{}()]/,           // HTML/Script tags, JS expressions
    /\[.*\]/,             // Arbitrary values [calc(100%-2rem)]
    /javascript:/i,       // JS protocol
    /on\w+=/i,            // Event handlers onclick=
    /eval|Function/i,     // JS eval/Function
    /__proto__|constructor/i, // Prototype pollution
    /[^\x20-\x7E]/,       // Non-ASCII characters (control chars, etc)
  ];

  // Split by whitespace
  const classes = className.trim().split(/\s+/);
  const sanitized: string[] = [];

  for (const cls of classes) {
    // Skip empty
    if (!cls) continue;

    // Block dangerous patterns
    if (blockedPatterns.some(pattern => pattern.test(cls))) {
      continue;
    }

    // Check whitelist
    const isAllowed = allowedPatterns.some(pattern => pattern.test(cls));
    if (isAllowed) {
      sanitized.push(cls);
    }
  }

  return sanitized.join(' ');
}

/**
 * Sanitize object keys and values for safe JSON storage
 * 
 * @param obj - Object to sanitize
 * @param maxDepth - Maximum nesting depth (prevent recursion attacks)
 * @returns Sanitized object
 */
export function sanitizeObject(
  obj: Record<string, any>,
  maxDepth: number = 5
): Record<string, any> {
  if (maxDepth <= 0) {
    return {};
  }

  const sanitized: Record<string, any> = {};

  for (const [key, value] of Object.entries(obj)) {
    // Sanitize key
    const safeKey = key.replace(/[^\w-]/g, '').slice(0, 100);
    if (!safeKey) continue;

    // Sanitize value
    if (value === null || value === undefined) {
      sanitized[safeKey] = value;
    } else if (typeof value === 'string') {
      // String: limit length and strip HTML
      sanitized[safeKey] = sanitizeString(value);
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      sanitized[safeKey] = value;
    } else if (Array.isArray(value)) {
      sanitized[safeKey] = value
        .slice(0, 100) // Limit array size
        .map(item => 
          typeof item === 'object' 
            ? sanitizeObject(item, maxDepth - 1) 
            : sanitizeString(String(item))
        );
    } else if (typeof value === 'object') {
      sanitized[safeKey] = sanitizeObject(value, maxDepth - 1);
    }
  }

  return sanitized;
}

/**
 * Sanitize string: strip HTML, limit length
 */
export function sanitizeString(str: string, maxLength: number = 1000): string {
  if (!str || typeof str !== 'string') return '';
  
  return str
    .replace(/<[^>]*>/g, '') // Strip HTML tags
    .replace(/[<>]/g, '')    // Remove remaining brackets
    .slice(0, maxLength)
    .trim();
}

/**
 * Validate and sanitize URL
 */
export function sanitizeUrl(url: string): string | null {
  if (!url || typeof url !== 'string') return null;

  try {
    const parsed = new URL(url);
    
    // Only allow http/https
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Sanitize component name (PascalCase validation)
 */
export function sanitizeComponentName(name: string): string {
  if (!name || typeof name !== 'string') return 'Component';

  // Only alphanumeric, must start with uppercase letter
  const sanitized = name
    .replace(/[^a-zA-Z0-9]/g, '')
    .replace(/^\d+/, ''); // Remove leading digits

  if (!sanitized || !/^[A-Z]/.test(sanitized)) {
    return 'Component';
  }

  // Ensure PascalCase
  return sanitized.charAt(0).toUpperCase() + sanitized.slice(1);
}
