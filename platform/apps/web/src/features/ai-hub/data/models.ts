export type ModelCategory = 'flagship' | 'reasoning' | 'fast' | 'image';

export interface AiModel {
  id: string;
  apiId: string;
  name: string;
  provider: string;
  providerColor: string;
  logoUrl: string;
  monochromeLogo?: boolean;
  badge?: string;
  badgeEn?: string;
  category: ModelCategory;
  contextWindow: string;
  inputPriceToman: number; // per 1M tokens
  outputPriceToman: number; // per 1M tokens
  latencyMs: number;
  tokensPerSec: number;
  descriptionFa: string;
  descriptionEn: string;
  capabilities: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  modelId?: string;
  modelName?: string;
  tokens?: number;
  latencyMs?: number;
  costToman?: number;
  reactions?: Record<string, number>;
  replyTo?: {
    id: string;
    sender: string;
    excerpt: string;
  };
  createdAt: string;
}

export interface ChatThread {
  id: string;
  title: string;
  modelId: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsed: string;
  lastUsedEn?: string;
  usageToman: number;
  limitToman: number;
  rpmLimit?: number;
  expiresIn?: string;
  allowedModels?: string[];
  permissions?: string[];
  status: 'active' | 'paused' | 'revoked';
}

export interface McpServerItem {
  id: string;
  name: string;
  transport: 'stdio' | 'sse' | 'streamable-http';
  endpointOrCommand: string;
  description: string;
  tools: string[];
  enabled: boolean;
  latencyMs: number;
  callsToday: number;
}

export interface UsageLogItem {
  id: string;
  timestamp: string;
  timestampEn?: string;
  modelApiId: string;
  promptTokens: number;
  completionTokens: number;
  costToman: number;
  latencyMs: number;
  status: 200 | 429;
}

