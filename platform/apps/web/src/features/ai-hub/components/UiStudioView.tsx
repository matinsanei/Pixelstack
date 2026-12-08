'use client';

import React, { useState, useRef } from 'react';
import AiStatus from '@/components/ui/ai-status';
import { AnimatedCounter } from '@/components/ui/animated-counter';
import { BounceSidebar } from '@/components/ui/bounce-sidebar';
import { CodeBlock } from '@/components/ui/code-block';
import { DeleteButton } from '@/components/ui/delete-button';
import DurationPicker from '@/components/ui/duration-picker';
import { EmojiReaction } from '@/components/ui/emoji-reaction';
import FamilyDrawer from '@/components/ui/family-drawer';
import { Faq } from '@/components/ui/faq';
import FluidOrb from '@/components/ui/fluid-orb';
import FolderComponent from '@/components/ui/folder-component';
import GitHubActivity from '@/components/ui/github-activity';
import { GooeyNav } from '@/components/ui/gooey-nav';
import GravityLetters from '@/components/ui/gravity-letters';
import { GridReveal } from '@/components/ui/grid-reveal';
import { HookSidebar } from '@/components/ui/hook-sidebar';
import MatrixOrb from '@/components/ui/matrix-orb';
import ModelPicker from '@/components/ui/model-picker';
import { NotificationBell } from '@/components/ui/notification-bell';
import { OtpInput } from '@/components/ui/otp-input';
import { PasswordInput } from '@/components/ui/password-input';
import PromptBox from '@/components/ui/prompt-box';
import ProximitySidebar from '@/components/ui/proximity-sidebar';
import RailToc from '@/components/ui/rail-toc';
import ScrollProgress from '@/components/ui/scroll-progress';
import StepPlayer from '@/components/ui/step-player';
import StreamingResponse from '@/components/ui/streaming-response';
import { TaskList, TaskItem } from '@/components/ui/task-list';
import { ThemeSelector } from '@/components/ui/theme-selector';
import { toast as rareToast } from '@/components/ui/toast';
import VoiceNote from '@/components/ui/voice-note';
import WebSearch from '@/components/ui/web-search';
import { MOCK_API_CONTRIBUTIONS } from '../data/models';

interface UiStudioViewProps {
  isFa: boolean;
}

