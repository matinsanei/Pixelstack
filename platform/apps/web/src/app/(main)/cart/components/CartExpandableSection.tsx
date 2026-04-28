// src/app/(main)/cart/components/CartExpandableSection.tsx
"use client";

import React, { useState } from 'react';
import Icon from '@/shared/ui/AppIcon';

interface ExpandableItem {
  title: string;
  content: string | React.ReactNode;
}

const defaultItems: ExpandableItem[] = [
  {
    title: 'Shipping Information',
    content:
      'Orders are processed within 1–2 business days. Free standard shipping is available for orders above $50. Standard delivery takes 3–5 business days; expedited delivery takes 1–2 business days.',
  },
  {
    title: 'Return & Refund Policy',
    content:
      'Unused products in original packaging can be returned within 30 days of delivery for a full refund. To initiate a return, please contact our support team.',
  },
  {
    title: 'Payment Methods',
    content:
      'We accept Visa, MasterCard, American Express, PayPal, and Apple Pay. Every transaction is protected by 256‑bit SSL encryption.',
  },
  {
    title: 'Frequently Asked Questions',
    content: (
      <ul className="list-disc pl-4 space-y-1.5">
        <li><span className="font-medium">Order tracking:</span> You will receive a tracking link via email as soon as your order ships.</li>
        <li><span className="font-medium">International shipping:</span> Yes, we ship worldwide. Additional customs fees may apply and are the responsibility of the buyer.</li>
        <li><span className="font-medium">Order changes:</span> Contact our support team within one hour of purchase to modify your order.</li>
      </ul>
    ),
  },
  {
    title: 'Secure Shopping Guarantee',
    content:
      'Your payment information is processed securely. We never store credit card details on our servers. All transactions are encrypted and comply with PCI DSS standards.',
  },
];

interface CartExpandableSectionProps {
  items?: ExpandableItem[];
}

const CartExpandableSection: React.FC<CartExpandableSectionProps> = ({ items = defaultItems }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggle = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section className="py-12 md:py-16 bg-white dark:bg-[#0c0c0e]  transition-colors duration-300">
      <div className="container mx-auto px-4">
        {/* Section Header – Enterprise Style */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-purple-100 dark:bg-purple-500/10 mb-4">
            <Icon name="HelpCircleIcon" size={24} className="text-purple-600 dark:text-[#C084FC]" />
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-[#E6E6E6]">
            Support Center
          </h2>
          <p className="text-sm text-gray-500 dark:text-[#9CA3AF] mt-2 max-w-xl mx-auto">
            Find answers to the most common questions about shipping, returns, and secure payments.
          </p>
        </div>

        {/* Accordion – Clean & Professional */}
        <div className="max-w-3xl mx-auto space-y-3">
          {items.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className={`group rounded-2xl border transition-all duration-200 ${
                  isOpen
                    ? 'border-purple-200 dark:border-purple-500/40 shadow-md shadow-purple-500/5'
                    : 'border-gray-200 dark:border-white/10 hover:border-purple-200 dark:hover:border-purple-500/30'
                } bg-white dark:bg-[#141419] overflow-hidden`}
              >
                <button
                  onClick={() => toggle(idx)}
                  className="w-full flex items-center justify-between p-5 text-left transition-colors duration-200 hover:bg-gray-50 dark:hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  aria-expanded={isOpen}
                >
                  <span className="text-base md:text-lg font-semibold text-gray-800 dark:text-[#E6E6E6] group-hover:text-purple-600 dark:group-hover:text-[#C084FC]">
                    {item.title}
                  </span>
                  <Icon
                    name="ChevronDown"
                    size={20}
                    className={`text-gray-500 dark:text-[#9CA3AF] transition-transform duration-300 ease-out ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-300 ease-out ${
                    isOpen ? 'max-h-[600px] opacity-100' : 'max-h-0 opacity-0'
                  }`}
                >
                  <div className="p-5 text-gray-600 dark:text-[#BDBDBD] text-sm md:text-base leading-relaxed border-t border-gray-100 dark:border-white/10">
                    {item.content}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Contact Footer */}
        <div className="mt-10 text-center">
          <p className="text-sm text-gray-500 dark:text-[#9CA3AF]">
            Still need assistance?{' '}
            <a
              href="/contact"
              className="inline-flex items-center gap-1 text-purple-600 dark:text-[#C084FC] font-medium hover:underline transition-all"
            >
              Contact our support team
              <Icon name="ArrowRight" size={14} />
            </a>
          </p>
        </div>
      </div>
    </section>
  );
};

export default CartExpandableSection;