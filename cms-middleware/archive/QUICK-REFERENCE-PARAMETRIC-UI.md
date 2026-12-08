# Parametric UI Orchestrator - Quick Reference Card

## 🚀 Quick Start (5 minutes)

### 1. Import Components

```typescript
import {
  PropInspector,
  PIXEL_BUTTON_SCHEMA,
  TailwindMapper,
  generatePropDrivenTSX,
} from 'artemis-core';
```

### 2. Use PropInspector

```jsx
<PropInspector
  schema={PIXEL_BUTTON_SCHEMA}
  values={currentValues}
  onChange={setValues}
  onSave={handleSave}
/>
```

### 3. Generate Code

```typescript
const tsx = generatePropDrivenTSX(element, 'PixelButton');
// → <PixelButton variant="primary" size="lg" {...data} />
```

---

## 📋 Available Components

| Component | Schema | Category | Fields |
|-----------|--------|----------|--------|
| PixelButton | `PIXEL_BUTTON_SCHEMA` | interactive | variant, size, label, rounding, icon |
| PixelCard | `PIXEL_CARD_SCHEMA` | content | variant, padding, rounding, shadow |
| PixelHero | `PIXEL_HERO_SCHEMA` | content | variant, heading, cta, padding, alignment |
| PixelInput | `PIXEL_INPUT_SCHEMA` | interactive | type, label, placeholder, size, rounding |

---

## 🎨 Tailwind Mapper Cheat Sheet

### Spacing
```typescript
TailwindMapper.toPadding(6)      // → "p-6"
TailwindMapper.toMargin(4, 'x')  // → "mx-4"
TailwindMapper.toGap(8)          // → "gap-8"
```

### Styling
```typescript
TailwindMapper.toRounding(3)     // → "rounded-lg"
TailwindMapper.toShadow(2)       // → "shadow"
TailwindMapper.toOpacity(50)     // → "opacity-50"
```

### Typography
```typescript
TailwindMapper.toFontSize(3)     // → "text-lg"
TailwindMapper.toFontWeight(700) // → "font-bold"
```

### Layout
```typescript
TailwindMapper.toWidth('full')   // → "w-full"
TailwindMapper.toHeight(64)      // → "h-64"
```

### Colors
```typescript
TailwindMapper.toColor('blue-500', 'bg')    // → "bg-blue-500"
TailwindMapper.toColor('red-600', 'text')   // → "text-red-600"
```

---

## 📝 PropField Types

| Type | UI Control | Example Value | Output |
|------|-----------|---------------|--------|
| `text` | Text input | `"Hello"` | `"Hello"` |
| `number` | Number input | `42` | `42` |
| `boolean` | Checkbox | `true` | `true` |
| `select` | Dropdown | `"primary"` | `"primary"` |
| `slider` | Range slider | `3` | `"rounded-lg"` (if mapped) |
| `toggle` | Switch | `true` | `true` |
| `color` | Color picker | `"#3b82f6"` | `"#3b82f6"` |
| `icon` | Icon picker | `"ShoppingCart"` | `"ShoppingCart"` |
| `image` | Image URL | `"/hero.jpg"` | `"/hero.jpg"` |

---

## 🎯 Common Patterns

### Create New Component Schema

```typescript
export const MY_COMPONENT_SCHEMA: PropSchema = {
  componentName: 'MyComponent',
  version: '1.0.0',
  category: 'interactive',
  fields: [
    {
      name: 'variant',
      label: 'Style',
      type: 'select',
      options: [
        { label: 'Primary', value: 'primary' },
        { label: 'Secondary', value: 'secondary' },
      ],
      defaultValue: 'primary',
    },
  ],
  presets: {
    default: { variant: 'primary' },
  },
};
```

### Use Presets

```typescript
import { getComponentPreset } from 'artemis-core';

const ctaPreset = getComponentPreset('PixelButton', 'cta');
setProps(ctaPreset);
```

### Map Props to Classes

```typescript
const classes = TailwindMapper.propsToClasses({
  padding: 6,
  rounding: 3,
  shadow: 2,
});
// → ["p-6", "rounded-lg", "shadow"]
```

### Combine Classes

```typescript
const combined = TailwindMapper.combineClasses(
  'bg-blue-500',
  'text-white',
  ...classes
);
// → "bg-blue-500 text-white p-6 rounded-lg shadow"
```

---

## ⚡ One-Liner Examples

```typescript
// Get schema
const schema = getComponentSchema('PixelButton');

// Get all components
const components = getAvailableComponents();
// → ['PixelButton', 'PixelCard', 'PixelHero', 'PixelInput']

// Quick TSX generation
generatePropDrivenTSX(element, 'PixelCard');

// Map single value
TailwindMapper.toRounding(5); // → "rounded-full"

// Map object to classes
mapPropsToTailwind({ padding: 8, rounding: 2 });
// → "p-8 rounded-md"
```

---

## 🎨 Tailwind Mapping Tables

### Rounding (0-5)
```
0 → rounded-none
1 → rounded-sm
2 → rounded-md
3 → rounded-lg
4 → rounded-xl
5 → rounded-full
```

### Shadow (0-6)
```
0 → shadow-none
1 → shadow-sm
2 → shadow
3 → shadow-md
4 → shadow-lg
5 → shadow-xl
6 → shadow-2xl
```

### Font Size (0-12)
```
0 → text-xs
1 → text-sm
2 → text-base
3 → text-lg
4 → text-xl
5 → text-2xl
...
12 → text-9xl
```

---

## 🛠️ Troubleshooting

### Type Error: Cannot find module 'artemis-core'
```typescript
// Use relative import
import { ... } from '../packages/artemis-core';
```

### Slider not showing Tailwind preview
```typescript
// Ensure tailwindMapping is defined
{
  name: 'rounding',
  type: 'slider',
  tailwindMapping: {
    category: 'rounding',
    valueToClass: { 0: 'rounded-none', 3: 'rounded-lg' }
  }
}
```

### Generated code missing variant
```typescript
// Set includeVariant: true
const generator = new PropDrivenGenerator({
  includeVariant: true
});
```

---

## 📞 Need Help?

- **Docs**: `/docs/PARAMETRIC_UI_ORCHESTRATOR.md`
- **Examples**: `/examples/parametric-ui-example.tsx`
- **Phase Doc**: `/PHASE-23-COMPLETE.md`

---

## 🏆 Best Practices

1. ✅ **Use presets** for common configurations
2. ✅ **Keep schemas versioned** (e.g., "1.0.0")
3. ✅ **Add descriptions** to fields for better UX
4. ✅ **Use Tailwind mappings** for sliders
5. ✅ **Test with PropInspector** before generating code
6. ✅ **Use TypeScript** for type safety

---

**Print this card or bookmark it for quick reference! 📋**
