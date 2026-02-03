/**
 * InteractionManager
 * Phase 15: The Magnetic Grid & Smooth UX
 * 
 * Handles magnetic snapping, grid alignment, and pixel-to-tailwind quantization.
 */

// Base unit for Tailwind spacing (0.25rem = 4px)
const GRID_SIZE = 4;
const SNAP_THRESHOLD = 5;

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export const InteractionManager = {
  /**
   * Snaps a value to the nearest grid line
   */
  snapToGrid(value: number): number {
    return Math.round(value / GRID_SIZE) * GRID_SIZE;
  },

  /**
   * Snaps dimensions to the nearest grid line
   */
  snapDimensions(width: number, height: number): { width: number, height: number } {
    return {
      width: this.snapToGrid(width),
      height: this.snapToGrid(height)
    };
  },

  /**
   * Converts pixels to nearest Tailwind width class
   * (Simplified mapping for common sizes)
   */
  quantizeWidth(pixels: number): string {
    const rem = pixels / 16;
    const unit = Math.round(rem * 4); // units of 0.25rem
    
    // Common fixed widths
    if (Math.abs(pixels - 100) < 10) return 'w-[100px]'; // Custom escape hatch logic if needed
    
    // Standard scale
    return `w-${unit}`;
  },

  /**
   * Converts pixels to nearest Tailwind height class
   */
  quantizeHeight(pixels: number): string {
    const rem = pixels / 16;
    const unit = Math.round(rem * 4);
    return `h-${unit}`;
  },

  /**
   * Calculates smart guides based on proximity to other elements or parent
   * Returns suggested position and active guides
   */
  calculateSmartGuides(
    currentBounds: Bounds,
    parentBounds: Bounds,
    siblingBounds: Bounds[]
  ): { 
    x: number, 
    y: number, 
    guides: Array<{ type: 'vertical' | 'horizontal', position: number, label: string }>
  } {
    let { x, y } = currentBounds;
    const guides: Array<{ type: 'vertical' | 'horizontal', position: number, label: string }> = [];

    // 1. Center Snapping (Horizontal)
    const parentCenterX = parentBounds.width / 2;
    const elementCenterX = x + currentBounds.width / 2;
    
    if (Math.abs(elementCenterX - parentCenterX) < SNAP_THRESHOLD) {
      x = parentCenterX - currentBounds.width / 2;
      guides.push({ type: 'vertical', position: parentBounds.left + parentCenterX, label: 'Center' });
    }

    // 2. Center Snapping (Vertical)
    const parentCenterY = parentBounds.height / 2;
    const elementCenterY = y + currentBounds.height / 2;

    if (Math.abs(elementCenterY - parentCenterY) < SNAP_THRESHOLD) {
      y = parentCenterY - currentBounds.height / 2;
      guides.push({ type: 'horizontal', position: parentBounds.top + parentCenterY, label: 'Center' });
    }

    return { x, y, guides };
  }
};
