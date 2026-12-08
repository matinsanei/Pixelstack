# Parametric UI Orchestrator

**Strategic Pivot**: Shift from freeform drag & drop to prop-based configuration of pre-defined high-quality components.

## 🎯 Vision

> **"Configuration of Excellence rather than Creation from Scratch"**

Make Artemis the **fastest way to configure and deploy high-end e-commerce UIs** by focusing on parametric configuration of professionally designed components instead of pixel-perfect positioning.

---

## 🏗️ Architecture

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                  PARAMETRIC UI ORCHESTRATOR                 │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐ │
│  │ Prop Schema    │  │ Tailwind       │  │ Prop         │ │
│  │ Engine         │──│ Mapper         │──│ Inspector    │ │
│  │                │  │ Service        │  │ UI           │ │
│  └────────────────┘  └────────────────┘  └──────────────┘ │
│          │                   │                    │         │
│          │                   │                    │         │
│          └───────────────────┴────────────────────┘         │
│                             │                                │
│                             ▼                                │
│                  ┌────────────────────┐                     │
│                  │ Code Generator     │                     │
│                  │ (Prop-Driven TSX)  │                     │
│                  └────────────────────┘                     │
│                             │                                │
│                             ▼                                │
│                  ┌────────────────────┐                     │
│                  │ Component Registry │                     │
│                  │ (PixelButton, etc) │                     │
│                  └────────────────────┘                     │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## 📦 Core Types

### PropSchema

Defines the editable properties of a component:

```typescript
interface PropSchema {
  componentName: string;        // e.g., "PixelButton"
  version: string;              // Schema version
  category: 'layout' | 'content' | 'interactive' | 'commerce';
  fields: PropField[];          // Editable properties
  presets?: Record<string, Record<string, unknown>>; // Quick configs
}
```

### PropField

Individual editable property:

```typescript
interface PropField {
  name: string;                 // Prop name (e.g., "variant")
  label: string;                // UI label
  type: PropFieldType;          // Input control type
  description?: string;
  defaultValue?: unknown;
  required?: boolean;
  
  // For select fields
  options?: SelectOption[];
  
  // For slider fields
  sliderConfig?: SliderConfig;
  
  // For Tailwind mapping
  tailwindMapping?: TailwindMapping;
}
```

### PropFieldType

Available input control types:

```typescript
enum PropFieldType {
  TEXT = 'text',               // Text input
  NUMBER = 'number',           // Number input
  BOOLEAN = 'boolean',         // Checkbox
  SELECT = 'select',           // Dropdown
  COLOR = 'color',             // Color picker
  SLIDER = 'slider',           // Range slider → Tailwind class
  TOGGLE = 'toggle',           // On/off switch
  ICON = 'icon',               // Icon picker
  IMAGE = 'image',             // Image URL/upload
  TAILWIND_CLASS = 'tailwind_class', // Direct class input
}
```

---

## 🎨 Tailwind Mapper Service

Maps UI control values directly to Tailwind CSS classes:

### Example: Rounding Slider

```typescript
{
  name: 'rounding',
  type: 'slider',
  sliderConfig: { min: 0, max: 5, step: 1 },
  tailwindMapping: {
    category: 'rounding',
    valueToClass: {
      0: 'rounded-none',
      1: 'rounded-sm',
      2: 'rounded-md',
      3: 'rounded-lg',
      4: 'rounded-xl',
      5: 'rounded-full',
    }
  }
}
```

### Usage

```typescript
import { TailwindMapper } from 'artemis-core';

// Convert slider value to class
const className = TailwindMapper.toRounding(3);
// → "rounded-lg"

// Convert props to classes
const classes = TailwindMapper.propsToClasses({
  padding: 6,
  rounding: 3,
  shadow: 2,
});
// → ["p-6", "rounded-lg", "shadow"]
```

---

## 🛠️ Component Schemas

### Pre-defined Components

1. **PixelButton** - Interactive button with variants
2. **PixelCard** - Content card with shadow/rounding
3. **PixelHero** - Hero section with background
4. **PixelInput** - Form input field

### Example: PixelButton Schema

