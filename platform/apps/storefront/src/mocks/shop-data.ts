export interface Product {
  id: string;
  slug: string;
  title: string;
  categorySlug: string;
  categoryName: string;
  brand: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  rating: number;
  reviewsCount: number;
  image: string;
  gallery: string[];
  inStock: boolean;
  isHot?: boolean;
  isDailyDeal?: boolean;
  description: string;
  specs: Record<string, string>;
}

export interface Category {
  id: string;
  slug: string;
  title: string;
  itemCount: number;
  icon: string;
  image: string;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logo: string;
}

export const MOCK_BRANDS: Brand[] = [
  { id: 'b-1', name: 'Apple', slug: 'apple', logo: '🍎' },
  { id: 'b-2', name: 'Samsung', slug: 'samsung', logo: '📱' },
  { id: 'b-3', name: 'Sony', slug: 'sony', logo: '🎮' },
  { id: 'b-4', name: 'Asus', slug: 'asus', logo: '💻' },
  { id: 'b-5', name: 'Microsoft', slug: 'microsoft', logo: '🪟' },
];

export interface Order {
  id: string;
  orderNumber: string;
  date: string;
  status: 'delivered' | 'processing' | 'shipped' | 'cancelled';
  statusLabel: string;
  totalPrice: number;
  itemsCount: number;
  items: Array<{
    title: string;
    image: string;
    price: number;
    quantity: number;
  }>;
}

export interface Address {
  id: string;
  title: string;
  receiverName: string;
  phone: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  isDefault: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  walletBalance: number;
  clubPoints: number;
  role: string;
  avatar: string;
  membershipDate: string;
}

export const MOCK_CATEGORIES: Category[] = [
  {
    id: 'cat-1',
    slug: 'digital',
    title: 'کالای دیجیتال',
    itemCount: 1420,
    icon: 'Laptop',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80',
  },
  {
    id: 'cat-2',
    slug: 'mobile',
    title: 'موبایل و تبلت',
    itemCount: 850,
    icon: 'Smartphone',
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=500&q=80',
  },
  {
    id: 'cat-3',
    slug: 'laptops',
    title: 'لپ‌تاپ و اولترابوک',
    itemCount: 340,
    icon: 'Monitor',
    image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=500&q=80',
  },
  {
    id: 'cat-4',
    slug: 'wearables',
    title: 'ساعت و مچ‌بند هوشمند',
    itemCount: 220,
    icon: 'Watch',
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&q=80',
  },
  {
    id: 'cat-5',
    slug: 'audio',
    title: 'هدفون و تجهیزات صوتی',
    itemCount: 410,
    icon: 'Headphones',
    image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=500&q=80',
  },
  {
    id: 'cat-6',
    slug: 'gaming',
    title: 'کنسول و لوازم گیمینگ',
    itemCount: 190,
    icon: 'Gamepad2',
    image: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=500&q=80',
  },
];

