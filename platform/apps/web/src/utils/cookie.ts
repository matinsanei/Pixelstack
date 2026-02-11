// src/utils/cookie.ts
"use client";

import { logger } from '@/lib/logger';

/**
 * Sets a cookie with a given name, value, and expiration days.
 * @param name The name of the cookie.
 * @param value The value to store.
 * @param days The number of days until the cookie expires.
 */
export const setCookie = (name: string, value: string, days = 7): void => {
  logger.log(`[Cookies] Setting cookie: ${name}`);
  
  // Ensure the code runs only in the browser
  if (typeof document === 'undefined') {
    console.warn(`[Cookies] Attempted to set cookie '${name}' on server, operation aborted.`);
    return;
  }
  
  let expires = "";
  if (days) {
    const date = new Date();
    date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
    expires = `; expires=${date.toUTCString()}`;
    logger.log(`[Cookies] Expiry date for ${name}: ${date.toUTCString()}`);
  }
  
  const cookieString = `${name}=${value || ""}${expires}; path=/`;
  document.cookie = cookieString;
  logger.log(`[Cookies] Cookie set successfully: ${cookieString}`);
};

/**
 * Retrieves the value of a cookie by its name.
 * @param name The name of the cookie to retrieve.
 * @returns The cookie's value or null if not found.
 */
export const getCookie = (name: string): string | null => {
  logger.log(`[Cookies] Getting cookie: ${name}`);
  
  // Ensure the code runs only in the browser
  if (typeof document === 'undefined') {
    console.warn(`[Cookies] Attempted to get cookie '${name}' on server, operation aborted.`);
    return null;
  }
  
  const nameEQ = name + "=";
  const ca = document.cookie.split(';');
  logger.log(`[Cookies] Found all cookies: ${document.cookie}`);
  
  for(let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') {
      c = c.substring(1, c.length);
    }
    if (c.indexOf(nameEQ) === 0) {
      const value = c.substring(nameEQ.length, c.length);
      logger.log(`[Cookies] Cookie found for ${name}: ${value}`);
      return value;
    }
  }
  
  logger.log(`[Cookies] Cookie not found for ${name}`);
  return null;
};

/**
 * Deletes a cookie by its name.
 * @param name The name of the cookie to delete.
 */
export const deleteCookie = (name: string): void => {
  logger.log(`[Cookies] Deleting cookie: ${name}`);
  
  // Ensure the code runs only in the browser
  if (typeof document === 'undefined') {
    console.warn(`[Cookies] Attempted to delete cookie '${name}' on server, operation aborted.`);
    return;
  }
  
  document.cookie = `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;`;
  logger.log(`[Cookies] Cookie '${name}' deleted.`);
};