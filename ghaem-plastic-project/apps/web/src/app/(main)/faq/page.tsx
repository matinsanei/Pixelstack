"use client";

import React, { useState, useEffect, useMemo, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import debounce from 'lodash/debounce';

// Define the type for a single FAQ item
interface Faq {
  question: string;
  answer: string;
  category: string;
}

const faqs: Faq[] = [
  { question: 'چگونه می‌توانم سفارش خود را ثبت کنم؟', answer: 'برای ثبت سفارش، محصول مورد نظر را به سبد خرید اضافه کرده و مراحل پرداخت را دنبال کنید.', category: 'سفارش' },
  { question: 'آیا نیاز به حساب کاربری برای سفارش دارم؟', answer: 'خیر، می‌توانید به‌عنوان مهمان خرید کنید، اما حساب کاربری امکانات بیشتری مثل پیگیری سفارش ارائه می‌دهد.', category: 'سفارش' },
  { question: 'چگونه کد تخفیف اعمال کنم؟', answer: 'در مرحله پرداخت، کد تخفیف را در فیلد مربوطه وارد کنید و دکمه اعمال را بزنید.', category: 'سفارش' },
  { question: 'آیا می‌توانم سفارش را لغو کنم؟', answer: 'بله، تا قبل از ارسال می‌توانید از طریق پنل کاربری یا تماس با پشتیبانی سفارش را لغو کنید.', category: 'سفارش' },
  { question: 'چگونه فاکتور سفارش را دریافت کنم؟', answer: 'فاکتور پس از ثبت سفارش به ایمیل شما ارسال می‌شود یا از پنل کاربری قابل دانلود است.', category: 'سفارش' },
  { question: 'زمان ارسال سفارش‌ها چقدر است؟', answer: 'سفارش‌ها بین ۳ تا ۵ روز کاری به آدرس شما ارسال می‌شوند.', category: 'ارسال' },
  { question: 'هزینه ارسال چقدر است؟', answer: 'هزینه ارسال بسته به وزن و مقصد متغیر است و در مرحله پرداخت نمایش داده می‌شود.', category: 'ارسال' },
  { question: 'آیا ارسال رایگان دارید؟', answer: 'برای سفارش‌های بالای ۵۰۰ هزار تومان، ارسال رایگان ارائه می‌شود.', category: 'ارسال' },
  { question: 'چگونه سفارش خود را پیگیری کنم؟', answer: 'با کد رهگیری که پس از ارسال دریافت می‌کنید، می‌توانید وضعیت سفارش را از سایت پست پیگیری کنید.', category: 'ارسال' },
  { question: 'آیا امکان تحویل در همان روز وجود دارد؟', answer: 'برای برخی شهرها و سفارش‌های خاص، تحویل همان روز با هماهنگی امکان‌پذیر است.', category: 'ارسال' },
  { question: 'آیا امکان بازگشت کالا وجود دارد؟', answer: 'بله، تا ۷ روز پس از دریافت کالا می‌توانید آن را طبق شرایط سایت بازگردانید.', category: 'بازگشت' },
  { question: 'هزینه بازگشت کالا بر عهده کیست؟', answer: 'اگر کالا معیوب باشد، هزینه بازگشت با ماست؛ در غیر این صورت بر عهده مشتری است.', category: 'بازگشت' },
  { question: 'چگونه درخواست بازگشت ثبت کنم؟', answer: 'از طریق پنل کاربری یا تماس با پشتیبانی، فرم بازگشت را تکمیل کنید.', category: 'بازگشت' },
  { question: 'چه کالاهایی قابل بازگشت نیستند؟', answer: 'کالاهای بهداشتی و شخصی به دلایل بهداشتی قابل بازگشت نیستند.', category: 'بازگشت' },
  { question: 'زمان پردازش درخواست بازگشت چقدر است؟', answer: 'درخواست بازگشت ظرف ۴۸ ساعت بررسی و نتیجه به شما اطلاع داده می‌شود.', category: 'بازگشت' },
  { question: 'چگونه با پشتیبانی تماس بگیرم؟', answer: 'از طریق صفحه تماس با ما یا ایمیل support@example.com با ما در ارتباط باشید.', category: 'پشتیبانی' },
  { question: 'ساعات کاری پشتیبانی چگونه است؟', answer: 'پشتیبانی از ساعت ۹ صبح تا ۹ شب، همه‌روزه در دسترس است.', category: 'پشتیبانی' },
  { question: 'آیا چت آنلاین دارید؟', answer: 'بله، چت آنلاین در سایت از ساعت ۱۰ صبح تا ۸ شب فعال است.', category: 'پشتیبانی' },
  { question: 'چگونه شکایت خود را ثبت کنم؟', answer: 'از طریق فرم شکایات در صفحه تماس با ما یا تماس تلفنی می‌توانید شکایت خود را ثبت کنید.', category: 'پشتیبانی' },
  { question: 'آیا پشتیبانی تلفنی دارید؟', answer: 'بله، شماره پشتیبانی در صفحه تماس با ما درج شده است.', category: 'پشتیبانی' },
];

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const FaqItem: React.FC<{ faq: Faq; index: number }> = ({ faq, index }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <motion.div
      className="group relative bg-gray-50 dark:bg-gray-800 rounded-2xl shadow-xl p-6 mb-6 overflow-hidden transition-all duration-300 hover:shadow-2xl border border-gray-100 dark:border-gray-700 backdrop-blur-md"
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.1, ease: 'easeOut' }}
      whileHover={{ scale: 1.03, transition: { duration: 0.2 } }}
      layout
    >
      <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <button
        className="relative z-10 w-full text-right flex justify-between items-center focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 rounded-md"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-controls={`faq-answer-${index}`}
      >
        <h3 className="text-lg font-bold text-gray-950 dark:text-gray-100 group-hover:text-indigo-400 transition-colors duration-300">{faq.question}</h3>
        <motion.span
          className="text-2xl text-indigo-600 dark:text-indigo-400 flex items-center justify-center"
          animate={{ rotate: isOpen ? 45 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
          </svg>
        </motion.span>
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={`faq-answer-${index}`}
            className="relative z-10 mt-4 text-base text-gray-700 dark:text-gray-300 border-t border-gray-200 dark:border-gray-700 pt-4"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
          >
            <p>{faq.answer}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const FaqPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('همه');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState<string>('');
  const [isPending, startTransition] = useTransition();
  const [shuffledFaqs, setShuffledFaqs] = useState<Faq[]>(faqs);

  const debouncedSetSearch = debounce((value: string) => {
    startTransition(() => {
      setDebouncedSearchTerm(value);
    });
  }, 300);

  useEffect(() => {
    if (selectedCategory === 'همه' && debouncedSearchTerm === '') {
      setShuffledFaqs(shuffleArray(faqs).slice(0, 10)); // Limit for performance
    } else {
      setShuffledFaqs(faqs);
    }
  }, [selectedCategory, debouncedSearchTerm]);

  const categories = ['همه', 'سفارش', 'ارسال', 'بازگشت', 'پشتیبانی'];

  const filteredFaqs = useMemo(
    () =>
      shuffledFaqs.filter(
        (faq) =>
          (selectedCategory === 'همه' || faq.category === selectedCategory) &&
          (debouncedSearchTerm === '' ||
            faq.question.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
            faq.answer.toLowerCase().includes(debouncedSearchTerm.toLowerCase()))
      ),
    [shuffledFaqs, selectedCategory, debouncedSearchTerm]
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 font-vazir transition-colors duration-300" dir="rtl">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        >
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-gray-900 dark:text-white bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
            سوالات متداول
          </h1>
          <p className="mt-4 text-xl text-gray-600 dark:text-gray-400">
            پاسخ به پرتکرارترین سوالات شما را در اینجا گردآوری کرده‌ایم. برای جستجوی سریع، از فیلد زیر استفاده کنید.
          </p>
        </motion.div>

        <motion.div
          className="mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-center gap-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <div className="relative mb-4 sm:mb-0 w-full sm:w-auto">
            <MagnifyingGlassIcon className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 dark:text-gray-300" />
            <input
              type="text"
              placeholder="جستجوی سوال..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                debouncedSetSearch(e.target.value);
              }}
              className="w-full px-4 py-3 pr-10 rounded-full border border-gray-300 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all duration-200 bg-white dark:bg-gray-800 shadow-sm dark:shadow-md placeholder-gray-500 dark:placeholder-gray-400 text-gray-900 dark:text-gray-100"
            />
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {categories.map((category) => (
              <motion.button
                key={category}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-all duration-300 shadow-md
                  ${selectedCategory === category
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                onClick={() => setSelectedCategory(category)}
                whileHover={{ scale: 1.1, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                whileTap={{ scale: 0.95 }}
              >
                {category}
              </motion.button>
            ))}
          </div>
        </motion.div>

        <motion.div
          className="mt-12 space-y-6 relative"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
        >
          {isPending && (
            <motion.div
              className="absolute inset-0 bg-gray-50 dark:bg-gray-900 bg-opacity-50 flex items-center justify-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <motion.div
                className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"
              />
            </motion.div>
          )}
          <AnimatePresence mode="wait">
            {filteredFaqs.length > 0 ? (
              <motion.div
                key={selectedCategory + debouncedSearchTerm}
                className="space-y-6"
                initial="hidden"
                animate="visible"
                exit="hidden"
                variants={{
                  visible: { transition: { staggerChildren: 0.1 } },
                }}
              >
                {filteredFaqs.map((faq, index) => (
                  <FaqItem key={index} faq={faq} index={index} />
                ))}
              </motion.div>
            ) : (
              <motion.p
                key="no-faqs"
                className="text-center text-gray-600 dark:text-gray-400 mt-10 text-lg"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                هیچ سوالی در این دسته‌بندی یا با این جستجو یافت نشد. لطفاً عبارت دیگری امتحان کنید!
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};

export default FaqPage;