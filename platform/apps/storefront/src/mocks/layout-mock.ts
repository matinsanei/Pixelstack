import { MOCK_CATEGORIES, MOCK_PRODUCTS } from './shop-data';

export interface CmsBlock {
  id: string;
  __component: string;
  [key: string]: any;
}

export const MOCK_HOME_LAYOUT: CmsBlock[] = [
  {
    id: 'block-hero-1',
    __component: 'blocks.hero-slider',
    slides: [
      {
        id: 1,
        title: 'نسل جدید مک‌بوک پرو M3 Max',
        subtitle: 'قدرت پردازش بی‌نهایت برای حرفه‌ای‌ترین‌ها — با گارانتی ۱۸ ماهه معتبر و ارسال فوری',
        image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=1600&q=85',
        badge: 'پرچمدار ۲۰۲۵',
        link: '/product/macbook-pro-m3-max',
        buttonText: 'مشاهده و خرید',
      },
      {
        id: 2,
        title: 'گوشی آیفون ۱۵ پرو مکس تیتانیومی',
        subtitle: 'سبک‌ترین و قوی‌ترین پرچمدار اپل با سیستم زوم ۵ برابری و چیپ A17 Pro',
        image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=1600&q=85',
        badge: 'فروش ویژه',
        link: '/product/iphone-15-pro-max-256',
        buttonText: 'خرید با تخفیف',
      },
    ],
  },
  {
    id: 'block-cats-1',
    __component: 'blocks.categories-grid',
    title: 'دسته‌بندی‌های محبوب',
    subtitle: 'انتخاب سریع از میان جدیدترین محصولات دسته‌بندی‌های برتر',
    categories: MOCK_CATEGORIES,
  },
  {
    id: 'block-daily-1',
    __component: 'blocks.daily-deals',
    title: 'پیشنهادهای شگفت‌انگیز روز',
    subtitle: 'فرصت محدود — تا پایان تخفیف‌های ویژه فقط چند ساعت باقی مانده است!',
    deals: MOCK_PRODUCTS.filter((p) => p.isDailyDeal),
  },
  {
    id: 'block-promo-1',
    __component: 'blocks.promo-banner',
    title: 'کنسول پلی‌استیشن ۵ اسلیم نسخه دیجیتال',
    description: 'تجربه بازی‌های نسل نهم با گرافیک خیره‌کننده 4K و دسته دوئل‌سنس با بازخورد هپتیک',
    badge: 'تخفیف ویژه کنسول‌ها',
    image: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=1200&q=85',
    link: '/product/playstation-5-slim-digital',
    buttonText: 'مشاهده پیشنهاد',
  },
  {
    id: 'block-featured-1',
    __component: 'blocks.featured-products',
    title: 'منتخب‌ترین کالاهای دیجیتال',
    subtitle: 'محصولات برگزیده با بیشترین رضایت خریداران و گارانتی اصالت کالا',
    products: MOCK_PRODUCTS,
  },
  {
    id: 'block-brands-1',
    __component: 'blocks.brands-slider',
    title: 'محبوب‌ترین برندهای بین‌المللی',
    brands: [
      { name: 'Apple', logo: 'https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg' },
      { name: 'Samsung', logo: 'https://upload.wikimedia.org/wikipedia/commons/2/24/Samsung_Logo.svg' },
      { name: 'Sony', logo: 'https://upload.wikimedia.org/wikipedia/commons/c/ca/Sony_logo.svg' },
      { name: 'Asus', logo: 'https://upload.wikimedia.org/wikipedia/commons/2/2e/ASUS_Logo.svg' },
      { name: 'Xiaomi', logo: 'https://upload.wikimedia.org/wikipedia/commons/a/ae/Xiaomi_logo_%282021-%29.svg' },
    ],
  },
];