export default function UiStudioView({ isFa }: UiStudioViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [counterVal, setCounterVal] = useState(125400);
  const [modelId, setModelId] = useState('openai/gpt-4o');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [navIdx, setNavIdx] = useState(0);
  const [bounceIdx, setBounceIdx] = useState(0);
  const [hookIdx, setHookIdx] = useState(0);
  const [revealProgress, setRevealProgress] = useState(100);
  const [bellCount, setBellCount] = useState(3);

  const tocItems = [
    { id: 'rare-ai-kit', label: 'AI Kit (8)' },
    { id: 'rare-navigation', label: 'Navigation (6)' },
    { id: 'rare-inputs', label: 'Inputs (6)' },
    { id: 'rare-display', label: 'Display (8)' },
    { id: 'rare-feedback', label: 'Feedback (4)' },
  ];

  const sampleCode = `import { OpenAI } from "openai";

const client = new OpenAI({
  baseURL: "https://api.artemify.cloud/v1",
  apiKey: "sk-art-live-9f2a...",
});`;

  return (
    <div ref={scrollRef} className="flex-1 px-4 sm:px-8 py-6 relative">
      {/* 1. ScrollProgress */}
      <ScrollProgress
        sections={tocItems.map((t) => ({ id: t.id, label: t.label }))}
      />

      <div className="max-w-6xl mx-auto flex gap-8">
        <div className="flex-1 min-w-0 space-y-10 pb-16">
          {/* Header */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
                  {isFa
                    ? 'استودیو کامپوننت‌های Artemify (۳۲/۳۲)'
                    : 'Artemify UI Component Studio (32/32)'}
                </h1>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {isFa
                    ? 'تمام ۳۲ کامپوننت تعاملی طراحی‌شده برای پنل Artemify AI به‌صورت زنده در این صفحه قابل تست هستند.'
                    : 'All 32 interactive UI components built for Artemify AI rendered live.'}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-500 text-xs font-semibold">
                32 / 32 Active
              </span>
            </div>
          </div>

          {/* SECTION 1: AI KIT */}
          <section id="rare-ai-kit" className="space-y-4">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              1. AI Kit (FluidOrb, MatrixOrb, AiStatus, ModelPicker, PromptBox, StreamingResponse, WebSearch, GridReveal)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 flex items-center justify-around gap-4">
                <div className="text-center space-y-2">
                  <FluidOrb size={96} color="#6366F1" />
                  <div className="text-xs text-zinc-500">FluidOrb</div>
                </div>
                <div className="text-center space-y-2">
                  <MatrixOrb state="thinking" size={96} color="#10B981" />
                  <div className="text-xs text-zinc-500">MatrixOrb</div>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4">
                <AiStatus state="thinking" />
                <ModelPicker
                  value={modelId}
                  onChange={setModelId}
                  models={[
                    { id: 'openai/gpt-4o', name: 'GPT-4o', provider: 'OpenAI', description: 'Flagship multimodal' },
                    { id: 'anthropic/claude-3.7-sonnet', name: 'Claude 3.7 Sonnet', provider: 'Anthropic', description: 'Best for code' },
                    { id: 'deepseek/deepseek-r1', name: 'DeepSeek R1', provider: 'DeepSeek', description: 'Low-cost reasoning' },
                  ]}
                />
                <WebSearch
                  status="done"
                  query="Artemify AI Gateway benchmarks"
                  sources={[
                    { id: 'ws-1', title: 'OpenAI Compatible API', url: 'https://artemify.cloud/docs' },
                    { id: 'ws-2', title: 'Artemify Gateway Status', url: 'https://artemify.cloud/status' },
                  ]}
                />
              </div>

              <div className="md:col-span-2 p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4">
                <PromptBox
                  placeholder={['Ask anything...', 'Generate API code...']}
                  onSubmit={(prompt) => rareToast.success(`Prompt submitted: ${prompt}`)}
                />
                <StreamingResponse
                  text="All 32 Artemify UI components are integrated into the AI API Gateway with real-time streaming and token metering."
                  status="done"
                  actions
                />
              </div>

              <div className="md:col-span-2 p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">GridReveal (Image Generation Preview)</span>
                  <button
                    type="button"
                    onClick={() => setRevealProgress((p) => (p === 100 ? 35 : 100))}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs"
                  >
                    Toggle Reveal
                  </button>
                </div>
                <div className="max-w-sm">
                  <GridReveal
                    src="/images/ai-showcase/flux-art.jpg"
                    alt="AI Generated Preview"
                    progress={revealProgress}
                    aspect={16 / 9}
                    caption="FLUX 1.1 Pro Output"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 2: NAVIGATION */}
          <section id="rare-navigation" className="space-y-4">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              2. Navigation (GooeyNav, BounceSidebar, HookSidebar, ProximitySidebar, ScrollProgress, RailToc)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4">
                <div className="text-xs font-semibold text-zinc-500">GooeyNav</div>
                <GooeyNav
                  items={['Playground', 'Models', 'API Keys', 'Billing']}
                  value={navIdx}
                  onChange={setNavIdx}
                />
                <div className="text-xs font-semibold text-zinc-500 pt-2">BounceSidebar</div>
                <BounceSidebar
                  items={[
                    { label: 'Overview' },
                    { label: 'Streaming SSE' },
                    { label: 'Rate Limits' },
                  ]}
                  value={bounceIdx}
                  onChange={setBounceIdx}
                />
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4">
                <div className="text-xs font-semibold text-zinc-500">HookSidebar</div>
                <HookSidebar
                  label="API Reference"
                  items={['Authentication', 'Chat Completions', 'Embeddings']}
                  value={hookIdx}
                  onChange={setHookIdx}
                />
                <div className="text-xs font-semibold text-zinc-500 pt-2">ProximitySidebar</div>
                <div className="relative h-36 border border-black/10 dark:border-white/10 rounded-xl p-3 overflow-hidden">
                  <ProximitySidebar
                    sections={[
                      { id: 'rare-ai-kit', label: 'AI Kit' },
                      { id: 'rare-navigation', label: 'Navigation' },
                      { id: 'rare-inputs', label: 'Inputs' },
                    ]}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 3: INPUTS */}
          <section id="rare-inputs" className="space-y-4">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              3. Inputs (PasswordInput, OtpInput, DurationPicker, ThemeSelector, DeleteButton, TaskList)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4">
                <PasswordInput
                  value={password}
                  onChange={setPassword}
                  placeholder="Webhook secret..."
                  strength
                />
                <div className="space-y-1.5">
                  <div className="text-xs text-zinc-500">OtpInput (2FA Key Reveal)</div>
                  <OtpInput length={4} value={otp} onChange={setOtp} />
                </div>
                <div className="flex items-center justify-between pt-2">
                  <DurationPicker />
                  <DeleteButton onConfirm={() => rareToast.error('API Key Revoked')} />
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4">
                <ThemeSelector />
                <TaskList>
                  <TaskItem label="Generate API Key" defaultChecked />
                  <TaskItem label="Test SSE Streaming" defaultChecked />
                  <TaskItem label="Configure ZarinPal Top-up" />
                </TaskList>
              </div>
            </div>
          </section>

          {/* SECTION 4: DISPLAY */}
          <section id="rare-display" className="space-y-4">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              4. Display (FolderComponent, CodeBlock, GravityLetters, GitHubActivity, StepPlayer, AnimatedCounter, VoiceNote, Faq)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-5">
                <div className="flex items-center justify-between">
                  <span dir="ltr" className="inline-block">
                    <AnimatedCounter value={counterVal} className="text-2xl font-bold" />
                  </span>
                  <button
                    type="button"
                    onClick={() => setCounterVal((v) => v + 15000)}
                    className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs"
                  >
                    +15,000
                  </button>
                </div>
                <div
                  dir="ltr"
                  className="h-60 py-6 rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/5 dark:border-white/5 flex items-center justify-center overflow-hidden"
                >
                  <FolderComponent color="blue" size="sm" />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <StepPlayer steps={3} loop />
                </div>
                <VoiceNote duration={18} />
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4 flex flex-col justify-between">
                <div dir="ltr">
                  <CodeBlock code={sampleCode} language="typescript" filename="client.ts" />
                </div>
                <div className="h-44 w-full overflow-hidden rounded-xl bg-zinc-50 dark:bg-[#0B0B0E] border border-black/5 dark:border-white/5 relative">
                  <GravityLetters type="letters" maxGlyphs={14} className="w-full h-full" />
                </div>
              </div>

              <div className="md:col-span-2 p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4 overflow-x-auto" dir="ltr">
                <GitHubActivity contributions={MOCK_API_CONTRIBUTIONS} accent="#6366F1" />
                <Faq
                  items={[
                    { id: 'f1', question: 'Is the API OpenAI-compatible?', answer: 'Yes! Drop in base_url=https://api.artemify.cloud/v1.' },
                    { id: 'f2', question: 'How are tokens billed?', answer: 'Atomically deducted from your Toman wallet per stream.' },
                  ]}
                />
              </div>
            </div>
          </section>

          {/* SECTION 5: FEEDBACK & DRAWER */}
          <section id="rare-feedback" className="space-y-4">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              5. Feedback & Drawers (Toast, EmojiReaction, NotificationBell, FamilyDrawer)
            </h2>
            <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <NotificationBell
                  count={bellCount}
                  onClick={() => setBellCount((c) => (c > 0 ? 0 : 3))}
                />
                <EmojiReaction onReact={(name) => rareToast.info(`Reacted: ${name}`)} />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => rareToast.success('Artemify Squircle Toast!')}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  Trigger Toast
                </button>
                <FamilyDrawer />
              </div>
            </div>
          </section>
        </div>

        {/* Desktop RailToc */}
        <div className="hidden xl:block w-52 shrink-0">
          <div className="sticky top-20">
            <RailToc items={tocItems} offset={80} title="UI Kit (32)" />
          </div>
        </div>
      </div>
    </div>
  );
}
