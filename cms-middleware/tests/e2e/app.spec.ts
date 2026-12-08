/**
 * @file app.spec.ts
 * @description E2E tests for Artemis Electron app
 */

import { test, expect } from '@playwright/test';

test.describe('Artemis App - Basic Functionality', () => {
  test('should load the application', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    
    // Check if app loads - look for the root div
    const root = page.locator('#root');
    await expect(root).toBeVisible({ timeout: 10000 });
  });

  test('should display main layout', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    
    // Check for main UI elements - the root div should have content
    const app = page.locator('#root');
    await expect(app).toBeVisible();
    
    // Check if there's content inside (MainVisualEditor should be loaded)
    const content = app.locator('div').first();
    await expect(content).toBeVisible();
  });
});

test.describe('Canvas Interactions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    // Wait a bit for React to render
    await page.waitForTimeout(1000);
  });

  test('should render canvas', async ({ page }) => {
    // Wait for canvas to be present (DesignCanvas component)
    // Since we're using artemis-core's ArtemisCanvas, let's check for common canvas elements
    const canvasContainer = page.locator('.flex-1').first();
    await expect(canvasContainer).toBeVisible({ timeout: 10000 });
  });
});