```typescript
export const PIXEL_BUTTON_SCHEMA: PropSchema = {
  componentName: 'PixelButton',
  version: '1.0.0',
  category: 'interactive',
  fields: [
    {
      name: 'variant',
      label: 'Button Style',
      type: 'select',
      options: [
        { label: 'Primary', value: 'primary' },
        { label: 'Secondary', value: 'secondary' },
        { label: 'Outline', value: 'outline' },
      ],
      defaultValue: 'primary',
    },
    {
      name: 'size',
      label: 'Size',
      type: 'select',
      options: [
        { label: 'Small', value: 'sm' },
        { label: 'Medium', value: 'md' },
        { label: 'Large', value: 'lg' },
      ],
      defaultValue: 'md',
    },
    {
      name: 'rounding',
      label: 'Corner Radius',
      type: 'slider',
      sliderConfig: { min: 0, max: 5, step: 1 },
      tailwindMapping: {
        category: 'rounding',
        valueToClass: {
          0: 'rounded-none',
          1: 'rounded-sm',
          2: 'rounded-md',
          3: 'rounded-lg',
          4: 'rounded-xl',
          5: 'rounded-full',
        },
      },
    },
  ],
  presets: {
    cta: {
      variant: 'primary',
      size: 'lg',
      label: 'Get Started',
    },
    subtle: {
      variant: 'ghost',
      size: 'sm',
    },
  },
};
```

---

## 🖥️ Prop Inspector UI

Dynamic form generator that reads component schema and renders appropriate inputs:

```jsx
import { PropInspector } from '@/components/PropInspector';
import { PIXEL_BUTTON_SCHEMA } from 'artemis-core';

function ComponentEditor() {
  const [values, setValues] = useState({});

  return (
    <PropInspector
      schema={PIXEL_BUTTON_SCHEMA}
      values={values}
      onChange={setValues}
      onSave={(finalValues) => {
        console.log('Save:', finalValues);
      }}
    />
  );
}
```

### Features

- ✅ Auto-generates inputs from schema
- ✅ Slider with Tailwind class preview
- ✅ Quick preset application
- ✅ Reset to defaults
- ✅ Live preview of changes
- ✅ Type-safe with TypeScript

---

## ⚡ Code Generator

Generates clean, prop-driven TSX code:

### Input (Element State)

```typescript
const element: BaseElement = {
  id: 'button-1',
  type: 'button',
  componentProps: {
    variant: 'primary',
    size: 'lg',
    label: 'Get Started',
    rounding: 3,
  },
  variant: 'primary',
};
```

### Output (Generated TSX)

```tsx
<PixelButton 
  variant="primary" 
  size="lg" 
  label="Get Started" 
  className="rounded-lg" 
  {...data} 
/>
```

### Usage

```typescript
import { PropDrivenGenerator } from 'artemis-core';

const generator = new PropDrivenGenerator({
  typescript: true,
  includeVariant: true,
  useSpreadOperator: true,
});

const code = generator.generate(element, 'PixelButton');
```

---

## 📋 Updated BaseElement Interface

```typescript
interface BaseElement {
  readonly id: ElementId;
  readonly type: ElementType;
  readonly transform: Transform; // Still used for visual editor positioning
  readonly styles: CSSProperties;
  readonly metadata: ElementMetadata;
  readonly parentId?: ElementId;
  readonly children: readonly ElementId[];
  
  // NEW: Prop-based configuration
  readonly componentProps?: Record<string, unknown>; // Actual values
  readonly propSchema?: PropSchema; // Schema definition
  readonly variant?: string; // Component variant
}
```

---

## 🚀 Usage Examples

### 1. Define a New Component Schema

```typescript
export const PIXEL_PRICING_CARD_SCHEMA: PropSchema = {
  componentName: 'PixelPricingCard',
  version: '1.0.0',
  category: 'commerce',
  fields: [
    {
      name: 'title',
      label: 'Plan Name',
      type: 'text',
      defaultValue: 'Pro Plan',
      required: true,
    },
    {
      name: 'price',
      label: 'Price',
      type: 'number',
      defaultValue: 29,
      required: true,
    },
    {
      name: 'period',
      label: 'Billing Period',
      type: 'select',
      options: [
        { label: 'Monthly', value: 'month' },
        { label: 'Yearly', value: 'year' },
      ],
      defaultValue: 'month',
    },
    {
      name: 'features',
      label: 'Features List',
      type: 'text',
      description: 'Comma-separated features',
    },
  ],
};
```

### 2. Use in Prop Inspector

```jsx
<PropInspector
  schema={PIXEL_PRICING_CARD_SCHEMA}
  values={currentValues}
  onChange={handleChange}
/>
```

### 3. Generate Code

