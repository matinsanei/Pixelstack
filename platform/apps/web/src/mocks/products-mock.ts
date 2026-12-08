import type { Product, FilterData } from '@/shared/types/filters';

export const MOCK_PRODUCTS: Product[] = [
  {
    id: 'mock-ai-1',
    globalId: 'mock-ai-1',
    name: 'پکیج استارتر API هوش مصنوعی (۵ میلیون توکن)',
    slug: 'ai-api-starter-5m',
    price: 195000,
    image: '/images/ai-showcase/ai-gateway.jpg',
    thumbnail: '/images/ai-showcase/ai-gateway.jpg',
    media: [
      { url: '/images/ai-showcase/ai-gateway.jpg', alt: 'AI API Gateway' },
      { url: '/images/ai-showcase/mcp-server.jpg', alt: 'MCP Infrastructure' },
      { url: '/images/ai-showcase/flux-art.jpg', alt: 'FLUX Vision Output' },
    ],
    images: [
      { url: '/images/ai-showcase/ai-gateway.jpg', alt: 'AI API Gateway' },
      { url: '/images/ai-showcase/mcp-server.jpg', alt: 'MCP Infrastructure' },
      { url: '/images/ai-showcase/flux-art.jpg', alt: 'FLUX Vision Output' },
    ],
    category: { id: 'cat-ai', name: 'سرویس‌های AI API', slug: 'ai-api' },
    rating: 4.9,
    reviewCount: 42,
    inStock: true,
    description:
      'دسترسی یکپارچه به GPT-4o، Claude 3.7 Sonnet، Gemini 2.5 Pro و DeepSeek R1 با یک کلید API سازگار با OpenAI SDK و پرداخت ریالی.',
    variants: [
      {
        id: 'var-ai-1',
        name: '۵ میلیون توکن (اقتصادی)',
        price: 195000,
        quantityAvailable: 50,
        inStock: true,
      },
      {
        id: 'var-ai-1-pro',
        name: '۲۰ میلیون توکن (حرفه‌ای)',
        price: 690000,
        quantityAvailable: 50,
        inStock: true,
      },
    ],
  } as unknown as Product,
  {
    id: 'mock-ai-2',
    globalId: 'mock-ai-2',
    name: 'اشتراک حرفه‌ای Claude 3.7 + GPT-4o',
    slug: 'pro-claude-gpt4o-bundle',
    price: 590000,
    image: '/images/ai-showcase/ai-gateway.jpg',
    thumbnail: '/images/ai-showcase/ai-gateway.jpg',
    media: [
      { url: '/images/ai-showcase/ai-gateway.jpg', alt: 'Claude 3.7 + GPT-4o Bundle' },
      { url: '/images/ai-showcase/flux-art.jpg', alt: 'Multimodal Vision' },
    ],
    images: [
      { url: '/images/ai-showcase/ai-gateway.jpg', alt: 'Claude 3.7 + GPT-4o Bundle' },
      { url: '/images/ai-showcase/flux-art.jpg', alt: 'Multimodal Vision' },
    ],
    category: { id: 'cat-ai', name: 'سرویس‌های AI API', slug: 'ai-api' },
    rating: 5.0,
    reviewCount: 86,
    inStock: true,
    description:
      'بهترین ترکیب برای کدنویسی با Claude Code، OpenCode و چت چندمدله با کنوس کدنویسی.',
    variants: [
      {
        id: 'var-ai-2',
        name: 'اشتراک ماهانه توسعه‌دهنده',
        price: 590000,
        quantityAvailable: 50,
        inStock: true,
      },
    ],
  } as unknown as Product,
  {
    id: 'mock-ai-3',
    globalId: 'mock-ai-3',
    name: 'اعتبار DeepSeek R1 & Llama 3.3 (۲۰ میلیون توکن)',
    slug: 'deepseek-llama-20m',
    price: 340000,
    image: '/images/ai-showcase/mcp-server.jpg',
    thumbnail: '/images/ai-showcase/mcp-server.jpg',
    media: [{ url: '/images/ai-showcase/mcp-server.jpg', alt: 'DeepSeek R1' }],
    images: [{ url: '/images/ai-showcase/mcp-server.jpg', alt: 'DeepSeek R1' }],
    category: { id: 'cat-ai', name: 'مدل‌های استدلالی', slug: 'reasoning-models' },
    rating: 4.8,
    reviewCount: 31,
    inStock: true,
    description:
      'مناسب پردازش‌های پرترافیک، استدلال زنجیره‌ای و ایجنت‌های خودکار با کمترین هزینه.',
    variants: [
      { id: 'var-ai-3', name: '۲۰ میلیون توکن', price: 340000, quantityAvailable: 50, inStock: true },
    ],
  } as unknown as Product,
  {
    id: 'mock-ai-4',
    globalId: 'mock-ai-4',
    name: 'پکیج تولید تصویر FLUX 1.1 Pro (۵۰۰ تصویر)',
    slug: 'flux-pro-500-images',
    price: 1250000,
    image: '/images/ai-showcase/flux-art.jpg',
    thumbnail: '/images/ai-showcase/flux-art.jpg',
    media: [{ url: '/images/ai-showcase/flux-art.jpg', alt: 'FLUX 1.1 Pro' }],
    images: [{ url: '/images/ai-showcase/flux-art.jpg', alt: 'FLUX 1.1 Pro' }],
    category: { id: 'cat-img', name: 'تولید تصویر', slug: 'image-gen' },
    rating: 4.9,
    reviewCount: 19,
    inStock: true,
    description:
      'تولید تصاویر باکیفیت استودیویی از طریق API یکپارچه با خروجی فوری.',
    variants: [
      { id: 'var-ai-4', name: '۵۰۰ تصویر HD', price: 1250000, quantityAvailable: 50, inStock: true },
    ],
  } as unknown as Product,
  {
    id: 'mock-ai-5',
    globalId: 'mock-ai-5',
    name: 'سرور اختصاصی MCP Gateway + ریت‌لیمیتر Redis',
    slug: 'dedicated-mcp-gateway',
    price: 2400000,
    image: '/images/ai-showcase/mcp-server.jpg',
    thumbnail: '/images/ai-showcase/mcp-server.jpg',
    media: [{ url: '/images/ai-showcase/mcp-server.jpg', alt: 'MCP Gateway' }],
    images: [{ url: '/images/ai-showcase/mcp-server.jpg', alt: 'MCP Gateway' }],
    category: { id: 'cat-infra', name: 'زیرساخت و MCP', slug: 'mcp-infra' },
    rating: 4.7,
    reviewCount: 14,
    inStock: true,
    description:
      'هاستینگ اختصاصی سرورهای MCP برای اتصال ایمن دیتابیس، زرین‌پال و ابزارهای سازمانی به LLM.',
    variants: [
      { id: 'var-ai-5', name: 'پلن تیمی ماهانه', price: 2400000, quantityAvailable: 50, inStock: true },
    ],
  } as unknown as Product,
  {
    id: 'mock-ai-6',
    globalId: 'mock-ai-6',
    name: 'بسته سازمانی Gemini 2.5 Pro (کانتکست ۱M)',
    slug: 'gemini-25-pro-enterprise',
    price: 980000,
    image: '/images/ai-showcase/flux-art.jpg',
    thumbnail: '/images/ai-showcase/flux-art.jpg',
    media: [{ url: '/images/ai-showcase/flux-art.jpg', alt: 'Gemini 2.5 Pro' }],
    images: [{ url: '/images/ai-showcase/flux-art.jpg', alt: 'Gemini 2.5 Pro' }],
    category: { id: 'cat-ai', name: 'سرویس‌های AI API', slug: 'ai-api' },
    rating: 4.9,
    reviewCount: 27,
    inStock: true,
    description:
      'تحلیل مخازن کامل کد و اسناد طولانی با پنجره متنی ۱ میلیون توکنی.',
    variants: [
      { id: 'var-ai-6', name: 'بسته سازمانی', price: 980000, quantityAvailable: 50, inStock: true },
    ],
  } as unknown as Product,
];

