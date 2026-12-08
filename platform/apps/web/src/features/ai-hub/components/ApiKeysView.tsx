'use client';

import React, { useState } from 'react';
import { FiKey, FiPlus, FiCopy, FiTerminal, FiCheck, FiPause, FiPlay, FiShield } from 'react-icons/fi';
import { toast } from 'sonner';
import { AI_MODELS, type AiModel, type ApiKeyItem } from '../data/models';
import { CodeBlock } from '@/components/ui/code-block';
import { DeleteButton } from '@/components/ui/delete-button';
import { OtpInput } from '@/components/ui/otp-input';
import { PasswordInput } from '@/components/ui/password-input';

interface ApiKeysViewProps {
  isFa: boolean;
  selectedModel: AiModel;
  apiKeys: ApiKeyItem[];
  onCreateKey: (opts: {
    name: string;
    limitToman: number;
    rpmLimit: number;
    expiresIn: string;
    allowedModels: string[];
    permissions: string[];
  }) => string;
  onToggleKeyStatus: (id: string) => void;
  onRevokeKey: (id: string) => void;
}

export default function ApiKeysView({
  isFa,
  selectedModel,
  apiKeys,
  onCreateKey,
  onToggleKeyStatus,
  onRevokeKey,
}: ApiKeysViewProps) {
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyLimit, setNewKeyLimit] = useState('500000');
  const [rpmLimit, setRpmLimit] = useState('120');
  const [expiresIn, setExpiresIn] = useState('90d');
  const [permissions, setPermissions] = useState<string[]>(['chat', 'embeddings']);
  const [allowedModels, setAllowedModels] = useState<string[]>(['all']);

  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [webhookSecret, setWebhookSecret] = useState('whsec_artemify_live_991a');

  const [snippetTab, setSnippetTab] = useState<'claude-code' | 'opencode' | 'python' | 'node' | 'curl'>('claude-code');
  const [copiedKey, setCopiedKey] = useState(false);

  const baseUrl = 'https://api.artemify.cloud/v1';

  const agentPrompt = isFa
    ? `این پروژه را به گیت‌وی Artemify AI متصل کن:\n- Base URL: ${baseUrl}\n- مدل پیش‌فرض: ${selectedModel.apiId}\n- متغیر محیطی: ARTEMIFY_API_KEY\nکد کلاینت OpenAI SDK را با پشتیبانی از Streaming (SSE) و مدیریت خطا اضافه کن.`
    : `Connect this project to the Artemify AI Gateway:\n- Base URL: ${baseUrl}\n- Default model: ${selectedModel.apiId}\n- Env var: ARTEMIFY_API_KEY\nConfigure an OpenAI-compatible client with SSE streaming and error handling.`;

  const togglePermission = (perm: string) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const toggleModel = (apiId: string) => {
    if (apiId === 'all') {
      setAllowedModels(['all']);
      return;
    }
    setAllowedModels((prev) => {
      const cleaned = prev.filter((m) => m !== 'all');
      if (cleaned.includes(apiId)) {
        const next = cleaned.filter((m) => m !== apiId);
        return next.length === 0 ? ['all'] : next;
      }
      return [...cleaned, apiId];
    });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const name =
      newKeyName.trim() ||
      (isFa ? `کلید API #${apiKeys.length + 1}` : `API Key #${apiKeys.length + 1}`);
    const secret = onCreateKey({
      name,
      limitToman: Number(newKeyLimit) || 500000,
      rpmLimit: Number(rpmLimit) || 120,
      expiresIn,
      allowedModels,
      permissions: permissions.length > 0 ? permissions : ['chat'],
    });
    setRevealedSecret(secret);
    setOtpVerified(false);
    setOtpCode('');
    setNewKeyName('');
    toast.success(isFa ? 'کلید API جدید با تنظیمات کامل ساخته شد' : 'New API key created');
  };

  const snippets: Record<'claude-code' | 'opencode' | 'curl' | 'python' | 'node', string> = {
    'claude-code': `# 1) Install Claude Code CLI
npm install -g @anthropic-ai/claude-code

# 2) Point Claude Code to Artemify AI Gateway
export ANTHROPIC_BASE_URL="https://api.artemify.cloud"
export ANTHROPIC_AUTH_TOKEN="sk-art-live-9f2a..."
export ANTHROPIC_MODEL="anthropic/claude-3.7-sonnet"

# 3) Launch inside your project
claude`,
    opencode: `// ~/.config/opencode/opencode.json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "artemify": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "Artemify AI Gateway",
      "options": {
        "baseURL": "${baseUrl}",
        "apiKey": "{env:ARTEMIFY_API_KEY}"
      },
      "models": {
        "${selectedModel.apiId}": { "name": "${selectedModel.name}" },
        "anthropic/claude-3.7-sonnet": { "name": "Claude 3.7 Sonnet" },
        "deepseek/deepseek-r1": { "name": "DeepSeek R1" }
      }
    }
  }
}`,
    curl: `curl ${baseUrl}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-art-live-9f2a..." \\
  -d '{
    "model": "${selectedModel.apiId}",
    "messages": [
      {"role": "user", "content": "Hello from Artemify AI Gateway!"}
    ],
    "stream": true
  }'`,
    python: `from openai import OpenAI

client = OpenAI(
    base_url="${baseUrl}",
    api_key="sk-art-live-9f2a..."
)

stream = client.chat.completions.create(
    model="${selectedModel.apiId}",
    messages=[{"role": "user", "content": "Hello!"}],
    stream=True,
)

for chunk in stream:
    print(chunk.choices[0].delta.content or "", end="")`,
    node: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${baseUrl}",
  apiKey: process.env.ARTEMIFY_API_KEY,
});

