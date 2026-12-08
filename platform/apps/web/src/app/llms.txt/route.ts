import { NextResponse } from 'next/server';

const LLMS_TEXT = `# PixelStack Enterprise

> PixelStack Enterprise is a high-performance commerce and digital technology platform providing enterprise hardware, laptops, smart devices, and accessories.

## Main Catalog
- [All Products](/products): Complete catalog of enterprise hardware, laptops, smart devices, and electronics.
- [Categories](/categories): Direct access to all product categories including laptops, smartphones, audio, gaming, and components.
- [Daily Deals](/products?deals=true): Time-limited daily discounts and special product bundles.
- [Compare Products](/compare): Feature-by-feature hardware and specification comparison tool.

## Key Categories
- [Laptops & Ultrabooks](/products?category=laptops): Mobile workstations, developer machines, and thin ultrabooks.
- [Smartphones](/products?category=phones): Flagship iOS and Android mobile phones.
- [Audio & Headphones](/products?category=audio): Studio monitors, noise-canceling headsets, and audio gear.
- [Gaming & Consoles](/products?category=gaming): High-performance consoles, graphics accelerators, and peripherals.
- [Computer Hardware](/products?category=parts): Desktop components, GPUs, motherboards, and mechanical keyboards.

## Integration & Agent Endpoints
- [AI Catalog Manifest](/ai-catalog.json): Machine-readable Agent Resource Discovery (ARD) catalog.
- [System Health](/health): API service health check and uptime monitor.
`;

export function GET() {
  return new NextResponse(LLMS_TEXT, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=3600',
    },
  });
}
