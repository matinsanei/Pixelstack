// src/utils/strapi-errors.js

/**
 * Detect a Strapi "content type not created yet" response.
 *
 * Strapi returns HTTP 401 for API routes that are not registered on the
 * running instance (content type missing from the admin / not present in the
 * current build). 404 is treated the same for robustness. Any other status
 * (network, timeout, 5xx) is a real failure and must keep being logged as an
 * error.
 */
export const isStrapiContentTypeMissing = (error) => {
  const status = error?.response?.status;
  return status === 401 || status === 404;
};