const completion = await client.chat.completions.create({
  model: "${selectedModel.apiId}",
  messages: [{ role: "user", content: "Explain microservices in 3 bullets" }],
});

console.log(completion.choices[0].message.content);`,
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(true);
    toast.success(isFa ? 'در کلیپ‌بورد کپی شد' : 'Copied to clipboard');
    setTimeout(() => setCopiedKey(false), 1500);
  };

  return (
    <div className="flex-1 px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header & Unified Base URL */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <FiKey className="w-5 h-5 text-indigo-500" />
              <span>{isFa ? 'مدیریت کلیدهای API و مستندات' : 'API Keys & Integration'}</span>
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {isFa
                ? 'کاملاً سازگار با SDK رسمی OpenAI — بدون نیاز به تغییر کد، فقط Base URL را جایگزین کنید.'
                : '100% OpenAI SDK compatible — drop-in replacement for any AI library.'}
            </p>
          </div>
          <div className="flex items-center gap-2 bg-zinc-100 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 rounded-xl px-3 py-2" dir="ltr">
            <code className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
              {baseUrl}
            </code>
            <button
              type="button"
              onClick={() => copyText(baseUrl)}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-zinc-500"
              aria-label="Copy Base URL"
            >
              <FiCopy className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Complete Create New Key Form */}
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4"
        >
          <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFa ? 'ساخت کلید API جدید (تنظیمات کامل)' : 'Create New API Key (Full Controls)'}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder={isFa ? 'نام کلید (مثلاً: اپ موبایل)' : 'Key name (e.g. Mobile App)'}
              className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            />
            <select
              value={newKeyLimit}
              onChange={(e) => setNewKeyLimit(e.target.value)}
              className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            >
              <option value="100000">{isFa ? 'سقف: ۱۰۰,۰۰۰ تومان' : 'Limit: 100K IRT'}</option>
              <option value="500000">{isFa ? 'سقف: ۵۰۰,۰۰۰ تومان' : 'Limit: 500K IRT'}</option>
              <option value="2000000">{isFa ? 'سقف: ۲,۰۰۰,۰۰۰ تومان' : 'Limit: 2M IRT'}</option>
            </select>
            <select
              value={rpmLimit}
              onChange={(e) => setRpmLimit(e.target.value)}
              className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            >
              <option value="30">{isFa ? 'ریت‌لیمیت: 30 RPM' : 'Rate: 30 RPM'}</option>
              <option value="120">{isFa ? 'ریت‌لیمیت: 120 RPM' : 'Rate: 120 RPM'}</option>
              <option value="600">{isFa ? 'ریت‌لیمیت: 600 RPM' : 'Rate: 600 RPM'}</option>
            </select>
            <select
              value={expiresIn}
              onChange={(e) => setExpiresIn(e.target.value)}
              className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            >
              <option value="30d">{isFa ? 'انقضا: ۳۰ روز' : 'Expires: 30 days'}</option>
              <option value="90d">{isFa ? 'انقضا: ۹۰ روز' : 'Expires: 90 days'}</option>
              <option value="1y">{isFa ? 'انقضا: ۱ سال' : 'Expires: 1 year'}</option>
              <option value="never">{isFa ? 'بدون انقضا' : 'Never expires'}</option>
            </select>
          </div>

          {/* Permissions & Allowed Models */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {isFa ? 'سطح دسترسی‌ها (Scopes)' : 'Permissions (Scopes)'}
              </div>
              <div className="flex flex-wrap gap-2">
                {(['chat', 'embeddings', 'images'] as const).map((perm) => {
                  const active = permissions.includes(perm);
                  return (
                    <button
                      key={perm}
                      type="button"
                      onClick={() => togglePermission(perm)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-zinc-50 dark:bg-[#0B0B0E] text-zinc-600 dark:text-zinc-300 border-black/10 dark:border-white/10'
                      }`}
                    >
                      {perm}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {isFa ? 'مدل‌های مجاز برای این کلید' : 'Allowed Models'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleModel('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                    allowedModels.includes('all')
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent'
                      : 'bg-zinc-50 dark:bg-[#0B0B0E] text-zinc-600 dark:text-zinc-400 border-black/10 dark:border-white/10'
                  }`}
                >
                  {isFa ? 'همه مدل‌ها' : 'All Models'}
                </button>
                {AI_MODELS.slice(0, 4).map((m) => {
                  const active = allowedModels.includes(m.apiId);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleModel(m.apiId)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-zinc-50 dark:bg-[#0B0B0E] text-zinc-600 dark:text-zinc-400 border-black/10 dark:border-white/10'
                      }`}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <FiPlus className="w-4 h-4" />
              <span>{isFa ? 'ایجاد کلید اختصاصی' : 'Generate Scoped Key'}</span>
            </button>
          </div>

          {/* 2FA OTP Reveal for Newly Created Secret */}
          {revealedSecret && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
              {!otpVerified ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                    <FiShield className="w-4 h-4 shrink-0" />
                    <span>
                      {isFa
                        ? 'برای نمایش کلید کامل، کد تایید ۴ رقمی (تست: هر ۴ رقم) را وارد کنید:'
                        : 'Enter 4-digit 2FA code (mock: any 4 digits) to reveal full secret:'}
                    </span>
                  </div>
                  <div dir="ltr">
                    <OtpInput
                      length={4}
                      value={otpCode}
                      onChange={setOtpCode}
                      onComplete={() => {
                        setOtpVerified(true);
                        toast.success(isFa ? 'هویت تایید شد' : '2FA verified');
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-emerald-700 dark:text-emerald-300">
                    <span className="font-semibold">
                      {isFa ? 'کلید جدید شما: ' : 'New secret key: '}
                    </span>
                    <code dir="ltr" className="font-mono font-bold select-all">
                      {revealedSecret}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(revealedSecret)}
                    className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-medium flex items-center gap-1"
                  >
                    {copiedKey ? <FiCheck className="w-3.5 h-3.5" /> : <FiCopy className="w-3.5 h-3.5" />}
                    <span>{isFa ? 'کپی' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Active Keys List */}
        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-black/5 dark:border-white/5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFa ? 'کلیدهای صادرشده' : 'Issued API Keys'}
          </div>
          <div className="divide-y divide-black/5 dark:divide-white/5">
            {apiKeys.map((k) => {
              const pct = Math.min(100, Math.round((k.usageToman / k.limitToman) * 100));
              return (
                <div
                  key={k.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {k.name}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          k.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : k.status === 'paused'
                              ? 'bg-amber-500/10 text-amber-500'
                              : 'bg-red-500/10 text-red-500'
                        }`}
                      >
                        {k.status === 'active'
                          ? isFa
                            ? 'فعال'
                            : 'Active'
                          : k.status === 'paused'
                            ? isFa
                              ? 'متوقف'
                              : 'Paused'
                            : isFa
                              ? 'لغو شده'
                              : 'Revoked'}
                      </span>
                      {k.rpmLimit && (
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/10 text-zinc-500 dark:text-zinc-300" dir="ltr">
                          {k.rpmLimit} RPM • {k.expiresIn || '90d'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                      <span dir="ltr" className="inline-block">{k.prefix}</span> •{' '}
                      {isFa
                        ? `آخرین استفاده: ${k.lastUsed}`
                        : `Last used: ${k.lastUsedEn || k.lastUsed}`}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-36">
                      <div className="flex justify-between text-[11px] text-zinc-500 mb-1">
                        <span dir="ltr">{k.usageToman.toLocaleString(isFa ? 'fa-IR' : 'en-US')}</span>
                        <span dir="ltr">{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    {k.status !== 'revoked' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleKeyStatus(k.id)}
                          className="p-2 rounded-lg bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-white/15 transition"
                          title={k.status === 'active' ? 'Pause key' : 'Resume key'}
                        >
                          {k.status === 'active' ? (
                            <FiPause className="w-3.5 h-3.5" />
                          ) : (
                            <FiPlay className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <DeleteButton onConfirm={() => onRevokeKey(k.id)} />
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Webhook Secret Card */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFa ? 'کلید امضای Webhook (مصرف و خطا)' : 'Webhook Signing Secret'}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {isFa
                ? 'برای دریافت رویدادهای اتمام شارژ و هشدار مصرف روی سرور خودتان.'
                : 'Used to verify usage alert and low-balance webhook payloads.'}
            </div>
          </div>
          <div className="w-full sm:w-72" dir="ltr">
            <PasswordInput
              value={webhookSecret}
              onChange={setWebhookSecret}
              strength
            />
          </div>
        </div>

        {/* Code Snippets */}
        <div className="rounded-2xl bg-[#0E0E12] border border-white/10 overflow-hidden text-zinc-100">
          <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <FiTerminal className="w-4 h-4 text-indigo-400" />
              <span>
                {isFa
                  ? `نمونه کد فراخوانی مدل ${selectedModel.name}`
                  : `Quickstart for ${selectedModel.name}`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1 bg-white/5 p-1 rounded-lg">
              {(['claude-code', 'opencode', 'python', 'node', 'curl'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSnippetTab(tab)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                    snippetTab === tab
                      ? 'bg-indigo-600 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab === 'claude-code'
                    ? 'Claude Code'
                    : tab === 'opencode'
                      ? 'OpenCode'
                      : tab === 'node'
                        ? 'Node.js'
                        : tab === 'python'
                          ? 'Python'
                          : 'cURL'}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4" dir="ltr">
            <CodeBlock
              code={snippets[snippetTab]}
              language={
                snippetTab === 'curl' || snippetTab === 'claude-code'
                  ? 'bash'
                  : snippetTab === 'opencode'
                    ? 'json'
                    : snippetTab === 'node'
                      ? 'typescript'
                      : 'python'
              }
              filename={
                snippetTab === 'claude-code'
                  ? 'claude-code.sh'
                  : snippetTab === 'opencode'
                    ? 'opencode.json'
                    : snippetTab === 'curl'
                      ? 'request.sh'
                      : snippetTab === 'node'
                        ? 'client.ts'
                        : 'client.py'
              }
            />
          </div>
        </div>

        {/* Ready-to-Use AI Agent Prompt */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {isFa
                  ? 'پرامپت آماده برای Claude Code / OpenCode'
                  : 'Ready-to-Use Prompt for Claude Code / OpenCode'}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {isFa
                  ? 'این پرامپت را مستقیم به دستیار کدنویسی خود بدهید تا پروژه را خودکار به API متصل کند.'
                  : 'Paste this prompt directly into your coding agent to wire up the API automatically.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText(agentPrompt)}
              className="px-3 h-8 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition flex items-center gap-1.5 shrink-0"
            >
              <FiCopy className="w-3.5 h-3.5" />
              <span>{isFa ? 'کپی پرامپت' : 'Copy Prompt'}</span>
            </button>
          </div>
          <pre className="p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/5 dark:border-white/10 text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed font-mono">
            {agentPrompt}
          </pre>
        </div>
      </div>
    </div>
  );
}
