import type { BlogPost } from '@/features/blog/services/blog.api.service';

export const MOCK_BLOG_POSTS_EN: BlogPost[] = [
  {
    slug: 'unified-ai-api-gateway-architecture',
    title: 'How to Route GPT-4o, Claude 3.7, and DeepSeek Through One Unified API',
    excerpt:
      'Learn how to eliminate provider lock-in with an OpenAI-compatible gateway, circuit breakers, and atomic per-token metering.',
    content: `<h2>Why Use a Unified AI Gateway?</h2><p>Modern AI applications rarely rely on a single model. By routing requests through <strong>Artemify AI Gateway</strong>, you can switch between <code>openai/gpt-4o</code>, <code>anthropic/claude-3.7-sonnet</code>, and <code>deepseek/deepseek-r1</code> with a single parameter change.</p><pre><code>from openai import OpenAI\nclient = OpenAI(base_url="https://api.artemify.cloud/v1", api_key="sk-art-live-...")</code></pre><p>Built-in Redis sliding-window rate limiters and automatic failover keep your latency low and your uptime at 99.9%.</p>`,
    coverImage: { url: '/images/ai-showcase/ai-gateway.jpg' },
    author: { name: 'Artemify Engineering' },
    createdAt: '2026-12-01T10:00:00Z',
    publishedDate: '2026-12-01',
  },
  {
    slug: 'connecting-claude-code-and-opencode-to-mcp',
    title: 'Connecting Claude Code & OpenCode to Custom MCP Servers',
    excerpt:
      'A step-by-step guide to wiring PostgreSQL, ZarinPal billing, and internal tools into your coding agent via Model Context Protocol.',
    content: `<h2>Supercharge Your Coding Agent with MCP</h2><p>The Model Context Protocol (MCP) lets <strong>Claude Code</strong> and <strong>OpenCode</strong> securely query databases, inspect logs, and trigger payments without custom glue code.</p><p>Configure <code>ANTHROPIC_BASE_URL</code> and attach your managed MCP endpoints directly from <code>/ai/mcp</code>.</p>`,
    coverImage: { url: '/images/ai-showcase/mcp-server.jpg' },
    author: { name: 'DevTools Team' },
    createdAt: '2026-11-28T14:30:00Z',
    publishedDate: '2026-11-28',
  },
  {
    slug: 'flux-1-1-pro-image-generation-api-guide',
    title: 'Generating Studio-Grade Visuals with FLUX 1.1 Pro API',
    excerpt:
      'Best practices for prompt engineering, aspect ratios, and high-throughput image generation pipelines in production.',
    content: `<h2>Production Image Generation</h2><p><strong>FLUX 1.1 Pro</strong> delivers crisp lighting, glassmorphic reflections, and high prompt adherence via a single REST call.</p><p>Pair it with your unified Artemify wallet for instant per-image billing.</p>`,
    coverImage: { url: '/images/ai-showcase/flux-art.jpg' },
    author: { name: 'Vision Lab' },
    createdAt: '2026-11-22T09:15:00Z',
    publishedDate: '2026-11-22',
  },
  {
    slug: 'streaming-sse-and-redis-rate-limiting',
    title: 'Scaling Sub-Second SSE Streaming with NGINX and Redis Lua',
    excerpt:
      'How we keep time-to-first-token (TTFT) under 250ms while enforcing per-key RPM and spend caps atomically.',
    content: `<h2>Zero-Buffer Streaming</h2><p>Disabling proxy buffering (<code>X-Accel-Buffering: no</code>) and running atomic Lua scripts in Redis ensures token streams reach your users immediately without race conditions.</p>`,
    coverImage: { url: '/images/ai-gallery/ai-3.jpg' },
    author: { name: 'Infrastructure Team' },
    createdAt: '2026-11-15T16:00:00Z',
    publishedDate: '2026-11-15',
  },
  {
    slug: 'building-live-code-canvas-with-codemirror',
    title: 'Building a Zero-CSP-Error AI Code Canvas with CodeMirror 6',
    excerpt:
      'Why we replaced heavy blob-worker editors with CodeMirror 6 and JetBrains Mono for an instant, Gemini-style Canvas.',
    content: `<h2>Fast, CSP-Safe Code Editing</h2><p>CodeMirror 6 runs cleanly in Next.js 16 + React 19 with zero <code>blob:</code> workers, custom Material-3 syntax palettes, and live HTML/Markdown preview.</p>`,
    coverImage: { url: '/images/ai-gallery/ai-5.jpg' },
    author: { name: 'Frontend Guild' },
    createdAt: '2026-11-10T11:20:00Z',
    publishedDate: '2026-11-10',
  },
  {
    slug: 'deepseek-r1-vs-claude-3-7-sonnet-benchmarks',
    title: 'DeepSeek R1 vs. Claude 3.7 Sonnet: Cost & Latency Benchmarks',
    excerpt:
      'Real-world token cost, reasoning accuracy, and throughput comparisons across 10,000 production coding prompts.',
    content: `<h2>Choosing the Right Model per Task</h2><p>Use <strong>Claude 3.7 Sonnet</strong> for complex multi-file refactoring and <strong>DeepSeek R1</strong> for high-volume reasoning pipelines at a fraction of the cost.</p>`,
    coverImage: { url: '/images/ai-gallery/ai-6.jpg' },
    author: { name: 'AI Research' },
    createdAt: '2026-11-04T08:45:00Z',
    publishedDate: '2026-11-04',
  },
];