```typescript
const element = {
  type: 'component',
  componentProps: {
    title: 'Enterprise',
    price: 99,
    period: 'month',
    features: 'Unlimited users, 24/7 support, API access',
  },
  variant: 'premium',
};

const generator = new PropDrivenGenerator();
const tsx = generator.generate(element);
// Output:
// <PixelPricingCard 
//   variant="premium" 
//   title="Enterprise" 
//   price={99} 
//   period="month" 
//   features="Unlimited users, 24/7 support, API access" 
//   {...data} 
// />
```

---

## 📁 File Structure

```
packages/artemis-core/src/
├── types.ts                              # Core type definitions
├── schemas/
│   └── component-schemas.ts              # Component schema registry
├── services/
│   └── tailwind-mapper.ts                # Tailwind value-to-class mapper
└── generators/
    └── PropDrivenGenerator.ts            # Prop-driven TSX generator

apps/artemis-electron/src/
└── components/
    └── PropInspector.jsx                 # Visual prop inspector UI
```

---

## 🎯 Benefits

### 1. **Speed**
- No pixel-pushing → instant professional layouts
- Pre-configured components → deploy in minutes
- Quick presets → one-click configurations

### 2. **Quality**
- Designer-crafted components
- Consistent design system
- Tailwind best practices baked in

### 3. **Developer Experience**
- Clean generated code
- Prop-driven architecture
- TypeScript type safety
- Easy customization

### 4. **Maintainability**
- Schema-driven UI generation
- Centralized component definitions
- Version control for schemas
- Easy to extend

---

## 🔮 Future Enhancements

1. **Visual Variant Previewer** - Live component preview with prop changes
2. **Theme Switcher** - Swap color schemes instantly
3. **Responsive Prop Overrides** - Different values per breakpoint
4. **Logic Action Binding** - Connect props to Strapi data
5. **Component Marketplace** - Share/download community schemas
6. **AI Prop Suggestions** - ML-powered property recommendations
7. **A/B Testing Props** - Compare prop configurations
8. **Export to Storybook** - Auto-generate component stories

---

## 📖 API Reference

### TailwindMapper

```typescript
class TailwindMapper {
  static toPadding(value: number, side?: 't'|'r'|'b'|'l'|'x'|'y'): string;
  static toMargin(value: number, side?: 't'|'r'|'b'|'l'|'x'|'y'): string;
  static toRounding(value: number): string;
  static toShadow(value: number): string;
  static toFontSize(value: number): string;
  static toColor(value: string, type: 'bg'|'text'|'border'): string;
  static propsToClasses(props: Record<string, unknown>): string[];
  static combineClasses(...classes: string[]): string;
}
```

### PropDrivenGenerator

```typescript
class PropDrivenGenerator {
  constructor(options?: PropDrivenGeneratorOptions);
  generate(element: BaseElement, componentName?: string): string;
  generateComponentFile(element: BaseElement, componentName?: string): string;
}
```

### Component Registry

```typescript
function getComponentSchema(componentName: string): PropSchema | undefined;
function getAvailableComponents(): string[];
function getComponentPreset(componentName: string, presetName: string): Record<string, unknown> | undefined;
```

---

## 🎓 Migration Guide

### From Old System to Parametric UI

**Before (Absolute Positioning):**
```typescript
{
  transform: { x: 100, y: 200 },
  styles: { layout: { width: '200px', height: '48px' } }
}
```

**After (Prop-Based Configuration):**
```typescript
{
  componentProps: {
    variant: 'primary',
    size: 'lg',
    rounding: 3,
  },
  variant: 'primary',
}
```

**Generated Code Comparison:**

Old:
```tsx
<div style={{ position: 'absolute', left: '100px', top: '200px', width: '200px', height: '48px' }}>
  <button>Click Me</button>
</div>
```

New:
```tsx
<PixelButton variant="primary" size="lg" className="rounded-lg" {...data} />
```

---

## 🏆 Success Metrics

- **Time to Deploy**: < 5 minutes for complete e-commerce UI
- **Code Quality**: Clean, prop-driven components
- **Learning Curve**: < 30 minutes to master
- **Component Library**: 20+ pre-configured components
- **Customization**: 100% customizable with prop overrides

---

## 📞 Support

- **Documentation**: `/docs/PARAMETRIC_UI.md`
- **Examples**: `/examples/parametric-components`
- **Issues**: GitHub Issues
- **Community**: Discord #parametric-ui

---

**Built with ❤️ for the Artemis Visual Editor**
