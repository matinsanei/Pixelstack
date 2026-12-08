export const MOCK_FAQ_EN = {
  categories: [
    { id: 'all', name: 'All Topics', icon: 'grid' },
    { id: 'api', name: 'Unified AI API', icon: 'headset' },
    { id: 'mcp', name: 'MCP & Agents', icon: 'refresh' },
    { id: 'billing', name: 'Billing & Tokens', icon: 'credit-card' },
    { id: 'security', name: 'Keys & Security', icon: 'user' },
  ],
  faqs: [
    {
      id: 'ai-1',
      category: 'api',
      question: 'Is the Artemify AI API compatible with the official OpenAI SDK?',
      answer:
        'Yes. Simply point your OpenAI Python, Node.js, or cURL client base_url to https://api.artemify.cloud/v1 and pass your Artemify API key. Streaming (SSE), JSON mode, and tool calling work out of the box.',
      tags: ['openai', 'sdk', 'base_url', 'streaming'],
    },
    {
      id: 'ai-2',
      category: 'api',
      question: 'Which AI models are available under one API key?',
      answer:
        'You get unified access to 18+ providers including OpenAI (GPT-4o, GPT-4o Mini), Anthropic (Claude 3.7 Sonnet), Google (Gemini 2.5 Pro), DeepSeek R1, Meta Llama 3.3 70B, and FLUX 1.1 Pro.',
      tags: ['models', 'gpt-4o', 'claude', 'deepseek', 'gemini'],
    },
    {
      id: 'ai-3',
      category: 'mcp',
      question: 'How do I connect Claude Code or OpenCode to Artemify?',
      answer:
        'Set ANTHROPIC_BASE_URL to https://api.artemify.cloud and ANTHROPIC_AUTH_TOKEN to your scoped API key, or copy the ready-to-use opencode.json config from /ai/api-keys.',
      tags: ['claude code', 'opencode', 'cli', 'config'],
    },
    {
      id: 'ai-4',
      category: 'mcp',
      question: 'What can I do in the MCP Servers panel?',
      answer:
        'In /ai/mcp you can create and attach Streamable HTTP, SSE, or stdio MCP servers—such as PostgreSQL read replicas, ZarinPal billing tools, or web search—and export your mcp.json configuration.',
      tags: ['mcp', 'tools', 'database', 'zarinpal'],
    },
    {
      id: 'ai-5',
      category: 'billing',
      question: 'How are tokens metered and billed?',
      answer:
        'Every streaming and non-streaming completion is metered atomically by exact prompt and completion tokens and deducted from your wallet balance. You can top up in IRT via ZarinPal or buy prepaid token bundles in /products.',
      tags: ['billing', 'tokens', 'wallet', 'zarinpal'],
    },
    {
      id: 'ai-6',
      category: 'security',
      question: 'Can I restrict an API key to specific models and rate limits?',
      answer:
        'Yes. When generating a key in /ai/api-keys, you can set a monthly spend cap, RPM rate limit (30/120/600), expiration window, allowed model scopes, and 2FA OTP reveal protection.',
      tags: ['security', '2fa', 'otp', 'rate-limit', 'scopes'],
    },
  ],
};

export const MOCK_FAQ_FA = {
  categories: [
    { id: 'all', name: 'همه موضوعات', icon: 'grid' },
    { id: 'api', name: 'API یکپارچه AI', icon: 'headset' },
    { id: 'mcp', name: 'MCP و ایجنت‌ها', icon: 'refresh' },
    { id: 'billing', name: 'کیف پول و تعرفه', icon: 'credit-card' },
    { id: 'security', name: 'امنیت و کلیدها', icon: 'user' },
  ],
  faqs: [
    {
      id: 'ai-1',
      category: 'api',
      question: 'آیا API آرتمیفای با SDK رسمی OpenAI سازگار است؟',
      answer:
        'بله، کافی است base_url را در کلاینت Python، Node.js یا cURL روی https://api.artemify.cloud/v1 قرار دهید. استریم SSE، حالت JSON و Tool Calling بدون تغییر کد کار می‌کنند.',
      tags: ['openai', 'sdk', 'streaming'],
    },
    {
      id: 'ai-2',
      category: 'mcp',
      question: 'چطور Claude Code یا OpenCode را به این سرویس متصل کنیم؟',
      answer:
        'در صفحه /ai/api-keys آموزش کامل تنظیم ANTHROPIC_BASE_URL برای Claude Code و فایل opencode.json به‌همراه پرامپت آماده قرار دارد.',
      tags: ['claude code', 'opencode', 'mcp'],
    },
    {
      id: 'ai-3',
      category: 'billing',
      question: 'نحوه محاسبه هزینه توکن‌ها و شارژ کیف پول چگونه است؟',
      answer:
        'مصرف هر درخواست بر اساس تعداد دقیق توکن ورودی و خروجی محاسبه و از کیف پول تومانی شما کسر می‌شود. همچنین می‌توانید بسته‌های آماده را از /products تهیه کنید.',
      tags: ['کیف پول', 'زرین‌پال', 'توکن'],
    },
    {
      id: 'ai-4',
      category: 'security',
      question: 'آیا می‌توانم برای هر کلید API سقف مصرف و مدل مجاز تعیین کنم؟',
      answer:
        'بله، هنگام ساخت کلید در /ai/api-keys امکان تعیین سقف هزینه، ریت‌لیمیت (RPM)، تاریخ انقضا، مدل‌های مجاز و تایید دو مرحله‌ای (OTP) وجود دارد.',
      tags: ['امنیت', 'otp', 'محدودیت'],
    },
  ],
};
