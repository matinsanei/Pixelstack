// src/app/(dashboard)/ideas/new/_components/Step2_Details.tsx
'use client';

import { Paperclip, X } from 'lucide-react';
import { TagInput } from './TagInput'; // فرض می‌کنیم این کامپوننت وجود دارد

export interface DetailsFormData {
  description: string;
  tags: string[];
  attachments: File[];
}

interface Props {
  data: DetailsFormData;
  onChange: (d: DetailsFormData) => void;
  errors: Partial<Record<keyof DetailsFormData, string>>;
}

export function Step2_Details({ data, onChange, errors }: Props) {
  const set = (patch: Partial<DetailsFormData>) => onChange({ ...data, ...patch });

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    // محدودیت ۵ فایل
    set({ attachments: [...data.attachments, ...files].slice(0, 5) }); 
  };

  const removeFile = (idx: number) => {
    set({ attachments: data.attachments.filter((_, i) => i !== idx) });
  };

  return (
    // فضای عمودی کلی با تم تیره
    <div className="space-y-6 bg-[#0c0c0e] text-gray-300 font-sans"> 
      <div>
        <h2 className="text-lg font-semibold text-white mb-1">Detailed Description</h2>
        {/* توضیح راهنما با رنگ خاکستری روشن */}
        <p className="text-sm text-gray-400">The more detail you provide, the better the community can evaluate your idea.</p>
      </div>

      {/* Description Section */}
      <div className="space-y-1.5">
        <label className="text-sm font-medium text-gray-300">
          Full Description <span className="text-red-400">*</span>
        </label>
        <textarea
          value={data.description}
          onChange={e => set({ description: e.target.value })}
          placeholder={`Describe your idea in detail. Consider including:\n• What problem does it solve?\n• Who would benefit from it?\n• How should it work?\n• Any technical considerations?`}
          rows={10}
          // استایل textarea با پس‌زمینه تیره، حاشیه خاکستری، فوکوس نارنجی/کهربایی و متن سفید
          className={`w-full bg-[#141419] border rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none transition-colors text-sm resize-none leading-relaxed font-mono ${
            errors.description ? 'border-red-500/50' : 'border-gray-800 focus:border-amber-500/30' 
          }`}
        />
        {errors.description && (
          // پیام خطا با رنگ قرمز
          <span className="text-xs text-red-400">{errors.description}</span>
        )}
        {/* شمارنده و متن راهنما با رنگ خاکستری تیره */}
        <div className="flex justify-between text-xs text-gray-600">
          <span>Supports Markdown formatting</span>
          <span>{data.description.length} chars</span>
        </div>
      </div>

      {/* Tags Section */}
      <div className="space-y-1.5">
        <label className="text-sm font-medium text-gray-300">Tags</label>
        {/* کامپوننت TagInput، فرض بر این است که خودش استایل‌های لازم را دارد یا نیاز به استایل‌دهی دارد */}
        <TagInput
          value={data.tags}
          onChange={tags => set({ tags })}
          placeholder="Add tags (press Enter)"
          max={5}
        />
        {/* راهنمای تگ‌ها با رنگ خاکستری تیره */}
        <p className="text-xs text-gray-600">Help others discover your idea</p>
      </div>

      {/* Attachments Section */}
      <div className="space-y-2">
        {/* لیبل پیوست‌ها با رنگ خاکستری */}
        <label className="text-sm font-medium text-gray-300">Attachments <span className="text-gray-600">(optional)</span></label>

        {/* نمایش فایل‌های پیوست شده */}
        {data.attachments.length > 0 && (
          <div className="space-y-2 mb-2">
            {data.attachments.map((file, idx) => (
              <div key={idx} className="flex items-center gap-3 p-3 bg-[#141419] border border-gray-800 rounded-lg">
                {/* آیکون گیره کاغذ با رنگ خاکستری */}
                <Paperclip size={15} className="text-gray-500 flex-shrink-0" />
                {/* نام فایل با رنگ خاکستری روشن */}
                <span className="text-sm text-gray-300 flex-1 truncate">{file.name}</span>
                {/* حجم فایل با رنگ خاکستری تیره */}
                <span className="text-xs text-gray-600">{(file.size / 1024).toFixed(0)} KB</span>
                {/* دکمه حذف با رنگ خاکستری که هنگام هاور قرمز می‌شود */}
                <button onClick={() => removeFile(idx)} className="text-gray-600 hover:text-red-400 transition-colors">
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* بخش اضافه کردن فایل جدید، اگر کمتر از ۵ فایل باشد */}
        {data.attachments.length < 5 && (
          // لیبل دکمه افزودن فایل با ظاهر داشبورد: حاشیه دوتایی، پس‌زمینه تیره، هاور با رنگ کهربایی/نارنجی
          <label className="flex items-center gap-3 p-4 border-2 border-dashed border-gray-800 rounded-xl cursor-pointer hover:border-amber-500/30 transition-colors group">
            {/* آیکون گیره کاغذ با رنگ خاکستری و هاور کهربایی */}
            <Paperclip size={18} className="text-gray-600 group-hover:text-amber-500/50 transition-colors" />
            <div>
              {/* متن راهنما برای ضاف کردن فایل */}
              <p className="text-sm text-gray-400">Click to attach files</p>
              <p className="text-xs text-gray-600">PNG, JPG, PDF, DOCX up to 10MB each ({data.attachments.length}/5)</p>
            </div>
            {/* فیلد ورودی فایل مخفی شده */}
            <input type="file" multiple accept=".png,.jpg,.jpeg,.pdf,.docx" onChange={handleFile} className="sr-only" />
          </label>
        )}
      </div>
    </div>
  );
}