export const MOCK_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    slug: 'macbook-pro-m3-max',
    title: 'لپ‌تاپ ۱۶ اینچی اپل مدل MacBook Pro M3 Max ظرفیت ۱ ترابایت',
    categorySlug: 'laptops',
    categoryName: 'لپ‌تاپ و اولترابوک',
    brand: 'Apple',
    price: 198500000,
    originalPrice: 215000000,
    discountPercent: 8,
    rating: 4.9,
    reviewsCount: 42,
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&q=85',
    gallery: [
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&q=85',
      'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?w=800&q=85',
    ],
    inStock: true,
    isHot: true,
    isDailyDeal: true,
    description: 'قوی‌ترین اولترابوک حرفه‌ای اپل مجهز به تراشه M3 Max با ۱۶ هسته CPU و ۴۰ هسته GPU، ایده‌آل برای برنامه‌نویسان، طراحان سه‌بعدی و مهندسان.',
    specs: {
      'پردازنده': 'Apple M3 Max 16-Core',
      'حافظه رم': '36GB Unified Memory',
      'حافظه ذخیره‌سازی': '1TB SSD NVMe',
      'صفحه نمایش': '16.2 inch Liquid Retina XDR 120Hz',
      'وزن': '2.14 کیلوگرم',
    },
  },
  {
    id: 'prod-2',
    slug: 'iphone-15-pro-max-256',
    title: 'گوشی موبایل اپل مدل iPhone 15 Pro Max ظرفیت ۲۵۶ گیگابایت',
    categorySlug: 'mobile',
    categoryName: 'موبایل و تبلت',
    brand: 'Apple',
    price: 89000000,
    originalPrice: 94500000,
    discountPercent: 6,
    rating: 4.8,
    reviewsCount: 128,
    image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=800&q=85',
    gallery: [
      'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=800&q=85',
    ],
    inStock: true,
    isHot: true,
    description: 'بدنه تیتانیومی سبک و مقاوم، چیپست فوق‌العاده A17 Pro، سیستم دوربین ۴۸ مگاپیکسلی با زوم ۵ برابری اپتیکال و پورت USB-C پرسرعت.',
    specs: {
      'تراشه': 'Apple A17 Pro (3 nm)',
      'حافظه داخلی': '256 گیگابایت',
      'رم': '8 گیگابایت',
      'دوربین اصلی': 'سه‌گانه ۴۸ + ۱۲ + ۱۲ مگاپیکسل',
      'باتری': '4441 میلی‌آمپر ساعت',
    },
  },
  {
    id: 'prod-3',
    slug: 'sony-wh-1000xm5',
    title: 'هدفون بی‌سیم سونی مدل WH-1000XM5 با قابلیت نویز کنسلینگ پیشرفته',
    categorySlug: 'audio',
    categoryName: 'هدفون و تجهیزات صوتی',
    brand: 'Sony',
    price: 18400000,
    originalPrice: 21000000,
    discountPercent: 12,
    rating: 4.7,
    reviewsCount: 89,
    image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=800&q=85',
    gallery: [
      'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=800&q=85',
    ],
    inStock: true,
    isDailyDeal: true,
    description: 'بهترین سیستم حذف نویز جهان با دو پردازنده و ۸ میکروفون اختصاصی، پشتیبانی از کدک صوتی Hi-Res LDAC و شارژدهی ۳۰ ساعته باتری.',
    specs: {
      'نوع اتصال': 'بی‌سیم بلوتوث 5.2 و باسیم جک 3.5mm',
      'میزان شارژدهی': 'تا 30 ساعت با ANC روشن',
      'قابلیت ویژه': 'Noise Cancelling اختصاصی Auto NC Optimizer',
      'وزن': '250 گرم',
    },
  },
  {
    id: 'prod-4',
    slug: 'samsung-galaxy-s24-ultra',
    title: 'گوشی موبایل سامسونگ مدل Galaxy S24 Ultra 5G ظرفیت ۵۱۲ گیگابایت',
    categorySlug: 'mobile',
    categoryName: 'موبایل و تبلت',
    brand: 'Samsung',
    price: 82500000,
    originalPrice: 87000000,
    discountPercent: 5,
    rating: 4.8,
    reviewsCount: 96,
    image: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=800&q=85',
    gallery: [
      'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=800&q=85',
    ],
    inStock: true,
    isHot: true,
    description: 'پرچمدار هوش مصنوعی سامسونگ با Galaxy AI، قلم S-Pen اختصاصی، صفحه نمایش تخت Dynamic AMOLED 2X و فریم مقاوم تیتانیومی.',
    specs: {
      'پردازنده': 'Snapdragon 8 Gen 3 for Galaxy',
      'حافظه رم': '12GB LPDDR5X',
      'دوربین': '200 مگاپیکسل واید + 50 مگاپیکسل تله پریسکوپ',
      'صفحه نمایش': '6.8 اینچ QHD+ با روشنایی 2600 نیت',
    },
  },
  {
    id: 'prod-5',
    slug: 'apple-watch-ultra-2',
    title: 'ساعت هوشمند اپل مدل Watch Ultra 2 بند تیتانیومی',
    categorySlug: 'wearables',
    categoryName: 'ساعت و مچ‌بند هوشمند',
    brand: 'Apple',
    price: 43200000,
    originalPrice: 47000000,
    discountPercent: 8,
    rating: 4.9,
    reviewsCount: 37,
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=85',
    gallery: [
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=85',
    ],
    inStock: true,
    isDailyDeal: true,
    description: 'مقاوم‌ترین ساعت ورزشی و ماجراجویی با روشنایی ۳۰۰۰ نیت، سنسورهای دقیق عمق‌سنجی غواصی و باتری تا ۷۲ ساعت در حالت ذخیره انرژی.',
    specs: {
      'اندازه قاب': '49 میلی‌متر تیتانیوم درجه هوافضا',
      'مقاومت در برابر آب': 'تا عمق 100 متر (WR100)',
      'سنسورها': 'اکسیژن خون، ECG، دمای آب و بدن، عمق‌سنج',
    },
  },
  {
    id: 'prod-6',
    slug: 'playstation-5-slim-digital',
    title: 'کنسول بازی سونی مدل PlayStation 5 Slim Digital Edition ظرفیت ۱ ترابایت',
    categorySlug: 'gaming',
    categoryName: 'کنسول و لوازم گیمینگ',
    brand: 'Sony',
    price: 34900000,
    originalPrice: 38000000,
    discountPercent: 8,
    rating: 4.9,
    reviewsCount: 164,
    image: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=800&q=85',
    gallery: [
      'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=800&q=85',
    ],
    inStock: true,
    isHot: true,
    description: 'طراحی جدید و باریک‌تر با ۳۰ درصد کاهش حجم، ۱ ترابایت حافظه فوق‌سریع SSD، دسته DualSense با بازخورد هپتیک انقلابی و گرافیک 4K 120Hz.',
    specs: {
      'پردازنده اصلی': 'AMD Zen 2 با 8 هسته فرکانس متغیر 3.5GHz',
      'پردازنده گرافیکی': 'AMD RDNA 2 با توان 10.3 ترافلاپس',
      'حافظه ذخیره‌سازی': '1TB Custom Ultra-High Speed SSD',
    },
  },
];