export const AI_MODELS: AiModel[] = [
  {
    id: 'gpt-4o',
    apiId: 'openai/gpt-4o',
    name: 'GPT-4o',
    provider: 'OpenAI',
    providerColor: '#10A37F',
    logoUrl: '/images/ai-logos/openai.svg',
    monochromeLogo: true,
    badge: 'محبوب‌ترین',
    badgeEn: 'Most Popular',
    category: 'flagship',
    contextWindow: '128K',
    inputPriceToman: 185000,
    outputPriceToman: 740000,
    latencyMs: 420,
    tokensPerSec: 94,
    descriptionFa: 'مدل پرچمدار چندوجهی با سرعت بالا برای مکالمه، تحلیل داده و تولید کد.',
    descriptionEn: 'Flagship multimodal model with fast responses for chat, analysis, and code.',
    capabilities: ['Vision', 'JSON Mode', 'Tools', 'Streaming'],
  },
  {
    id: 'claude-3-7-sonnet',
    apiId: 'anthropic/claude-3.7-sonnet',
    name: 'Claude 3.7 Sonnet',
    provider: 'Anthropic',
    providerColor: '#D97757',
    logoUrl: '/images/ai-logos/claude.svg',
    badge: 'بهترین کدنویسی',
    badgeEn: 'Best for Coding',
    category: 'reasoning',
    contextWindow: '200K',
    inputPriceToman: 220000,
    outputPriceToman: 1100000,
    latencyMs: 510,
    tokensPerSec: 82,
    descriptionFa: 'دقیق‌ترین مدل برای مهندسی نرم‌افزار، معماری سیستم و نوشتن متن طبیعی.',
    descriptionEn: 'Top-tier model for software engineering, architecture, and nuanced writing.',
    capabilities: ['200K Context', 'Extended Thinking', 'Tools', 'Vision'],
  },
  {
    id: 'gemini-2-5-pro',
    apiId: 'google/gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'Google',
    providerColor: '#4285F4',
    logoUrl: '/images/ai-logos/gemini.svg',
    badge: 'کانتکست ۱M',
    badgeEn: '1M Context',
    category: 'flagship',
    contextWindow: '1M',
    inputPriceToman: 95000,
    outputPriceToman: 750000,
    latencyMs: 480,
    tokensPerSec: 110,
    descriptionFa: 'پنجره متنی عظیم ۱ میلیون توکنی مناسب تحلیل مخازن کد و اسناد طولانی.',
    descriptionEn: 'Massive 1M token context window ideal for full codebases and long documents.',
    capabilities: ['1M Context', 'Multimodal', 'Reasoning', 'Streaming'],
  },
  {
    id: 'deepseek-r1',
    apiId: 'deepseek/deepseek-r1',
    name: 'DeepSeek R1',
    provider: 'DeepSeek',
    providerColor: '#4F46E5',
    logoUrl: '/images/ai-logos/deepseek.svg',
    badge: 'اقتصادی و هوشمند',
    badgeEn: 'Fast & Smart',
    category: 'reasoning',
    contextWindow: '128K',
    inputPriceToman: 42000,
    outputPriceToman: 165000,
    latencyMs: 650,
    tokensPerSec: 70,
    descriptionFa: 'استدلال زنجیره‌ای پیشرفته با هزینه بسیار پایین‌تر نسبت به مدل‌های هم‌رده.',
    descriptionEn: 'Advanced chain-of-thought reasoning at a fraction of flagship pricing.',
    capabilities: ['Reasoning', 'Math & Code', 'JSON Mode'],
  },
  {
    id: 'llama-3-3-70b',
    apiId: 'meta/llama-3.3-70b-instruct',
    name: 'Llama 3.3 70B',
    provider: 'Meta',
    providerColor: '#0668E1',
    logoUrl: '/images/ai-logos/meta.svg',
    category: 'fast',
    contextWindow: '128K',
    inputPriceToman: 28000,
    outputPriceToman: 45000,
    latencyMs: 210,
    tokensPerSec: 185,
    descriptionFa: 'سرعت پردازش فوق‌العاده بالا و هزینه ناچیز برای چت‌بات‌ها و اتوماسیون.',
    descriptionEn: 'Ultra-fast inference and low cost for high-volume chatbots and pipelines.',
    capabilities: ['Ultra Fast', 'Open Weights', 'Streaming'],
  },
  {
    id: 'gpt-4o-mini',
    apiId: 'openai/gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'OpenAI',
    providerColor: '#10A37F',
    logoUrl: '/images/ai-logos/openai.svg',
    monochromeLogo: true,
    category: 'fast',
    contextWindow: '128K',
    inputPriceToman: 12000,
    outputPriceToman: 48000,
    latencyMs: 190,
    tokensPerSec: 160,
    descriptionFa: 'مدل سبک، سریع و مقرون‌به‌صرفه برای دسته‌بندی، خلاصه‌سازی و ایجنت‌های پرترافیک.',
    descriptionEn: 'Lightweight, fast, and cost-effective for classification and high-traffic agents.',
    capabilities: ['Low Latency', 'JSON Mode', 'Vision'],
  },
  {
    id: 'flux-1-pro',
    apiId: 'black-forest-labs/flux-1.1-pro',
    name: 'FLUX 1.1 Pro',
    provider: 'Black Forest',
    providerColor: '#EC4899',
    logoUrl: '/images/ai-logos/flux.svg',
    monochromeLogo: true,
    badge: 'تولید تصویر',
    badgeEn: 'Image Gen',
    category: 'image',
    contextWindow: 'Image',
    inputPriceToman: 0,
    outputPriceToman: 3200, // per image mock display
    latencyMs: 2400,
    tokensPerSec: 1,
    descriptionFa: 'تولید تصویر با کیفیت استودیویی و درک دقیق پرامپت‌های پیچیده از طریق API.',
    descriptionEn: 'Studio-grade image generation with high prompt adherence via unified API.',
    capabilities: ['Text-to-Image', '1024x1024', 'High Detail'],
  },
];

export const INITIAL_API_KEYS: ApiKeyItem[] = [
  {
    id: 'key-1',
    name: 'Production Backend',
    prefix: 'sk-art-live-9f2a••••••8c14',
    createdAt: '1405/09/01',
    lastUsed: '۲ دقیقه پیش',
    lastUsedEn: '2m ago',
    usageToman: 142500,
    limitToman: 500000,
    rpmLimit: 120,
    expiresIn: '90d',
    allowedModels: ['openai/gpt-4o', 'anthropic/claude-3.7-sonnet'],
    permissions: ['chat', 'embeddings'],
    status: 'active',
  },
  {
    id: 'key-2',
    name: 'Staging & QA Bot',
    prefix: 'sk-art-test-3b7d••••••1e09',
    createdAt: '1405/08/18',
    lastUsed: '۳ ساعت پیش',
    lastUsedEn: '3h ago',
    usageToman: 28400,
    limitToman: 100000,
    rpmLimit: 30,
    expiresIn: '30d',
    allowedModels: ['deepseek/deepseek-r1'],
    permissions: ['chat'],
    status: 'active',
  },
];

