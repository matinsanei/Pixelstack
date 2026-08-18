import { useState, useEffect, useCallback } from "react";

/**
 * Countdown timer used for OTP resend cooldowns and login lockout.
 * Returns the remaining seconds (0 = inactive) and a `start` action.
 * The interval is cleaned up when the timer reaches zero.
 */
export function useCountdown(initialSeconds = 0) {
  const [seconds, setSeconds] = useState(initialSeconds);

  useEffect(() => {
    if (seconds <= 0) return;
    const id = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [seconds]);

  const start = useCallback(
    (next: number) => setSeconds(Math.max(0, Math.floor(Number(next) || 0))),
    []
  );

  return { seconds, start, active: seconds > 0 };
}
