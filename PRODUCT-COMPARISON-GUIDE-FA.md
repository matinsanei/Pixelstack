# 🔄 سیستم مقایسه محصولات - Enterprise Grade

## 🎯 ویژگی‌ها:

### ✅ Dynamic & Flexible
- مقایسه هر نوع محصولی (الکترونیک، پوشاک، کتاب، و...)
- استخراج خودکار attributes از محصولات
- گروه‌بندی خودکار بر اساس دسته‌بندی
- پشتیبانی از انواع داده (text, number, boolean, price, rating, list)

### ✅ Responsive Design
- Desktop: جدول کامل با sticky header
- Mobile: کارت‌های جداگانه برای هر محصول
- Tablet: بهینه‌سازی شده برای صفحه‌نمایش متوسط

### ✅ Performance Optimized
- Server-side rendering
- Parallel API calls
- Cache با revalidate
- Lazy loading images
- بدون کتابخانه سنگین

---

## 📁 ساختار فایل‌ها:

```
platform/apps/web/src/
├── app/
│   ├── (main)/
│   │   └── compare/
│   │       ├── page.tsx              # صفحه اصلی
│   │       └── CompareClient.tsx     # کامپوننت کلاینت
│   └── api/
│       └── products/
│           └── compare/
│               └── route.ts          # API endpoint
```

---

## 🚀 استفاده:

### 1. لینک به صفحه مقایسه:
```typescript
// از صفحه محصولات
<Link href={`/compare?products=${product1.id},${product2.id}`}>
  مقایسه محصولات
</Link>

// با JavaScript
router.push(`/compare?products=${ids.join(',')}`);
```

### 2. افزودن محصول به مقایسه:
```typescript
const [compareList, setCompareList] = useState<string[]>([]);

const addToCompare = (productId: string) => {
  if (compareList.length >= 4) {
    toast.error('حداکثر 4 محصول قابل مقایسه است');
    return;
  }
  
  setCompareList([...compareList, productId]);
};

// نمایش دکمه مقایسه
{compareList.length >= 2 && (
  <Link href={`/compare?products=${compareList.join(',')}`}>
    مقایسه {compareList.length} محصول
  </Link>
)}
```

---

## 🔧 API Endpoint:

### GET `/api/products/compare`

**Query Parameters:**
- `ids`: کاما-separated لیست ID محصولات (حداکثر 4)

**Example:**
```bash
GET /api/products/compare?ids=123,456,789
```

**Response:**
```json
{
  "products": [
    {
      "id": "123",
      "name": "محصول 1",
      "slug": "product-1",
      "image": "/images/product-1.jpg",
      "price": 1000000,
      "originalPrice": 1200000,
      "rating": 4.5,
      "attributes": [
        {
          "key": "price",
          "label": "قیمت",
          "value": 1000000,
          "type": "price",
          "category": "اطلاعات پایه"
        },
        {
          "key": "brand",
          "label": "برند",
          "value": "سامسونگ",
          "type": "text",
          "category": "اطلاعات پایه"
        },
        {
          "key": "screen_size",
          "label": "اندازه صفحه",
          "value": "6.5 اینچ",
          "type": "text",
          "category": "مشخصات فنی"
        }
      ]
    }
  ],
  "categories": ["اطلاعات پایه", "مشخصات فنی", "ویژگی‌ها"]
}
```

---

## 📊 ساختار Attribute:

```typescript
interface ProductAttribute {
  key: string;           // کلید یکتا
  label: string;         // برچسب نمایشی
  value: any;           // مقدار
  type: 'text' | 'number' | 'boolean' | 'price' | 'rating' | 'list';
  category?: string;    // دسته‌بندی (برای گروه‌بندی)
}
```

### انواع Type:

#### 1. text
```json
{
  "key": "brand",
  "label": "برند",
  "value": "سامسونگ",
  "type": "text"
}
```

#### 2. number
```json
{
  "key": "ram",
  "label": "رم",
  "value": 8,
  "type": "number"
}
```

#### 3. boolean
```json
{
  "key": "waterproof",
  "label": "ضد آب",
  "value": true,
  "type": "boolean"
}
```
نمایش: ✓ یا ✗

#### 4. price
```json
{
  "key": "price",
  "label": "قیمت",
  "value": 1000000,
  "type": "price"
}
```
نمایش: 1,000,000 تومان

#### 5. rating
```json
{
  "key": "rating",
  "label": "امتیاز",
  "value": 4.5,
  "type": "rating"
}
```
نمایش: ⭐ 4.5

#### 6. list
```json
{
  "key": "colors",
  "label": "رنگ‌ها",
  "value": ["مشکی", "سفید", "آبی"],
  "type": "list"
}
```
نمایش: مشکی، سفید، آبی

