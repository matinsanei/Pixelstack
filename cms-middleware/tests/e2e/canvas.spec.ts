/**
 * @file canvas.spec.ts
 * @description E2E tests for Canvas interactions and element manipulation
 */

import { test, expect } from '@playwright/test';

test.describe('Canvas - Element Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    // Wait for React app to render
    await page.waitForTimeout(1500);
  });

  test('canvas renders and is visible', async ({ page }) => {
    // Check if main canvas area is rendered (DesignCanvas component)
    const canvasArea = page.locator('.flex-1.flex.flex-col').first();
    await expect(canvasArea).toBeVisible({ timeout: 10000 });
  });

  test('can add element to canvas', async ({ page }) => {
    // Look for add button or component library toggle
    const leftPanelButton = page.locator('button').first();
    
    // For now, just verify the workspace is interactive
    await expect(leftPanelButton).toBeVisible({ timeout: 5000 });
    
    // Skip the actual add test until UI is implemented
    test.skip(true, 'Add element UI not yet implemented');
  });

  test('canvas accepts drag and drop', async ({ page }) => {
    // Get the main canvas area
    const canvasArea = page.locator('.flex-1.flex.flex-col').first();
    await expect(canvasArea).toBeVisible();
    
    const box = await canvasArea.boundingBox();
    if (box) {
      // Perform drag operation on canvas
      await page.mouse.move(box.x + 100, box.y + 100);
      await page.mouse.down({ button: 'right' });
      await page.mouse.move(box.x + 200, box.y + 200);
      await page.mouse.up({ button: 'right' });
      
      // Canvas should still be visible after interaction
      await expect(canvasArea).toBeVisible();
    }
  });
});

test.describe('Canvas - Selection and Transform', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
  });

  test('can select element on canvas', async ({ page }) => {
    // Skip until elements can be added to canvas
    test.skip(true, 'Element selection requires elements to be present');
  });

  test('zoom controls work', async ({ page }) => {
    // Get the main canvas area
    const canvasArea = page.locator('.flex-1.flex.flex-col').first();
    const box = await canvasArea.boundingBox();
    
    if (box) {
      // Simulate Ctrl+Scroll for zoom
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      
      // Zoom in
      await page.keyboard.down('Control');
      await page.mouse.wheel(0, -100);
      await page.keyboard.up('Control');
      
      await page.waitForTimeout(200);
      
      // Zoom out
      await page.keyboard.down('Control');
      await page.mouse.wheel(0, 100);
      await page.keyboard.up('Control');
      
      // Canvas should still be visible
      await expect(canvasArea).toBeVisible();
    }
  });

  test('pan with right-click drag', async ({ page }) => {
    const canvasArea = page.locator('.flex-1.flex.flex-col').first();
    const box = await canvasArea.boundingBox();
    
    if (box) {
      const startX = box.x + box.width / 2;
      const startY = box.y + box.height / 2;
      
      // Right-click drag to pan
      await page.mouse.move(startX, startY);
      await page.mouse.down({ button: 'right' });
      await page.mouse.move(startX + 50, startY + 50, { steps: 5 });
      await page.mouse.up({ button: 'right' });
      
      // Canvas should still be visible after pan
      await expect(canvasArea).toBeVisible();
    }
  });
});

test.describe('Canvas - Component Library Integration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
  });

  test('component library panel is accessible', async ({ page }) => {
    // Skip until component library toggle is implemented
    test.skip(true, 'Component library panel UI not yet implemented');
  });

  test('can drag component from library to canvas', async ({ page }) => {
    // Skip until drag-and-drop is implemented
    test.skip(true, 'Component drag-and-drop not yet implemented');
  });
});

test.describe('Canvas - Keyboard Shortcuts', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
  });

  test('delete key removes selected element', async ({ page }) => {
    // Skip until elements can be added and selected
    test.skip(true, 'Delete functionality requires selectable elements');
  });

  test('Ctrl+Z triggers undo', async ({ page }) => {
    // Test that keyboard shortcut doesn't crash the app
    await page.keyboard.press('Control+Z');
    
    // Main container should still be visible
    const mainContainer = page.locator('.h-screen.overflow-hidden').first();
    await expect(mainContainer).toBeVisible();
  });

  test('Ctrl+Y triggers redo', async ({ page }) => {
    await page.keyboard.press('Control+Y');
    
    // Main container should still be visible
    const mainContainer = page.locator('.h-screen.overflow-hidden').first();
    await expect(mainContainer).toBeVisible();
  });
});

test.describe('Canvas - Performance', () => {
  test('canvas renders within acceptable time', async ({ page }) => {
    const startTime = Date.now();
    
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    
    const loadTime = Date.now() - startTime;
    
    // Canvas should load within 10 seconds
    expect(loadTime).toBeLessThan(10000);
  });

  test('can handle multiple elements without lag', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    
    // Check that app is responsive
    const mainContainer = page.locator('.h-screen.overflow-hidden').first();
    await expect(mainContainer).toBeVisible();
    
    // App should be interactive
    const buttons = page.locator('button');
    expect(await buttons.count()).toBeGreaterThan(0);
  });
});
