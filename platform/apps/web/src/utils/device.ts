"use client"; // This module runs exclusively in the browser environment

import { v4 as uuidv4 } from "uuid";

const DEVICE_ID_KEY = "app_device_id";

/**
 * Returns a persistent unique identifier for the current device.
 *
 * The ID is stored in localStorage to ensure it remains stable
 * across browser sessions for the same user/device.
 *
 * If no identifier exists, a new UUID v4 is generated and persisted.
 */
export const getDeviceId = (): string => {
  let deviceId = localStorage.getItem(DEVICE_ID_KEY);

  if (!deviceId) {
    deviceId = uuidv4();
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }

  return deviceId!; // Guaranteed non-null after initialization
};