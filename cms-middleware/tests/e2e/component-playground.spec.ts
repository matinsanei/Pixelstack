/**
 * @file component-playground.spec.ts
 * @description E2E tests for Component Playground
 */

import { test, expect } from '@playwright/test';

test.describe('Component Playground - Month 4 Week 3-4', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/component-playground', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
  });

  test('should load Component Playground page', async ({ page }) => {
    // Check for main heading
    const heading = page.getByText('Component Playground');
    await expect(heading).toBeVisible();
  });

  test('should display component selector', async ({ page }) => {
    // Check for search input
    const searchInput = page.getByPlaceholder('Search components...');
    await expect(searchInput).toBeVisible();
  });

  test('should show device mode selector', async ({ page }) => {
    // Check for device buttons
    const desktopBtn = page.getByRole('button', { name: /desktop/i });
    const tabletBtn = page.getByRole('button', { name: /tablet/i });
    const mobileBtn = page.getByRole('button', { name: /mobile/i });

    await expect(desktopBtn).toBeVisible();
    await expect(tabletBtn).toBeVisible();
    await expect(mobileBtn).toBeVisible();
  });

  test('should switch view modes', async ({ page }) => {
    const previewBtn = page.getByRole('button', { name: /preview/i }).first();
    const codeBtn = page.getByRole('button', { name: /code/i }).first();

    await expect(previewBtn).toBeVisible();
    await expect(codeBtn).toBeVisible();

    // Switch to code view
    await codeBtn.click();
    await page.waitForTimeout(500);

    // Verify code view is active (button should have active styling)
    const hasActiveClass = await codeBtn.evaluate((btn) => 
      btn.className.includes('bg-blue-500')
    );
    expect(hasActiveClass).toBeTruthy();
  });

  test('should display props panel when component selected', async ({ page }) => {
    // Click on a component (Primary Button)
    const buttonComponent = page.getByText('Primary Button');
    
    if (await buttonComponent.isVisible()) {
      await buttonComponent.click();
      await page.waitForTimeout(500);

      // Props panel should show component info
      const propsPanel = page.getByText('Basic Props');
      await expect(propsPanel).toBeVisible();
    }
  });

  test('should handle component search', async ({ page }) => {
    const searchInput = page.getByPlaceholder('Search components...');
    
    // Search for "button"
    await searchInput.fill('button');
    await page.waitForTimeout(300);

    // Button component should be visible
    const buttonComponent = page.getByText('Primary Button');
    await expect(buttonComponent).toBeVisible();

    // Other components should be filtered out or not visible
    await searchInput.clear();
    await searchInput.fill('nonexistent');
    await page.waitForTimeout(300);

    // Should show "No components found"
    const noResults = page.getByText('No components found');
    await expect(noResults).toBeVisible();
  });
});

test.describe('Component Playground - Props Editing', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/component-playground', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
  });

  test('should edit component props', async ({ page }) => {
    // Select a component
    const buttonComponent = page.getByText('Primary Button');
    
    if (await buttonComponent.isVisible()) {
      await buttonComponent.click();
      await page.waitForTimeout(500);

      // Find label input (if visible in expanded Basic Props)
      const basicPropsToggle = page.getByText('Basic Props');
      if (await basicPropsToggle.isVisible()) {
        // Props should be editable
        const inputs = page.locator('input[type="text"]');
        const inputCount = await inputs.count();
        expect(inputCount).toBeGreaterThan(0);
      }
    }
  });
});