export const MOCK_BLOG_POSTS_FA: BlogPost[] = [
  {
    slug: 'unified-ai-api-gateway-architecture',
    title: 'اتصال همزمان GPT-4o، Claude 3.7 و DeepSeek از طریق یک API واحد',
    excerpt:
      'چطور با یک گیت‌وی سازگار با OpenAI SDK بدون تغییر کد بین بهترین مدل‌های هوش مصنوعی سوییچ کنیم.',
    content: `<h2>چرا گیت‌وی یکپارچه هوش مصنوعی؟</h2><p>با استفاده از گیت‌وی <strong>آرتمیفای</strong> می‌توانید تنها با تغییر نام مدل، درخواست‌های خود را به مدل‌های برتر دنیا ارسال کنید و هزینه را به‌صورت ریالی مدیریت نمایید.</p>`,
    coverImage: { url: '/images/ai-showcase/ai-gateway.jpg' },
    author: { name: 'تیم مهندسی آرتمیفای' },
    createdAt: '2026-12-01T10:00:00Z',
    publishedDate: '2026-12-01',
  },
  {
    slug: 'connecting-claude-code-and-opencode-to-mcp',
    title: 'آموزش اتصال Claude Code و OpenCode به سرورهای اختصاصی MCP',
    excerpt:
      'راهنمای گام‌به‌گام اتصال دیتابیس PostgreSQL، درگاه زرین‌پال و ابزارهای جستجو به ایجنت کدنویسی شما.',
    content: `<h2>قدرت‌بخشی به ایجنت‌های کدنویسی با MCP</h2><p>پروتکل MCP به ایجنت‌ها اجازه می‌دهد مستقیماً و ایمن با ابزارهای سازمانی و دیتابیس تعامل داشته باشند.</p>`,
    coverImage: { url: '/images/ai-showcase/mcp-server.jpg' },
    author: { name: 'تیم ابزارهای توسعه' },
    createdAt: '2026-11-28T14:30:00Z',
    publishedDate: '2026-11-28',
  },
  {
    slug: 'flux-1-1-pro-image-generation-api-guide',
    title: 'تولید تصاویر استودیویی با API مدل FLUX 1.1 Pro',
    excerpt:
      'نکات حرفه‌ای پرامپت‌نویسی و بهینه‌سازی هزینه تولید تصویر در مقیاس بالا.',
    content: `<h2>تولید تصویر در مقیاس پروداکشن</h2><p>مدل <strong>FLUX 1.1 Pro</strong> خروجی‌هایی با جزئیات بالا و نورپردازی دقیق را از طریق یک درخواست ساده REST فراهم می‌کند.</p>`,
    coverImage: { url: '/images/ai-showcase/flux-art.jpg' },
    author: { name: 'آزمایشگاه بینایی' },
    createdAt: '2026-11-22T09:15:00Z',
    publishedDate: '2026-11-22',
  },
];

export function getMockBlogPosts(locale: string = 'fa'): BlogPost[] {
  return locale === 'en' ? MOCK_BLOG_POSTS_EN : MOCK_BLOG_POSTS_FA;
}

export function findMockBlogPost(slug: string, locale: string = 'fa'): BlogPost | null {
  const list = getMockBlogPosts(locale);
  return list.find((p) => p.slug === slug) || MOCK_BLOG_POSTS_EN.find((p) => p.slug === slug) || list[0] || null;
}
