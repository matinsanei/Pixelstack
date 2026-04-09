// src/app/(dashboard)/ideas/new/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Send, Loader2 } from 'lucide-react';
import { StepIndicator }      from '../_components/StepIndicator';
import { Step1_Basic, type BasicFormData }    from '../_components/Step1_Basic';
import { Step2_Details, type DetailsFormData} from '../_components/Step2_Details';
import { Step3_AI }           from '../_components/Step3_AI';
import { Step4_Preview }      from '../_components/Step4_Preview';
import type { IdeaCategory, IdeaPriority } from '../_components/types';

// ── Validation ────────────────────────────────────────────────
type StepErrors<T> = Partial<Record<keyof T, string>>;

function validateStep1(d: BasicFormData): StepErrors<BasicFormData> {
  const e: StepErrors<BasicFormData> = {};
  if (!d.title.trim())             e.title = 'Title is required';
  else if (d.title.length < 10)   e.title = 'Title must be at least 10 characters';
  if (!d.shortDescription.trim()) e.shortDescription = 'Summary is required';
  else if (d.shortDescription.length < 20) e.shortDescription = 'Summary must be at least 20 characters';
  return e;
}

function validateStep2(d: DetailsFormData): StepErrors<DetailsFormData> {
  const e: StepErrors<DetailsFormData> = {};
  if (!d.description.trim())          e.description = 'Description is required';
  else if (d.description.length < 80) e.description = 'Description must be at least 80 characters';
  return e;
}

// ── Page ──────────────────────────────────────────────────────
export default function NewIdeaPage() {
  const router = useRouter();

  const [step, setStep]           = useState(1);
  const [completed, setCompleted] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [aiApplied, setAiApplied] = useState(false);

  // Form state
  const [basic, setBasic]     = useState<BasicFormData>({
    title: '', shortDescription: '',
    category: 'feature', priority: 'medium',
  });
  const [details, setDetails] = useState<DetailsFormData>({
    description: '', tags: [], attachments: [],
  });

  const [step1Errors, setStep1Errors] = useState<StepErrors<BasicFormData>>({});
  const [step2Errors, setStep2Errors] = useState<StepErrors<DetailsFormData>>({});

  // Navigation
  const goNext = () => {
    if (step === 1) {
      const errs = validateStep1(basic);
      if (Object.keys(errs).length) { setStep1Errors(errs); return; }
      setStep1Errors({});
      setCompleted(prev => [...new Set([...prev, 1])]);
    }
    if (step === 2) {
      const errs = validateStep2(details);
      if (Object.keys(errs).length) { setStep2Errors(errs); return; }
      setStep2Errors({});
      setCompleted(prev => [...new Set([...prev, 2])]);
    }
    if (step === 3) setCompleted(prev => [...new Set([...prev, 3])]);
    setStep(s => Math.min(s + 1, 4));
  };

  const goBack = () => setStep(s => Math.max(s - 1, 1));

  const handleAIApply = (patch: { title?: string; description?: string; tags?: string[] }) => {
    if (patch.title)       setBasic(b => ({ ...b, title: patch.title! }));
    if (patch.description) setDetails(d => ({ ...d, description: patch.description! }));
    if (patch.tags)        setDetails(d => ({ ...d, tags: [...new Set([...d.tags, ...patch.tags!])].slice(0, 5) }));
    setAiApplied(true);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    await new Promise(r => setTimeout(r, 1800));
    // TODO: call API
    router.push('/ideas?submitted=true');
  };

  const canSubmit = basic.title.length >= 10
    && basic.shortDescription.length >= 20
    && details.description.length >= 80;

  return (
    <div className="max-w-3xl mx-auto space-y-8">

      {/* Back */}
      <Link
        href="/ideas"
        className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-purple-300 transition-colors"
      >
        <ArrowLeft size={16} /> Back to Ideas
      </Link>

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Submit a New Idea 💡</h1>
        <p className="text-gray-500 text-sm mt-1">Share your vision with the community in 4 easy steps.</p>
      </div>

      {/* Step Indicator */}
      <div className="flex justify-center">
        <StepIndicator current={step} completed={completed} />
      </div>

      {/* Step Content */}
      <div className="bg-[#141419]/50 border border-white/10 rounded-2xl p-6 min-h-[400px]">
        {step === 1 && (
          <Step1_Basic data={basic} onChange={setBasic} errors={step1Errors} />
        )}
        {step === 2 && (
          <Step2_Details data={details} onChange={setDetails} errors={step2Errors} />
        )}
        {step === 3 && (
          <Step3_AI
            title={basic.title}
            description={details.description}
            onApply={handleAIApply}
            applied={aiApplied}
          />
        )}
        {step === 4 && (
          <Step4_Preview
            title={basic.title}
            shortDescription={basic.shortDescription}
            description={details.description}
            category={basic.category}
            priority={basic.priority}
            tags={details.tags}
          />
        )}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={goBack}
          disabled={step === 1}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-purple-300 hover:border-purple-500/30 disabled:opacity-30 disabled:cursor-not-allowed transition-all text-sm"
        >
          <ArrowLeft size={16} /> Back
        </button>

        <span className="text-xs text-gray-600">Step {step} of 4</span>

        {step < 4 ? (
          <button
            onClick={goNext}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-sm font-medium transition-all"
          >
            {step === 3 ? 'Preview' : 'Continue'} <ArrowRight size={16} />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold transition-all shadow-lg shadow-purple-900/20"
          >
            {submitting ? (
              <><Loader2 size={16} className="animate-spin" /> Submitting...</>
            ) : (
              <><Send size={16} /> Submit Idea</>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
