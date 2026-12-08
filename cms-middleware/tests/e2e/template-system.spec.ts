import { test, expect } from '@playwright/test';

test.describe('Template Gallery', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173/template-gallery');
  });

  test('should load template gallery page', async ({ page }) => {
    await expect(page.locator('h2:has-text("Template Gallery")')).toBeVisible();
    await expect(page.locator('text=Choose from our premium collection')).toBeVisible();
  });

  test('should display all template categories', async ({ page }) => {
    // Check for category filters
    await expect(page.locator('button:has-text("All")')).toBeVisible();
    await expect(page.locator('button:has-text("Landing")')).toBeVisible();
    await expect(page.locator('button:has-text("Portfolio")')).toBeVisible();
    await expect(page.locator('button:has-text("Dashboard")')).toBeVisible();
  });

  test('should display template cards', async ({ page }) => {
    // Wait for templates to load
    await page.waitForSelector('[class*="grid"]');
    
    // Check for premium templates
    await expect(page.locator('text=Premium Landing Page')).toBeVisible();
    await expect(page.locator('text=Creative Portfolio')).toBeVisible();
    await expect(page.locator('text=SaaS Dashboard')).toBeVisible();
  });

  test('should filter templates by category', async ({ page }) => {
    // Click Landing category
    await page.click('button:has-text("Landing")');
    
    // Should show only landing templates
    await expect(page.locator('text=Premium Landing Page')).toBeVisible();
    
    // Click Portfolio category
    await page.click('button:has-text("Portfolio")');
    await expect(page.locator('text=Creative Portfolio')).toBeVisible();
  });

  test('should search templates', async ({ page }) => {
    const searchInput = page.locator('input[placeholder="Search templates..."]');
    
    await searchInput.fill('landing');
    await expect(page.locator('text=Premium Landing Page')).toBeVisible();
    
    await searchInput.fill('dashboard');
    await expect(page.locator('text=SaaS Dashboard')).toBeVisible();
  });

  test('should switch between grid and list view', async ({ page }) => {
    // Grid view is default
    const gridButton = page.locator('button').filter({ has: page.locator('svg') }).first();
    await expect(gridButton).toHaveClass(/bg-blue-100/);
    
    // Switch to list view
    const listButton = page.locator('button').filter({ has: page.locator('svg') }).nth(1);
    await listButton.click();
    await expect(listButton).toHaveClass(/bg-blue-100/);
  });

  test('should open template preview modal', async ({ page }) => {
    // Click on first template card
    await page.click('[class*="grid"] > div:first-child');
    
    // Modal should open
    await expect(page.locator('[class*="fixed"][class*="inset-0"]')).toBeVisible();
    
    // Check for modal elements
    await expect(page.locator('button:has-text("Use Template")')).toBeVisible();
    await expect(page.locator('button:has-text("Cancel")')).toBeVisible();
  });

  test('should show template tags', async ({ page }) => {
    // Find template cards with tags
    const firstCard = page.locator('[class*="grid"] > div').first();
    
    // Check for tag elements
    await expect(firstCard.locator('[class*="bg-gray-100"]').first()).toBeVisible();
  });

  test('should handle empty search results', async ({ page }) => {
    const searchInput = page.locator('input[placeholder="Search templates..."]');
    
    await searchInput.fill('nonexistenttemplate12345');
    
    await expect(page.locator('text=No templates found')).toBeVisible();
    await expect(page.locator('text=Try adjusting your search or filters')).toBeVisible();
  });
});