export const INITIAL_MCP_SERVERS: McpServerItem[] = [
  {
    id: 'mcp-1',
    name: 'ZarinPal Billing MCP',
    transport: 'streamable-http',
    endpointOrCommand: 'https://mcp.artemify.cloud/zarinpal/v1',
    description: 'Create payment links, verify callbacks, and inspect wallet balances.',
    tools: ['create_payment', 'verify_transaction', 'get_wallet_balance'],
    enabled: true,
    latencyMs: 42,
    callsToday: 184,
  },
  {
    id: 'mcp-2',
    name: 'PostgreSQL Read Replica',
    transport: 'stdio',
    endpointOrCommand: 'npx -y @modelcontextprotocol/server-postgres',
    description: 'Read-only SQL analytics and schema inspection for AI agents.',
    tools: ['query_readonly', 'list_tables', 'describe_table'],
    enabled: true,
    latencyMs: 18,
    callsToday: 412,
  },
  {
    id: 'mcp-3',
    name: 'Web Search & Fetch',
    transport: 'sse',
    endpointOrCommand: 'https://mcp.artemify.cloud/search/sse',
    description: 'Real-time web search and markdown page extraction.',
    tools: ['web_search', 'fetch_markdown'],
    enabled: false,
    latencyMs: 115,
    callsToday: 0,
  },
];

export const INITIAL_USAGE_LOGS: UsageLogItem[] = [
  {
    id: 'log-1',
    timestamp: '۰۶:۵۴:۱۲',
    timestampEn: '06:54:12',
    modelApiId: 'anthropic/claude-3.7-sonnet',
    promptTokens: 1420,
    completionTokens: 680,
    costToman: 1060,
    latencyMs: 530,
    status: 200,
  },
  {
    id: 'log-2',
    timestamp: '۰۶:۴۹:۰۵',
    timestampEn: '06:49:05',
    modelApiId: 'openai/gpt-4o',
    promptTokens: 890,
    completionTokens: 410,
    costToman: 468,
    latencyMs: 410,
    status: 200,
  },
  {
    id: 'log-3',
    timestamp: '۰۶:۴۲:۳۳',
    timestampEn: '06:42:33',
    modelApiId: 'deepseek/deepseek-r1',
    promptTokens: 2100,
    completionTokens: 1250,
    costToman: 294,
    latencyMs: 690,
    status: 200,
  },
  {
    id: 'log-4',
    timestamp: '۰۶:۳۱:۱۸',
    timestampEn: '06:31:18',
    modelApiId: 'meta/llama-3.3-70b-instruct',
    promptTokens: 540,
    completionTokens: 320,
    costToman: 29,
    latencyMs: 195,
    status: 200,
  },
];

export const STARTER_PROMPTS_FA = [
  'یک نمونه کد Python با OpenAI SDK برای اتصال به این API بنویس',
  'مقایسه هزینه و سرعت Claude 3.7 Sonnet و DeepSeek R1',
  'چطور با یک API Key بین مدل‌های مختلف سوییچ کنیم؟',
  'یک پرامپت سیستم حرفه‌ای برای پشتیبانی فروشگاه آنلاین بنویس',
];

export const STARTER_PROMPTS_EN = [
  'Write a Python OpenAI SDK snippet to call this unified API',
  'Compare latency and cost between Claude 3.7 Sonnet and DeepSeek R1',
  'How do I switch models using a single API key?',
  'Draft a system prompt for an e-commerce support assistant',
];

export const MOCK_API_CONTRIBUTIONS: {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}[] = Array.from({ length: 182 }, (_, idx) => {
  const d = new Date(2026, 0, 1 + idx);
  const hash = (idx * 37 + 13) % 11;
  const level = (hash === 0 ? 0 : hash < 4 ? 1 : hash < 7 ? 2 : hash < 9 ? 3 : 4) as
    | 0
    | 1
    | 2
    | 3
    | 4;
  return {
    date: d.toISOString().slice(0, 10),
    count: level * 42 + (idx % 17),
    level,
  };
});

