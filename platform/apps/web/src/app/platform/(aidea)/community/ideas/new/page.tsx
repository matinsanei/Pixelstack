// community/ideas/new/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Lightbulb, Tag, X, Send,
  AlertCircle, CheckCircle,
} from 'lucide-react';
import { MOCK_SPACES } from '../../_components/types';

// ─── Types ────────────────────────────────────────────────────
interface FormState {
  title:       string;
  description: string;
  category:    string;
  tags:        string[];
  spaceId:     string;
}

const CATEGORIES = [
  'Feature Request',
  'UI/UX Improvement',
  'Performance',
  'Developer Tools',
  'Documentation',
  'Integration',
  'Security',
  'Other',
];

// ─── Tag Input ────────────────────────────────────────────────
function TagInput({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [input, setInput] = useState('');

  const addTag = () => {
    const val = input.trim().toLowerCase().replace(/\s+/g, '-');
    if (val && !tags.includes(val) && tags.length < 5) {
      onChange([...tags, val]);
      setInput('');
    }
  };

  const removeTag = (tag: string) => onChange(tags.filter(t => t !== tag));

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap min-h-[42px] px-3 py-2 bg-gray-900 border border-gray-800 rounded-xl focus-within:border-violet-500 transition-colors">
        {tags.map(tag => (
          <span key={tag} className="flex items-center gap-1 bg-gray-800 text-gray-300 text-xs px-2 py-1 rounded-lg">
            #{tag}
            <button onClick={() => removeTag(tag)} className="text-gray-500 hover:text-red-400 transition-colors">
              <X size={11} />
            </button>
          </span>
        ))}
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }}
          placeholder={tags.length < 5 ? 'Add tag, press Enter...' : 'Max 5 tags'}
          disabled={tags.length >= 5}
          className="flex-1 min-w-[120px] bg-transparent text-sm text-white placeholder-gray-600 focus:outline-none disabled:cursor-not-allowed"
        />
      </div>
      <p className="text-xs text-gray-600">{tags.length}/5 tags · Press Enter or comma to add</p>
    </div>
  );
}

// ─── Character Counter ────────────────────────────────────────
function CharCounter({ value, max }: { value: string; max: number }) {
  const len   = value.length;
  const ratio = len / max;
  const color = ratio > 0.9 ? 'text-red-400' : ratio > 0.7 ? 'text-amber-400' : 'text-gray-600';
  return <span className={`text-xs ${color}`}>{len}/{max}</span>;
}

// ─── Page ─────────────────────────────────────────────────────
export default function NewIdeaPage() {
  const router = useRouter();

  const [form, setForm] = useState<FormState>({
    title:       '',
    description: '',
    category:    '',
    tags:        [],
    spaceId:     '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitted,  setSubmitted]  = useState(false);
  const [errors,     setErrors]     = useState<Partial<Record<keyof FormState, string>>>({});

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!form.title.trim() || form.title.length < 10)
      e.title = 'Title must be at least 10 characters';
    if (!form.description.trim() || form.description.length < 30)
      e.description = 'Description must be at least 30 characters';
    if (!form.category)
      e.category = 'Please select a category';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    // Simulate API call
    await new Promise(r => setTimeout(r, 1200));
    setSubmitting(false);
    setSubmitted(true);

    setTimeout(() => router.push('/community/ideas'), 2000);
  };

  // ── Success State ──────────────────────────────────────────
  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center">
        <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle size={32} className="text-emerald-400" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Idea Submitted!</h2>
        <p className="text-gray-400">Your idea is now under review. Redirecting you back...</p>
      </div>
    );
  }

  // ── Form ───────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto px-6 py-8 space-y-8">

      {/* Back */}
      <Link
        href="/community/ideas"
        className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
      >
        <ArrowLeft size={16} /> Back to Ideas
      </Link>

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-amber-500/10 rounded-xl">
          <Lightbulb size={22} className="text-amber-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Submit an Idea</h1>
          <p className="text-sm text-gray-400">Share your vision with the community</p>
        </div>
      </div>

      {/* Guidelines */}
      <div className="flex gap-3 p-4 bg-blue-500/5 border border-blue-500/20 rounded-xl">
        <AlertCircle size={18} className="text-blue-400 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-gray-400 space-y-1">
          <p className="text-blue-300 font-medium">Before you submit</p>
          <ul className="list-disc list-inside space-y-0.5 text-xs">
            <li>Search existing ideas to avoid duplicates</li>
            <li>Be specific — describe the problem and your proposed solution</li>
            <li>Ideas with more detail get reviewed faster</li>
          </ul>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Title */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-300">Title <span className="text-red-400">*</span></label>
            <CharCounter value={form.title} max={100} />
          </div>
          <input
            type="text"
            value={form.title}
            onChange={e => set('title', e.target.value)}
            maxLength={100}
            placeholder="A clear, concise title for your idea"
            className={`w-full px-4 py-3 bg-gray-900 border rounded-xl text-sm text-white placeholder-gray-600 focus:outline-none transition-colors ${
              errors.title ? 'border-red-500' : 'border-gray-800 focus:border-violet-500'
            }`}
          />
          {errors.title && (
            <p className="text-xs text-red-400 flex items-center gap-1">
              <AlertCircle size={12} /> {errors.title}
            </p>
          )}
        </div>

        {/* Description */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-300">Description <span className="text-red-400">*</span></label>
            <CharCounter value={form.description} max={2000} />
          </div>
          <textarea
            value={form.description}
            onChange={e => set('description', e.target.value)}
            maxLength={2000}
            rows={6}
            placeholder="Describe the problem you're solving and how your idea addresses it..."
            className={`w-full px-4 py-3 bg-gray-900 border rounded-xl text-sm text-white placeholder-gray-600 focus:outline-none transition-colors resize-none ${
              errors.description ? 'border-red-500' : 'border-gray-800 focus:border-violet-500'
            }`}
          />
          {errors.description && (
            <p className="text-xs text-red-400 flex items-center gap-1">
              <AlertCircle size={12} /> {errors.description}
            </p>
          )}
        </div>

        {/* Category */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Category <span className="text-red-400">*</span></label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => set('category', cat)}
                className={`py-2 px-3 rounded-lg text-xs font-medium text-center transition-colors ${
                  form.category === cat
                    ? 'bg-violet-600 text-white border border-violet-500'
                    : 'bg-gray-900 border border-gray-800 text-gray-400 hover:border-gray-600'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          {errors.category && (
            <p className="text-xs text-red-400 flex items-center gap-1">
              <AlertCircle size={12} /> {errors.category}
            </p>
          )}
        </div>

        {/* Space (optional) */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">
            Related Space <span className="text-gray-600 font-normal">(optional)</span>
          </label>
          <select
            value={form.spaceId}
            onChange={e => set('spaceId', e.target.value)}
            className="w-full px-4 py-3 bg-gray-900 border border-gray-800 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500 transition-colors appearance-none"
          >
            <option value="">No specific space</option>
            {MOCK_SPACES.map(s => (
              <option key={s.id} value={s.id}>{s.icon} {s.name}</option>
            ))}
          </select>
        </div>

        {/* Tags */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
            <Tag size={14} />
            Tags <span className="text-gray-600 font-normal">(optional)</span>
          </label>
          <TagInput tags={form.tags} onChange={tags => set('tags', tags)} />
        </div>

        {/* Submit */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-800">
          <Link
            href="/community/ideas"
            className="px-5 py-2.5 rounded-xl border border-gray-700 text-gray-400 hover:border-gray-500 text-sm transition-colors"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
          >
            {submitting ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Send size={15} /> Submit Idea
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
