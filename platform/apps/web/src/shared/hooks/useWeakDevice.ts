"use client";

import { useState, useEffect } from "react";

/**
 * useWeakDevice
 *
 * Detects low-end phones (weak CPU/GPU, little RAM, or constrained network)
 * so heavy effects can be toned down: no auto-playing carousels, no
 * backdrop-blur, lighter images. Computed once on mount — no re-renders
 * per frame. Safe on very old browsers (every API access is guarded).
 *
 * Signals (any one is enough):
 * - hardwareConcurrency <= 4 (weak mobile SoC)
 * - deviceMemory <= 4 GB (Chrome Android only; absent elsewhere)
 * - Save-Data on, or effective connection type 2G/3G
 */
const useWeakDevice = (): boolean => {
  const [isWeak, setIsWeak] = useState(false);

  useEffect(() => {
    try {
      const nav = window.navigator as Navigator & {
        deviceMemory?: number;
        connection?: { saveData?: boolean; effectiveType?: string };
      };

      const lowCores =
        typeof nav.hardwareConcurrency === "number" &&
        nav.hardwareConcurrency <= 4;

      const lowMemory =
        typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;

      const conn = nav.connection;
      const saveData = !!conn?.saveData;
      const slowNet =
        typeof conn?.effectiveType === "string" &&
        /^(slow-2g|2g|3g)$/.test(conn.effectiveType);

      setIsWeak(lowCores || lowMemory || saveData || slowNet);
    } catch {
      setIsWeak(false);
    }
  }, []);

  return isWeak;
};

export default useWeakDevice;