export const MOCK_FILTER_DATA: FilterData = {
  categories: [
    { id: 'cat-ai', name: 'سرویس‌های AI API', slug: 'ai-api', count: 3 },
    { id: 'cat-reason', name: 'مدل‌های استدلالی', slug: 'reasoning-models', count: 1 },
    { id: 'cat-img', name: 'تولید تصویر', slug: 'image-gen', count: 1 },
    { id: 'cat-infra', name: 'زیرساخت و MCP', slug: 'mcp-infra', count: 1 },
  ],
  brands: [
    { id: 'brand-openai', name: 'OpenAI', slug: 'openai', count: 2 },
    { id: 'brand-anthropic', name: 'Anthropic', slug: 'anthropic', count: 1 },
    { id: 'brand-google', name: 'Google', slug: 'google', count: 1 },
    { id: 'brand-deepseek', name: 'DeepSeek', slug: 'deepseek', count: 1 },
    { id: 'brand-flux', name: 'Black Forest Labs', slug: 'flux', count: 1 },
  ],
  materials: [],
  attributes: [
    {
      key: 'protocol',
      label: 'پروتکل اتصال',
      values: [
        { value: 'OpenAI SDK', count: 4 },
        { value: 'MCP Server', count: 2 },
        { value: 'SSE Streaming', count: 5 },
      ],
    },
  ],
  priceRange: {
    min: 100000,
    max: 3000000,
  },
};

export function findMockProduct(idOrSlug: string): Product | null {
  const decoded = decodeURIComponent(idOrSlug).toLowerCase();
  return (
    MOCK_PRODUCTS.find(
      (p) =>
        p.id.toLowerCase() === decoded ||
        (p.globalId && p.globalId.toLowerCase() === decoded) ||
        p.slug.toLowerCase() === decoded,
    ) || MOCK_PRODUCTS[0]
  );
}