---

## 🎨 Features:

### 1. Category Filter
```typescript
// فیلتر بر اساس دسته‌بندی
<button onClick={() => setSelectedCategory('مشخصات فنی')}>
  مشخصات فنی
</button>
```

### 2. Show Differences Only
```typescript
// نمایش فقط تفاوت‌ها
<input
  type="checkbox"
  checked={showDifferencesOnly}
  onChange={(e) => setShowDifferencesOnly(e.target.checked)}
/>
```

### 3. Remove Product
```typescript
// حذف محصول از مقایسه
<button onClick={() => handleRemoveProduct(productId)}>
  <Icon name="X" />
</button>
```

### 4. Add Product
```typescript
// افزودن محصول جدید (حداکثر 4)
{products.length < 4 && (
  <button onClick={handleAddProduct}>
    افزودن محصول
  </button>
)}
```

---

## 🔄 Transform Product:

### ساختار محصول ورودی:
```json
{
  "id": "123",
  "name": "گوشی سامسونگ",
  "price": 1000000,
  "specifications": {
    "screen": {
      "label": "صفحه نمایش",
      "value": "6.5 اینچ",
      "category": "مشخصات فنی"
    },
    "ram": {
      "label": "رم",
      "value": 8,
      "category": "مشخصات فنی"
    }
  },
  "features": [
    "ضد آب",
    "شارژ سریع",
    {
      "key": "5g",
      "label": "پشتیبانی 5G",
      "value": true
    }
  ],
  "dimensions": {
    "width": 7.5,
    "height": 15.5,
    "depth": 0.8,
    "weight": 0.185
  }
}
```

### خروجی Transform:
```json
{
  "id": "123",
  "name": "گوشی سامسونگ",
  "attributes": [
    {
      "key": "price",
      "label": "قیمت",
      "value": 1000000,
      "type": "price",
      "category": "اطلاعات پایه"
    },
    {
      "key": "spec_screen",
      "label": "صفحه نمایش",
      "value": "6.5 اینچ",
      "type": "text",
      "category": "مشخصات فنی"
    },
    {
      "key": "feature_0",
      "label": "ضد آب",
      "value": true,
      "type": "boolean",
      "category": "ویژگی‌ها"
    }
  ]
}
```

---

## 📱 Responsive Breakpoints:

```css
/* Mobile: < 1024px */
.lg:hidden {
  /* نمایش کارت‌ها */
}

/* Desktop: >= 1024px */
.hidden.lg:block {
  /* نمایش جدول */
}
```

---

## 🎯 Use Cases:

### 1. الکترونیک
```json
{
  "categories": [
    "اطلاعات پایه",
    "مشخصات فنی",
    "صفحه نمایش",
    "دوربین",
    "باتری",
    "ویژگی‌ها"
  ]
}
```

### 2. پوشاک
```json
{
  "categories": [
    "اطلاعات پایه",
    "جنس",
    "سایز",
    "رنگ",
    "نگهداری"
  ]
}
```

### 3. کتاب
```json
{
  "categories": [
    "اطلاعات پایه",
    "نویسنده",
    "ناشر",
    "تعداد صفحات",
    "زبان"
  ]
}
```

---

## ✅ چک‌لیست:

- [x] Dynamic attribute extraction
- [x] Category grouping
- [x] Type detection
- [x] Responsive design
- [x] Desktop table view
- [x] Mobile card view
- [x] Filter by category
- [x] Show differences only
- [x] Remove product
- [x] Add product (up to 4)
- [x] API endpoint
- [x] Server-side rendering
- [x] Cache optimization
- [x] Error handling
- [x] Loading states
- [x] Accessibility
- [x] RTL support
- [x] Dark mode

---

## 🚀 مراحل بعدی:

### 1. Product Selector Modal
```typescript
// Modal برای انتخاب محصول جدید
<ProductSelectorModal
  onSelect={(product) => addToCompare(product.id)}
  excludeIds={products.map(p => p.id)}
/>
```

### 2. Share Comparison
```typescript
// اشتراک‌گذاری لینک مقایسه
const shareUrl = `${window.location.origin}/compare?products=${ids.join(',')}`;
navigator.share({ url: shareUrl });
```

### 3. Save Comparison
```typescript
// ذخیره مقایسه برای بعد
localStorage.setItem('savedComparison', JSON.stringify(ids));
```

### 4. Print Comparison
```typescript
// چاپ جدول مقایسه
window.print();
```

---

**تاریخ**: 25 فوریه 2026
**وضعیت**: ✅ آماده استفاده
**Flexibility**: ✅ هر نوع محصولی
**Performance**: ✅ بهینه شده