export const MOCK_USER: UserProfile = {
  id: 'usr-1001',
  name: 'متین صانعی',
  email: 'saneimatin33@gmail.com',
  phone: '09121234567',
  walletBalance: 2450000,
  clubPoints: 680,
  role: 'مشتری طلایی (VIP)',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80',
  membershipDate: 'اردیبهشت ۱۴۰۳',
};

export const MOCK_ORDERS: Order[] = [
  {
    id: 'ord-9821',
    orderNumber: 'PXL-98214',
    date: '۲۵ آبان ۱۴۰۳',
    status: 'delivered',
    statusLabel: 'تحویل داده شده',
    totalPrice: 18400000,
    itemsCount: 1,
    items: [
      {
        title: 'هدفون بی‌سیم سونی مدل WH-1000XM5',
        image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=400&q=80',
        price: 18400000,
        quantity: 1,
      },
    ],
  },
  {
    id: 'ord-9755',
    orderNumber: 'PXL-97552',
    date: '۱۸ آبان ۱۴۰۳',
    status: 'processing',
    statusLabel: 'در حال آماده‌سازی و ارسال',
    totalPrice: 43200000,
    itemsCount: 1,
    items: [
      {
        title: 'ساعت هوشمند اپل مدل Watch Ultra 2',
        image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80',
        price: 43200000,
        quantity: 1,
      },
    ],
  },
  {
    id: 'ord-9410',
    orderNumber: 'PXL-94108',
    date: '۰۲ مهر ۱۴۰۳',
    status: 'delivered',
    statusLabel: 'تحویل داده شده',
    totalPrice: 34900000,
    itemsCount: 1,
    items: [
      {
        title: 'کنسول بازی سونی مدل PlayStation 5 Slim Digital',
        image: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=400&q=80',
        price: 34900000,
        quantity: 1,
      },
    ],
  },
];

export const MOCK_ADDRESSES: Address[] = [
  {
    id: 'addr-1',
    title: 'منزل شخصی',
    receiverName: 'متین صانعی',
    phone: '09121234567',
    province: 'تهران',
    city: 'تهران',
    address: 'سعادت‌آباد، میدان کاج، خیابان سرو غربی، پلاک ۱۲، واحد ۴',
    postalCode: '1998765432',
    isDefault: true,
  },
  {
    id: 'addr-2',
    title: 'دفتر شرکت',
    receiverName: 'متین صانعی',
    phone: '02188776655',
    province: 'تهران',
    city: 'تهران',
    address: 'خیابان ولیعصر، بالاتر از پارک ساعی، برج سرو، طبقه ۸',
    postalCode: '1511234567',
    isDefault: false,
  },
];

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat('fa-IR').format(amount) + ' تومان';
}
