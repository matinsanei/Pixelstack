# FAQ System Documentation

## Overview
Enterprise-level FAQ system with separated data layer, designed for easy backend integration.

## Architecture

### Data Layer
- **Location**: `src/data/faq.json`
- **Type Definitions**: `src/types/faq.ts`
- **Format**: JSON with categories and FAQ items

### Component Layer
- **Location**: `src/app/(main)/faq/page.tsx`
- **Type**: Client-side React component
- **Features**:
  - Real-time search
  - Category filtering
  - Accordion-style FAQ items
  - Responsive design
  - Dark mode support

## Data Structure

### Category Object
```typescript
{
  id: string;        // Unique identifier (e.g., "orders")
  name: string;      // Display name (e.g., "Orders")
  icon: string;      // Icon identifier (e.g., "shopping-cart")
}
```

### FAQ Object
```typescript
{
  id: string;        // Unique identifier (e.g., "order-1")
  question: string;  // The question text
  answer: string;    // The answer text
  category: string;  // Category ID (must match a category.id)
  tags: string[];    // Search tags for better discoverability
}
```

## Backend Integration

### Option 1: REST API
Replace the JSON import with an API call:

```typescript
// Before
import faqData from '@/data/faq.json';

// After
const [faqData, setFaqData] = useState<FAQData | null>(null);

useEffect(() => {
  fetch('/api/faq')
    .then(res => res.json())
    .then(data => setFaqData(data));
}, []);
```

### Option 2: Server Component (Next.js 13+)
Convert to a server component and fetch data server-side:

```typescript
// app/(main)/faq/page.tsx
import { getFaqData } from '@/lib/api/faq';

export default async function FaqPage() {
  const faqData = await getFaqData();
  // ... rest of component
}
```

### API Endpoints

#### GET /api/faq
Returns all FAQ data including categories and questions.

**Response:**
```json
{
  "categories": [...],
  "faqs": [...]
}
```

#### GET /api/faq/categories
Returns only categories.

**Response:**
```json
{
  "categories": [...]
}
```

#### GET /api/faq/search?q=shipping
Search FAQs by keyword.

**Response:**
```json
{
  "results": [...],
  "count": 5
}
```

## Features

### Search
- Real-time search across questions, answers, and tags
- Case-insensitive matching
- Highlights matching results

### Categories
- Dynamic category filtering
- Icon-based navigation
- "All" category shows grouped results

### Accordion
- Single FAQ open at a time
- Smooth animations
- Keyboard accessible

### Responsive Design
- Mobile-first approach
- Sticky category navigation
- Horizontal scroll for categories on mobile

### Dark Mode
- Full dark mode support
- Automatic theme detection
- Smooth transitions

## Customization

### Adding New Categories
1. Add to `faq.json`:
```json
{
  "id": "billing",
  "name": "Billing",
  "icon": "dollar-sign"
}
```

2. Add icon to `iconMap` in `page.tsx`:
```typescript
import { FiDollarSign } from 'react-icons/fi';

const iconMap = {
  // ...
  'dollar-sign': FiDollarSign,
};
```

### Adding New FAQs
Add to the `faqs` array in `faq.json`:
```json
{
  "id": "unique-id",
  "question": "Your question?",
  "answer": "Your answer.",
  "category": "category-id",
  "tags": ["tag1", "tag2"]
}
```

### Styling
The component uses Tailwind CSS. Modify classes in `page.tsx` to customize:
- Colors: Change `blue-600` to your brand color
- Spacing: Adjust `px-4`, `py-6`, etc.
- Borders: Modify `rounded-xl`, `border-gray-200`, etc.

## Performance

### Optimizations
- `useMemo` for filtered results
- Single open FAQ at a time (reduces DOM size)
- Lazy loading ready (add `loading="lazy"` to images)
- Minimal re-renders

### Recommendations
- For 100+ FAQs, implement pagination
- For real-time updates, use WebSocket or polling
- Cache API responses with SWR or React Query

## Accessibility

### Features
- Semantic HTML
- ARIA labels and roles
- Keyboard navigation
- Focus management
- Screen reader friendly

### Testing
- Test with keyboard only
- Test with screen reader (NVDA, JAWS, VoiceOver)
- Verify color contrast ratios

## SEO

### Recommendations
1. Add structured data (FAQ schema):
```typescript
const structuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": faqs.map(faq => ({
    "@type": "Question",
    "name": faq.question,
    "acceptedAnswer": {
      "@type": "Answer",
      "text": faq.answer
    }
  }))
};
```

2. Add meta tags:
```typescript
export const metadata = {
  title: "FAQ - PixelStack",
  description: "Find answers to frequently asked questions",
};
```

## Analytics

### Track User Behavior
Add analytics events:
```typescript
// Search
onSearch={(term) => {
  analytics.track('FAQ Search', { query: term });
}}

// FAQ Click
onClick={(faqId) => {
  analytics.track('FAQ Opened', { faqId });
}}

// Category Filter
onCategoryChange={(category) => {
  analytics.track('FAQ Category Changed', { category });
}}
```

## Maintenance

### Regular Updates
- Review search queries to identify missing FAQs
- Update answers based on product changes
- Archive outdated FAQs
- Monitor support tickets for new FAQ candidates

### Content Guidelines
- Keep answers concise (2-4 sentences)
- Use simple language
- Include links to relevant pages
- Update contact information regularly

## Future Enhancements

### Planned Features
- [ ] Multi-language support
- [ ] FAQ voting (helpful/not helpful)
- [ ] Related FAQs suggestions
- [ ] AI-powered search
- [ ] Video answers
- [ ] FAQ analytics dashboard
- [ ] Admin panel for content management

## Support

For questions or issues:
- Email: dev@pixelstack.cloud
- Docs: https://docs.pixelstack.cloud
- GitHub: https://github.com/pixelstack/faq
