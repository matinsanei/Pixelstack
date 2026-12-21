export const MOCK_FAQ_EN = {
  categories: [
    { id: 'all', name: 'All Topics', icon: 'grid' },
    { id: 'orders', name: 'Orders', icon: 'shopping-cart' },
    { id: 'custom', name: 'Custom Pieces', icon: 'headset' },
    { id: 'shipping', name: 'Shipping & Gift Wrap', icon: 'truck' },
    { id: 'care', name: 'Care & Washing', icon: 'refresh' },
    { id: 'returns', name: 'Returns', icon: 'credit-card' },
  ],
  faqs: [
    {
      id: 'orders-1',
      category: 'orders',
      question: 'How long does it take to prepare an order?',
      answer:
        'Ready-to-ship pieces are packed and dispatched within 2 business days. Made-to-order and custom embroidered designs take 5 to 10 business days depending on stitch complexity.',
      tags: ['order', 'prepare', 'time'],
    },
    {
      id: 'custom-1',
      category: 'custom',
      question: 'Can I request a custom name, date, or color palette?',
      answer:
        'Yes. You can personalize hoops, initials, wedding dates, and thread colors. Share your idea through Support and we will confirm the layout before stitching.',
      tags: ['custom', 'personalized', 'colors'],
    },
    {
      id: 'shipping-1',
      category: 'shipping',
      question: 'How are pieces wrapped for gifting and shipping?',
      answer:
        'Every order ships in protective tissue paper, a gift box, and a handwritten care card cushioned inside a rigid outer mailer.',
      tags: ['gift', 'packaging', 'shipping'],
    },
    {
      id: 'care-1',
      category: 'care',
      question: 'How do I clean my embroidered piece?',
      answer:
        'Lightly dust wall hoops with a soft dry brush. Hand-wash fabric goods in cool water with mild soap, never wring, and dry flat away from direct sun.',
      tags: ['care', 'wash', 'clean'],
    },
    {
      id: 'returns-1',
      category: 'returns',
      question: 'What if an item arrives damaged?',
      answer:
        'Send a photo within 48 hours of delivery to Support and we will arrange a free replacement or repair.',
      tags: ['damage', 'return'],
    },
  ],
};

