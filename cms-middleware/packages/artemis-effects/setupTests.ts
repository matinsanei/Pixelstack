/**
 * Test Setup for @artemis/effects
 * Configures the testing environment
 */

// Setup DOM environment for tests
import { afterEach } from 'vitest';

// Cleanup after each test
afterEach(() => {
  // Clear any DOM modifications
  document.body.innerHTML = '';
});

// Extend expect with custom matchers if needed
// (currently using default vitest matchers)
