/**
 * Curated Enterprise Mock CMS Layout (12-Section Editorial Flow)
 * - Block 1 is strictly `blocks.hero-carousel`
 * - Zero emojis, English copy, 18 AI providers, and SearchHeroBlock included
 * - Distinct real images distributed cleanly across sections
 */

const HERO_IMAGES = {
  gateway: '/images/ai-showcase/ai-gateway.jpg',
  mcp: '/images/ai-showcase/mcp-server.jpg',
  flux: '/images/ai-showcase/flux-art.jpg',
};

const PHOTO_POOL = [
  '/images/ai-gallery/ai-1.jpg',
  '/images/ai-gallery/ai-2.jpg',
  '/images/ai-gallery/ai-3.jpg',
  '/images/ai-gallery/ai-4.jpg',
  '/images/ai-gallery/ai-5.jpg',
  '/images/ai-gallery/ai-6.jpg',
  '/images/ai-gallery/ai-7.jpg',
  '/images/ai-gallery/ai-8.jpg',
  '/images/ai-gallery/ai-9.jpg',
];

const ALL_PROVIDERS = [
  { id: 1, name: 'OpenAI', logo: { url: '/images/ai-logos/openai.svg' } },
  { id: 2, name: 'Anthropic Claude', logo: { url: '/images/ai-logos/claude.svg' } },
  { id: 3, name: 'Google Gemini', logo: { url: '/images/ai-logos/gemini.svg' } },
  { id: 4, name: 'DeepSeek', logo: { url: '/images/ai-logos/deepseek.svg' } },
  { id: 5, name: 'Meta Llama', logo: { url: '/images/ai-logos/meta.svg' } },
  { id: 6, name: 'FLUX Vision', logo: { url: '/images/ai-logos/flux.svg' } },
  { id: 7, name: 'xAI Grok', logo: { url: '/images/ai-logos/grok.svg' } },
  { id: 8, name: 'Mistral AI', logo: { url: '/images/ai-logos/mistral.svg' } },
  { id: 9, name: 'Groq LPU', logo: { url: '/images/ai-logos/groq.svg' } },
  { id: 10, name: 'Perplexity', logo: { url: '/images/ai-logos/perplexity.svg' } },
  { id: 11, name: 'Cohere', logo: { url: '/images/ai-logos/cohere.svg' } },
  { id: 12, name: 'Alibaba Qwen', logo: { url: '/images/ai-logos/qwen.svg' } },
  { id: 13, name: 'Hugging Face', logo: { url: '/images/ai-logos/huggingface.svg' } },
  { id: 14, name: 'Ollama', logo: { url: '/images/ai-logos/ollama.svg' } },
  { id: 15, name: 'OpenRouter', logo: { url: '/images/ai-logos/openrouter.svg' } },
  { id: 16, name: 'Together AI', logo: { url: '/images/ai-logos/together.svg' } },
  { id: 17, name: 'Replicate', logo: { url: '/images/ai-logos/replicate.svg' } },
  { id: 18, name: 'Stability AI', logo: { url: '/images/ai-logos/stability.svg' } },
];