export const MOCK_FAQ_FA = {
  categories: [
    { id: 'all', name: 'همه موضوعات', icon: 'grid' },
    { id: 'orders', name: 'ثبت و آماده‌سازی', icon: 'shopping-cart' },
    { id: 'custom', name: 'سفارش اختصاصی', icon: 'headset' },
    { id: 'shipping', name: 'ارسال و بسته‌بندی', icon: 'truck' },
    { id: 'care', name: 'شست‌وشو و نگهداری', icon: 'refresh' },
    { id: 'returns', name: 'مرجوعی و پشتیبانی', icon: 'credit-card' },
  ],
  faqs: [
    {
      id: 'orders-1',
      category: 'orders',
      question: 'مدت زمان آماده‌سازی سفارش چقدر است؟',
      answer:
        'آثار آماده ارسال حداکثر طی ۲ روز کاری بسته‌بندی و ارسال می‌شوند. سفارش‌های اختصاصی و دوخت‌های سفارشی بسته به ظرافت طرح بین ۵ تا ۱۰ روز کاری زمان می‌برند.',
      tags: ['سفارش', 'آماده‌سازی', 'زمان'],
    },
    {
      id: 'orders-2',
      category: 'orders',
      question: 'چطور می‌توانم سفارشم را پیگیری کنم؟',
      answer:
        'پس از تحویل بسته به پست یا پیک، کد رهگیری در بخش سفارش‌های حساب کاربری ثبت می‌شود و از طریق پیامک نیز برایتان ارسال می‌گردد.',
      tags: ['پیگیری', 'کد رهگیری', 'داشبورد'],
    },
    {
      id: 'custom-1',
      category: 'custom',
      question: 'آیا سفارش با اسم، تاریخ یا ترکیب رنگ دلخواه می‌پذیرید؟',
      answer:
        'بله، امکان گلدوزی اسم، تاریخ‌های مهم، حروف اول نام و تغییر پالت رنگ نخ روی پارچه کتان وجود دارد. پیش از شروع دوخت، طرح نهایی با شما هماهنگ می‌شود.',
      tags: ['سفارشی', 'اسم', 'هدیه'],
    },
    {
      id: 'custom-2',
      category: 'custom',
      question: 'می‌توانم از روی عکس یا ایده شخصی سفارش بدهم؟',
      answer:
        'بله، تصویر یا توضیح کوتاهتان را از طریق پشتیبانی ارسال کنید تا پس از بررسی اجرا و برآورد زمان، ثبت سفارش انجام شود.',
      tags: ['ایده', 'طرح اختصاصی', 'پشتیبانی'],
    },
    {
      id: 'shipping-1',
      category: 'shipping',
      question: 'بسته‌بندی آثار برای هدیه و ارسال چطور است؟',
      answer:
        'هر اثر داخل کاغذ محافظ، جعبه هدیه اختصاصی، روبان و کارت نگهداری دست‌نویس قرار می‌گیرد و با ضربه‌گیر داخل کارتن مقاوم ارسال می‌شود.',
      tags: ['بسته‌بندی', 'هدیه', 'جعبه'],
    },
    {
      id: 'shipping-2',
      category: 'shipping',
      question: 'ارسال به چه شهرهایی انجام می‌شود؟',
      answer:
        'ارسال به سراسر ایران انجام می‌شود و معمولاً بین ۲ تا ۵ روز کاری پس از ارسال به دست شما می‌رسد.',
      tags: ['ارسال', 'پست', 'ایران'],
    },
    {
      id: 'care-1',
      category: 'care',
      question: 'روش تمیز کردن و نگهداری تابلو و اکسسوری گلدوزی چیست؟',
      answer:
        'تابلوها را با برس نرم خشک یا رول پرزگیر تمیز کنید. قطعات پارچه‌ای قابل شست‌وشو را فقط با آب خنک و شوینده ملایم به‌صورت دستی بشویید و دور از آفتاب مستقیم خشک کنید.',
      tags: ['نگهداری', 'شستشو', 'تمیز'],
    },
    {
      id: 'care-2',
      category: 'care',
      question: 'آیا رنگ نخ‌ها به مرور زمان تغییر می‌کند؟',
      answer:
        'از نخ‌های کتان مرسریزه و ابریشمی رنگ‌ثابت روی کتان طبیعی استفاده می‌کنیم. پرهیز از نور مستقیم و طولانی آفتاب ماندگاری رنگ را سال‌ها حفظ می‌کند.',
      tags: ['نخ', 'رنگ‌ثابت', 'دوام'],
    },
    {
      id: 'returns-1',
      category: 'returns',
      question: 'اگر بسته در حین ارسال آسیب ببیند چه می‌شود؟',
      answer:
        'لطفاً تا ۴۸ ساعت پس از تحویل، عکس بسته و اثر را برای پشتیبانی بفرستید تا بدون هیچ هزینه‌ای ترمیم یا جایگزین شود.',
      tags: ['آسیب', 'ضمانت', 'جایگزینی'],
    },
    {
      id: 'returns-2',
      category: 'returns',
      question: 'شرایط مرجوعی سفارش‌های آماده و اختصاصی چیست؟',
      answer:
        'آثار آماده ارسال تا ۷ روز در صورت استفاده‌نشدن و حفظ بسته‌بندی اصلی قابل مرجوعی هستند. سفارش‌های شخصی‌سازی‌شده تنها در صورت ایراد یا آسیب در حمل تعویض یا مرجوع می‌شوند.',
      tags: ['مرجوعی', 'تعویض', 'شرایط'],
    },
  ],
};
