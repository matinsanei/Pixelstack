import React, { useState } from 'react';

const faqs = [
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

const FaqItem = ({ faq }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-4 transition-all duration-300 hover:shadow-lg">
      <button
        className="w-full text-right flex justify-between items-center focus:outline-none"
        onClick={() => setIsOpen(!isOpen)}
      >
        <h3 className="text-lg font-bold text-gray-900">{faq.question}</h3>
        <span className="text-2xl text-gray-500">{isOpen ? '−' : '+'}</span>
      </button>
      <div
        className={`mt-2 text-base text-gray-600 overflow-hidden transition-all duration-300 ${
          isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <p>{faq.answer}</p>
      </div>
    </div>
  );
};

const FaqPage = () => {
  const [selectedCategory, setSelectedCategory] = useState('همه');

  const categories = ['همه', 'سفارش', 'ارسال', 'بازگشت', 'پشتیبانی'];
  const filteredFaqs = selectedCategory === 'همه' ? faqs : faqs.filter(faq => faq.category === selectedCategory);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 font-vazir" dir="rtl">
      <div className="text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-gray-900">
          سوالات متداول
        </h1>
        <p className="mt-4 text-xl text-gray-600">
          پاسخ به پرتکرارترین سوالات شما را در اینجا گردآوری کرده‌ایم.
        </p>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {categories.map(category => (
          <button
            key={category}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 ${
              selectedCategory === category
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
            onClick={() => setSelectedCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>
      <div className="mt-10 space-y-4">
        {filteredFaqs.length > 0 ? (
          filteredFaqs.map((faq, index) => <FaqItem key={index} faq={faq} />)
        ) : (
          <p className="text-center text-gray-600">هیچ سوالی در این دسته‌بندی یافت نشد.</p>
        )}
      </div>
    </div>
  );
};

export default FaqPage;