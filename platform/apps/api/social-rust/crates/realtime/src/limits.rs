//! Per-connection token buckets. Abuse control with zero coordination:
//! no Redis round-trip, no shared state — a reconnect gets a fresh bucket,
//! which is exactly right (an attacker reconnecting pays handshake cost).
//!
//! Budgets mirror the BFF REST limiters so WS/WT can never be the cheaper
//! abuse path: sends 15/min (REST postLimiter is 10/min), typing 30/min
//! (same as typingLimiter), history 30/min.

use std::time::Instant;

pub struct Bucket {
    capacity: f64,
    tokens: f64,
    per_sec: f64,
    last: Instant,
}

impl Bucket {
    pub fn per_min(n: u32) -> Self {
        Self {
            capacity: n as f64,
            tokens: n as f64,
            per_sec: n as f64 / 60.0,
            last: Instant::now(),
        }
    }

    /// Burst-friendly: a fresh connection may send `capacity` immediately,
    /// then is throttled to the sustained rate.
    pub fn take(&mut self) -> bool {
        let now = Instant::now();
        let dt = now.duration_since(self.last).as_secs_f64();
        self.last = now;
        self.tokens = (self.tokens + dt * self.per_sec).min(self.capacity);
        if self.tokens >= 1.0 {
            self.tokens -= 1.0;
            true
        } else {
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn burst_then_throttle() {
        let mut b = Bucket::per_min(2);
        assert!(b.take());
        assert!(b.take());
        assert!(!b.take());
    }

    #[test]
    fn refills_over_time() {
        let mut b = Bucket {
            capacity: 1.0,
            tokens: 0.0,
            per_sec: 1000.0,
            last: Instant::now() - std::time::Duration::from_millis(5),
        };
        assert!(b.take());
    }
}