export const MOCK_HOME_LAYOUT: any[] = [
  // 1. Hero Carousel (Strictly first block)
  {
    id: 'block-main-hero',
    __component: 'blocks.hero-carousel',
    heroslider: [
      {
        id: 'hs1',
        title: 'Unified AI API Gateway for Every Flagship Model',
        subtitle:
          'Route GPT-4o, Claude 3.7 Sonnet, Gemini 2.5 Pro, and DeepSeek R1 through one OpenAI-compatible endpoint.',
        image: [{ url: HERO_IMAGES.gateway, width: 1600, height: 900 }],
        desktopImage: [{ url: HERO_IMAGES.gateway, width: 1920, height: 1080 }],
        link: '/ai',
        ctaText: 'Open AI Workspace',
      },
      {
        id: 'hs2',
        title: 'Build and Attach Custom MCP Servers in Seconds',
        subtitle:
          'Wire databases, payment gateways, and internal APIs directly into Claude Code and OpenCode.',
        image: [{ url: PHOTO_POOL[2], width: 1600, height: 900 }],
        desktopImage: [{ url: PHOTO_POOL[2], width: 1920, height: 1080 }],
        link: '/ai/mcp',
        ctaText: 'Configure MCP',
      },
      {
        id: 'hs3',
        title: 'Studio-Grade FLUX 1.1 Pro & Live Code Canvas',
        subtitle:
          'Edit generated code with JetBrains Mono & CodeMirror 6 alongside real-time streaming chat.',
        image: [{ url: HERO_IMAGES.flux, width: 1600, height: 900 }],
        desktopImage: [{ url: HERO_IMAGES.flux, width: 1920, height: 1080 }],
        link: '/products',
        ctaText: 'Explore API Packs',
      },
    ],
  },

  // 2. Top Capability Ticker
  {
    id: 'block-top-marquee',
    __component: 'blocks.marquee',
    speed: 35,
    items: [
      { id: 'm1', title: '100% OpenAI SDK Compatible — Ready for Claude Code and OpenCode' },
      { id: 'm2', title: 'Sub-second SSE Streaming with Per-Token Atomic Metering' },
      { id: 'm3', title: 'Scoped API Keys with 2FA Reveal, RPM Caps, and Webhook Secrets' },
      { id: 'm4', title: 'Managed MCP Registry for Databases, Payments, and Search Tools' },
    ],
  },

  // 3. Supported AI Model Providers (18 Providers — immediately visible under Hero)
  {
    id: 'block-providers-slider',
    __component: 'blocks.brand-slider',
    title: 'Supported AI Model Providers (18+ Integrations)',
    BrandLogo: ALL_PROVIDERS,
  },

  // 4. Search Hero Block (Search AI Models & API Packs)
  {
    id: 'block-search-hero',
    __component: 'product-listing.searchbar',
    title: 'Search AI Models, API Packs & MCP Servers',
    subtitle:
      'Find GPT-4o, Claude 3.7, DeepSeek R1, token bundles, or ready-to-deploy MCP infrastructure',
    showTitle: true,
    showSubtitle: true,
    banner: [{ url: PHOTO_POOL[3], width: 1600, height: 600 }],
  },

  // 5. Core Platform Destinations
  {
    id: 'block-main-cats',
    __component: 'blocks.categories',
    title: 'Explore the Artemify AI Platform',
    subtitle: 'Direct access to multi-model chat, API keys, MCP servers, and live UI tools',
    layout: 'grid',
    categories: [
      { title: 'AI Chat & Code Canvas', link: '/ai', image: { url: PHOTO_POOL[0] } },
      { title: 'Flagship Model Directory', link: '/ai/models', image: { url: PHOTO_POOL[1] } },
      { title: 'API Keys & SDK Docs', link: '/ai/api-keys', image: { url: PHOTO_POOL[4] } },
      { title: 'MCP Servers & Tools', link: '/ai/mcp', image: { url: HERO_IMAGES.mcp } },
    ],
  },

  // 6. Featured AI API & MCP Products
  {
    id: 'block-featured-ai-packs',
    __component: 'blocks.featured-products',
    title: 'AI Compute & API Packages',
    subtitle: 'Instant provisioning with unified token metering and multi-model routing',
    products: [
      {
        id: 'mock-ai-1',
        name: 'AI API Starter Pack (5M Tokens)',
        slug: 'ai-api-starter-5m',
        thumbnail: { url: PHOTO_POOL[5] },
        pricing: { priceRange: { start: { gross: { amount: 195000, currency: 'IRT' } } } },
      },
      {
        id: 'mock-ai-2',
        name: 'Claude 3.7 + GPT-4o Pro Bundle',
        slug: 'pro-claude-gpt4o-bundle',
        thumbnail: { url: PHOTO_POOL[6] },
        pricing: { priceRange: { start: { gross: { amount: 590000, currency: 'IRT' } } } },
      },
      {
        id: 'mock-ai-3',
        name: 'DeepSeek R1 & Llama 3.3 (20M Tokens)',
        slug: 'deepseek-llama-20m',
        thumbnail: { url: PHOTO_POOL[7] },
        pricing: { priceRange: { start: { gross: { amount: 340000, currency: 'IRT' } } } },
      },
      {
        id: 'mock-ai-5',
        name: 'Dedicated MCP Gateway + Redis Limiter',
        slug: 'dedicated-mcp-gateway',
        thumbnail: { url: PHOTO_POOL[8] },
        pricing: { priceRange: { start: { gross: { amount: 2400000, currency: 'IRT' } } } },
      },
    ],
  },

  // 7. Mid-page Developer Spotlight Banner
  {
    id: 'block-promo-banner-1',
    __component: 'blocks.promotional-banner',
    title: 'Connect Claude Code & OpenCode with One Unified Key',
    subtitle:
      'Drop-in OpenAI SDK compatibility, low-latency SSE streaming, and real-time token metering.',
    button_text: 'Get API Key & Setup Guide',
    button_link: '/ai/api-keys',
    background_image: [{ url: HERO_IMAGES.gateway, width: 1400, height: 700 }],
  },

  // 8. New AI Releases Carousel
  {
    id: 'block-new-ai-releases',
    __component: 'blocks.new-products',
    title: 'Newly Added Models & Tooling',
    subtitle: 'Latest multimodal, reasoning, and MCP endpoints available on your API key',
    products: [
      {
        id: 'mock-ai-4',
        name: 'FLUX 1.1 Pro Studio (500 Images)',
        slug: 'flux-pro-500-images',
        thumbnail: { url: HERO_IMAGES.flux },
        pricing: { priceRange: { start: { gross: { amount: 1250000, currency: 'IRT' } } } },
      },
      {
        id: 'mock-ai-6',
        name: 'Gemini 2.5 Pro Enterprise (1M Context)',
        slug: 'gemini-25-pro-enterprise',
        thumbnail: { url: PHOTO_POOL[0] },
        pricing: { priceRange: { start: { gross: { amount: 980000, currency: 'IRT' } } } },
      },
      {
        id: 'mock-ai-1',
        name: 'Groq LPU Ultra-Low-Latency Tier',
        slug: 'ai-api-starter-5m',
        thumbnail: { url: PHOTO_POOL[1] },
        pricing: { priceRange: { start: { gross: { amount: 240000, currency: 'IRT' } } } },
      },
      {
        id: 'mock-ai-3',
        name: 'Qwen 2.5 Coder 32B Dedicated',
        slug: 'deepseek-llama-20m',
        thumbnail: { url: PHOTO_POOL[4] },
        pricing: { priceRange: { start: { gross: { amount: 310000, currency: 'IRT' } } } },
      },
    ],
  },

  // 9. Developer Token Deals
  {
    id: 'block-daily-deal-1',
    __component: 'blocks.daily-deal',
    title: 'Developer Token & Vision Deals',
    deals: [
      {
        id: 'dd-1',
        rank_text: 'Best Value #1',
        enrichedProduct: {
          id: 'mock-ai-4',
          name: 'FLUX 1.1 Pro Studio (500 Images)',
          slug: 'flux-pro-500-images',
          thumbnail: { url: HERO_IMAGES.flux },
          pricing: { priceRange: { start: { gross: { amount: 1250000, currency: 'IRT' } } } },
        },
      },
      {
        id: 'dd-2',
        rank_text: 'Top Enterprise #2',
        enrichedProduct: {
          id: 'mock-ai-6',
          name: 'Gemini 2.5 Pro Enterprise (1M Context)',
          slug: 'gemini-25-pro-enterprise',
          thumbnail: { url: PHOTO_POOL[5] },
          pricing: { priceRange: { start: { gross: { amount: 980000, currency: 'IRT' } } } },
        },
      },
      {
        id: 'dd-3',
        rank_text: 'Infrastructure #3',
        enrichedProduct: {
          id: 'mock-ai-5',
          name: 'Managed MCP Server Hosting',
          slug: 'dedicated-mcp-gateway',
          thumbnail: { url: HERO_IMAGES.mcp },
          pricing: { priceRange: { start: { gross: { amount: 2100000, currency: 'IRT' } } } },
        },
      },
    ],
  },

  // 10. Second Promo Banner (Workspace & Canvas)
  {
    id: 'block-promo-banner-2',
    __component: 'blocks.promotional-banner',
    title: 'Interactive Chat Workspace with CodeMirror Canvas',
    subtitle:
      'Test prompts, inspect token costs, and edit live code with JetBrains Mono in one unified shell.',
    button_text: 'Try AI Chat & Canvas',
    button_link: '/ai',
    background_image: [{ url: HERO_IMAGES.mcp, width: 1400, height: 700 }],
  },

  // 11. Hot Deals Strip
  {
    id: 'block-hot-deals-1',
    __component: 'blocks.hot-deals',
    title: 'High-Volume Enterprise Bundles',
    products: [
      {
        id: 'mock-ai-2',
        name: 'Claude 3.7 Sonnet Team Quota',
        slug: 'pro-claude-gpt4o-bundle',
        thumbnail: { url: PHOTO_POOL[6] },
        pricing: { priceRange: { start: { gross: { amount: 590000, currency: 'IRT' } } } },
      },
      {
        id: 'mock-ai-5',
        name: 'Dedicated Redis + MCP Cluster',
        slug: 'dedicated-mcp-gateway',
        thumbnail: { url: PHOTO_POOL[7] },
        pricing: { priceRange: { start: { gross: { amount: 2400000, currency: 'IRT' } } } },
      },
      {
        id: 'mock-ai-1',
        name: 'OpenAI + DeepSeek Failover Pack',
        slug: 'ai-api-starter-5m',
        thumbnail: { url: PHOTO_POOL[8] },
        pricing: { priceRange: { start: { gross: { amount: 195000, currency: 'IRT' } } } },
      },
    ],
  },

  // 12. Closing SLA & Reliability Strip
  {
    id: 'block-bottom-marquee',
    __component: 'blocks.marquee',
    speed: 32,
    items: [
      { id: 'bm-1', title: '99.9% Gateway Uptime & Smart Failover Routing' },
      { id: 'bm-2', title: '2FA Protected API Secrets with Custom Model Scopes' },
      { id: 'bm-3', title: 'Live Playground & CodeMirror Canvas Included' },
      { id: 'bm-4', title: '18+ Frontier AI Providers Under One Endpoint' },
    ],
  },
];