export function generateMockAssistantReply(prompt: string, model: AiModel, isFa: boolean): string {
  const lower = prompt.toLowerCase();
  if (lower.includes('python') || lower.includes('sdk') || lower.includes('کد') || lower.includes('api')) {
    return isFa
      ? `برای اتصال به **${model.name}** از طریق گیت‌وی یکپارچه، فقط کافی است \`base_url\` را در SDK استاندارد OpenAI تغییر دهید:\n\n\`\`\`python\nfrom openai import OpenAI\n\nclient = OpenAI(\n    base_url="https://api.artemify.cloud/v1",\n    api_key="sk-art-live-9f2a..."\n)\n\nresponse = client.chat.completions.create(\n    model="${model.apiId}",\n    messages=[\n        {"role": "user", "content": "سلام! وضعیت سرویس چطوره؟"}\n    ],\n    stream=True\n)\n\nfor chunk in response:\n    print(chunk.choices[0].delta.content or "", end="")\n\`\`\`\n\nاین درخواست به صورت خودکار توکن‌ها را می‌شمارد و هزینه را از کیف پول تومانی شما کسر می‌کند.`
      : `To call **${model.name}** via the unified gateway, simply point the standard OpenAI SDK to our \`base_url\`:\n\n\`\`\`python\nfrom openai import OpenAI\n\nclient = OpenAI(\n    base_url="https://api.artemify.cloud/v1",\n    api_key="sk-art-live-9f2a..."\n)\n\nresponse = client.chat.completions.create(\n    model="${model.apiId}",\n    messages=[{"role": "user", "content": "Hello!"}],\n    stream=True\n)\n\`\`\`\n\nToken usage is metered per-stream and deducted directly from your wallet balance.`;
  }

  if (lower.includes('مقایسه') || lower.includes('compare') || lower.includes('هزینه') || lower.includes('cost')) {
    return isFa
      ? `بر اساس بنچمارک‌های لحظه‌ای روی گیت‌وی **Artemify AI**:\n\n- **${model.name}** (\`${model.apiId}\`): تاخیر میانگین **${model.latencyMs}ms** و سرعت **${model.tokensPerSec} توکن/ثانیه**\n- هزینه ورودی: **${model.inputPriceToman.toLocaleString('fa-IR')} تومان** به ازای هر ۱ میلیون توکن\n- هزینه خروجی: **${model.outputPriceToman.toLocaleString('fa-IR')} تومان** به ازای هر ۱ میلیون توکن\n\nاگر به دنبال بالاترین کیفیت استدلال و کدنویسی هستید **Claude 3.7 Sonnet** بهترین گزینه است، و برای کاهش هزینه تا ۸۰٪ می‌توانید روی **DeepSeek R1** یا **Llama 3.3 70B** سوییچ کنید.`
      : `Live gateway telemetry for **${model.name}** (\`${model.apiId}\`):\n\n- Average TTFT: **${model.latencyMs}ms** (${model.tokensPerSec} tok/s)\n- Context window: **${model.contextWindow}**\n- Supports: ${model.capabilities.join(', ')}\n\nYou can hot-swap models anytime without changing your integration code.`;
  }

  return isFa
    ? `این پاسخ شبیه‌سازی‌شده از مدل **${model.name}** (\`${model.apiId}\`) در محیط موکاپ است.\n\nدر نسخه نهایی متصل به گیت‌وی، تمام پیام‌ها از طریق **SSE Streaming** روی زیرساخت NGINX/Redis با شمارش دقیق توکن و کسر از کیف پول تومانی اجرا می‌شوند.\n\nمی‌توانید همین حالا:\n1. از نوار بالا مدل را عوض کنید و پاسخ را مقایسه کنید.\n2. در بخش **کلیدهای API** کلید تست بسازید و کد cURL/Python را کپی کنید.`
    : `This is a simulated streaming response from **${model.name}** (\`${model.apiId}\`) in mockup mode.\n\nIn production, requests stream over **SSE** with Redis rate limiting and atomic wallet token metering.\n\nTry switching models above or visiting **API Keys & Docs** to copy ready-to-run snippets.`;
}