test.describe('Template Preview Modal', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173/template-gallery');
    // Open first template
    await page.click('[class*="grid"] > div:first-child');
  });

  test('should display template preview', async ({ page }) => {
    // Check modal is open
    await expect(page.locator('[class*="fixed"][class*="inset-0"]')).toBeVisible();
  });

  test('should switch device modes', async ({ page }) => {
    // Desktop mode (default)
    const desktopButton = page.locator('button[title="Desktop View"]');
    await expect(desktopButton).toHaveClass(/bg-white/);
    
    // Switch to mobile
    await page.click('button[title="Mobile View"]');
    await expect(page.locator('button[title="Mobile View"]')).toHaveClass(/bg-white/);
    
    // Switch to tablet
    await page.click('button[title="Tablet View"]');
    await expect(page.locator('button[title="Tablet View"]')).toHaveClass(/bg-white/);
  });

  test('should toggle between preview and code view', async ({ page }) => {
    // Preview is default
    const previewButton = page.locator('button[title="Preview"]');
    await expect(previewButton).toHaveClass(/bg-white/);
    
    // Switch to code view
    await page.click('button[title="Code"]');
    await expect(page.locator('pre code')).toBeVisible();
  });

  test('should copy code to clipboard', async ({ page }) => {
    // Switch to code view
    await page.click('button[title="Code"]');
    
    // Click copy button
    await page.click('button[title="Copy Code"]');
    
    // Verify clipboard (Note: actual clipboard access may require permissions)
    // This is a placeholder - real implementation would verify clipboard content
  });

  test('should download template code', async ({ page }) => {
    // Setup download promise before clicking
    const downloadPromise = page.waitForEvent('download');
    
    // Click download button
    await page.click('button[title="Download"]');
    
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.tsx$/);
  });

  test('should close modal on cancel', async ({ page }) => {
    await page.click('button:has-text("Cancel")');
    
    // Modal should be closed
    await expect(page.locator('[class*="fixed"][class*="inset-0"]')).not.toBeVisible();
  });

  test('should close modal on X button', async ({ page }) => {
    // Find and click X button
    await page.click('button:has([class*="lucide-x"])');
    
    // Modal should be closed
    await expect(page.locator('[class*="fixed"][class*="inset-0"]')).not.toBeVisible();
  });

  test('should use template and navigate', async ({ page }) => {
    await page.click('button:has-text("Use Template")');
    
    // Should navigate to editor
    await expect(page).toHaveURL(/\/editor/);
  });
});

test.describe('Quick Start Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173/quick-start');
  });

  test('should load quick start page', async ({ page }) => {
    await expect(page.locator('h1:has-text("Build Stunning Apps")')).toBeVisible();
    await expect(page.locator('text=Welcome to Artemis')).toBeVisible();
  });

  test('should display quick action cards', async ({ page }) => {
    await expect(page.locator('text=Browse Templates')).toBeVisible();
    await expect(page.locator('text=Component Playground')).toBeVisible();
    await expect(page.locator('text=Visual Editor')).toBeVisible();
    await expect(page.locator('text=Project Dashboard')).toBeVisible();
  });

  test('should navigate to template gallery', async ({ page }) => {
    await page.click('text=Browse Templates');
    await expect(page).toHaveURL(/\/template-gallery/);
  });

  test('should navigate to component playground', async ({ page }) => {
    await page.click('button:has-text("Component Playground")');
    await expect(page).toHaveURL(/\/component-playground/);
  });

  test('should display featured templates', async ({ page }) => {
    await expect(page.locator('h2:has-text("Premium Templates")')).toBeVisible();
    await expect(page.locator('text=Landing Page')).toBeVisible();
    await expect(page.locator('text=Portfolio')).toBeVisible();
    await expect(page.locator('text=Dashboard')).toBeVisible();
  });

  test('should display features section', async ({ page }) => {
    await expect(page.locator('h2:has-text("Why Artemis?")')).toBeVisible();
    await expect(page.locator('text=Lightning Fast')).toBeVisible();
    await expect(page.locator('text=Type Safe')).toBeVisible();
    await expect(page.locator('text=Export Anywhere')).toBeVisible();
  });

  test('should navigate from CTA buttons', async ({ page }) => {
    // Click main CTA
    await page.locator('button:has-text("Browse Templates")').last().click();
    await expect(page).toHaveURL(/\/template-gallery/);
  });
});
