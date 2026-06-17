import faqData from '@/data/faq.json';
import FaqClient from './FaqClient';
import Link from 'next/link';
import { FiMessageCircle } from 'react-icons/fi';

export const metadata = {
  title: 'سوالات متداول | PixelStack',
  description: 'پاسخ به سوالات متداول درباره سفارش، ارسال، مرجوعی و پشتیبانی',
};

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-black" dir="ltr">

      {/* ── Hero — fully static SSR, LCP element lives here ── */}
      <div className="bg-gradient-to-br from-indigo-600 to-purple-600 dark:from-indigo-950 dark:via-neutral-950 dark:to-black text-white pt-24 lg:pt-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold mb-4 sm:mb-6">
              How can we help you?
            </h1>
            {/* This <p> was the LCP element — now in SSR HTML from byte 1 */}
            <p className="text-base sm:text-lg xl:text-xl text-indigo-100 dark:text-neutral-400 mb-6 sm:mb-8">
              Find answers to frequently asked questions about orders, shipping, returns, and more
            </p>
            {/* Search input needs interactivity → client island */}
            <FaqClient
              faqs={faqData.faqs}
              categories={faqData.categories}
              searchOnly
            />
          </div>
        </div>
      </div>

      {/* ── FAQ list + category tabs — client island ── */}
      <FaqClient
        faqs={faqData.faqs}
        categories={faqData.categories}
        listOnly
      />

      {/* ── Contact CTA — fully static SSR ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="mt-4 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-neutral-900 dark:to-neutral-900 rounded-2xl p-6 sm:p-8 border border-indigo-100 dark:border-neutral-800">
          <div className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 bg-indigo-600 rounded-full mb-4 shadow-lg shadow-indigo-500/20">
              <FiMessageCircle className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-3">
              Still have questions?
            </h2>
            <p className="text-sm sm:text-base text-gray-600 dark:text-neutral-300 mb-6">
              Our support team is available 24/7 to help you with any questions or concerns.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              <Link
                href="/contact"
                className="w-full sm:w-auto px-6 py-3 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors shadow-lg text-sm sm:text-base text-center"
              >
                Contact Support
              </Link>
              <a
                href="mailto:support@pixelstack.cloud"
                className="w-full sm:w-auto px-6 py-3 bg-white dark:bg-neutral-800 text-gray-900 dark:text-white rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors border border-gray-300 dark:border-neutral-700 text-sm sm:text-base text-center"
              >
                Email Us
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
