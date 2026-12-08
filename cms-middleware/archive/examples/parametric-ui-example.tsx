/**
 * @file parametric-ui-example.tsx
 * @description Example usage of Parametric UI Orchestrator
 * Shows how to use the prop-based configuration system
 */

import React, { useState } from 'react';
import PropInspector from '../apps/artemis-electron/src/components/PropInspector';
import { 
  PIXEL_BUTTON_SCHEMA,
  PIXEL_CARD_SCHEMA,
  PIXEL_HERO_SCHEMA,
  getComponentSchema,
  generatePropDrivenTSX,
  type BaseElement,
  type ElementId,
} from '../packages/artemis-core';

/**
 * Example 1: Configure a Button
 */
function ButtonConfigExample() {
  const [buttonProps, setButtonProps] = useState({
    variant: 'primary',
    size: 'md',
    label: 'Click Me',
    rounding: 2,
    disabled: false,
  });

  const handleSave = (props: Record<string, unknown>) => {
    console.log('Button configured:', props);
    // Generate code
    const element: Partial<BaseElement> = {
      id: 'button-1' as ElementId,
      type: 'button' as any,
      componentProps: props,
      variant: props.variant as string,
    };
    
    const tsx = generatePropDrivenTSX(element as BaseElement, 'PixelButton');
    console.log('Generated TSX:', tsx);
  };

  return (
    <div className="flex gap-4">
      <div className="w-1/2 border-r pr-4">
        <h2 className="text-xl font-bold mb-4">Configure Button</h2>
        <PropInspector
          schema={PIXEL_BUTTON_SCHEMA}
          values={buttonProps}
          onChange={setButtonProps}
          onSave={handleSave}
        />
      </div>
      <div className="w-1/2 pl-4">
        <h2 className="text-xl font-bold mb-4">Preview</h2>
        <div className="bg-gray-50 p-8 rounded-lg">
          {/* In real implementation, render actual PixelButton component */}
          <div className="text-center">
            <code className="text-sm bg-white p-4 rounded block">
              {generatePropDrivenTSX({
                id: 'button-1' as ElementId,
                type: 'button' as any,
                componentProps: buttonProps,
                variant: buttonProps.variant,
              } as unknown as BaseElement, 'PixelButton')}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Example 2: Configure a Hero Section
 */
function HeroConfigExample() {
  const [heroProps, setHeroProps] = useState({
    variant: 'modern',
    heading: 'Welcome to Our Platform',
    subheading: 'Build amazing experiences',
    ctaText: 'Get Started',
    padding: 16,
    alignment: 'center',
  });

  return (
    <div className="space-y-6">
      <div className="border rounded-lg p-6">
        <h2 className="text-xl font-bold mb-4">Hero Section Configuration</h2>
        <PropInspector
          schema={PIXEL_HERO_SCHEMA}
          values={heroProps}
          onChange={setHeroProps}
          onSave={(props: Record<string, unknown>) => {
            const element: Partial<BaseElement> = {
              id: 'hero-1' as ElementId,
              type: 'section' as any,
              componentProps: props,
              variant: props.variant as string,
            };
            console.log('Generated:', generatePropDrivenTSX(element as BaseElement, 'PixelHero'));
          }}
        />
      </div>

      <div className="border rounded-lg p-6 bg-gray-50">
        <h3 className="text-lg font-semibold mb-3">Generated Code:</h3>
        <pre className="bg-white p-4 rounded overflow-x-auto text-sm">
          {generatePropDrivenTSX({
            id: 'hero-1' as ElementId,
            type: 'section' as any,
            componentProps: heroProps,
            variant: heroProps.variant,
          } as unknown as BaseElement, 'PixelHero')}
        </pre>
      </div>
    </div>
  );
}

/**
 * Example 3: Use Presets
 */
function PresetExample() {
  const [selectedComponent, setSelectedComponent] = useState('PixelButton');
  const [selectedPreset, setSelectedPreset] = useState('cta');
  const [props, setProps] = useState({});

  const schema = getComponentSchema(selectedComponent);

  const applyPreset = (presetName: string) => {
    if (!schema?.presets) return;
    const presetProps = schema.presets[presetName];
    if (presetProps) {
      setProps(presetProps);
      setSelectedPreset(presetName);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <select
          value={selectedComponent}
          onChange={(e) => setSelectedComponent(e.target.value)}
          className="px-3 py-2 border rounded-md"
        >
          <option value="PixelButton">Button</option>
          <option value="PixelCard">Card</option>
          <option value="PixelHero">Hero</option>
          <option value="PixelInput">Input</option>
        </select>

        <div className="flex gap-2">
          {schema?.presets && Object.keys(schema.presets).map((presetName) => (
            <button
              key={presetName}
              onClick={() => applyPreset(presetName)}
              className={`px-4 py-2 rounded-md text-sm font-medium ${
                selectedPreset === presetName
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {presetName}
            </button>
          ))}
        </div>
      </div>

      {schema && (
        <PropInspector
          schema={schema}
          values={props}
          onChange={setProps}
          onSave={(finalProps: Record<string, unknown>) => {
            console.log(`Applied ${selectedPreset} preset:`, finalProps);
          }}
        />
      )}
    </div>
  );
}

/**
 * Example 4: Complete E-commerce Product Card Configuration
 */
function EcommerceExample() {
  const [productCardConfig, setProductCardConfig] = useState({
    // Card configuration
    variant: 'elevated',
    padding: 6,
    rounding: 3,
    shadow: 3,
    hoverable: true,
    
    // Content configuration (would be separate props in real implementation)
    productName: 'Premium Headphones',
    price: 299,
    rating: 4.5,
    inStock: true,
  });

  const generateProductCard = () => {
    const cardElement: Partial<BaseElement> = {
      id: 'product-card-1' as ElementId,
      type: 'container' as any,
      componentProps: {
        variant: productCardConfig.variant,
        padding: productCardConfig.padding,
        rounding: productCardConfig.rounding,
        shadow: productCardConfig.shadow,
        hoverable: productCardConfig.hoverable,
      },
      variant: productCardConfig.variant,
    };

    return generatePropDrivenTSX(cardElement as BaseElement, 'PixelCard');
  };

  return (
    <div className="grid grid-cols-2 gap-6">
      <div>
        <h2 className="text-xl font-bold mb-4">Product Card Style</h2>
        <PropInspector
          schema={PIXEL_CARD_SCHEMA}
          values={{
            variant: productCardConfig.variant,
            padding: productCardConfig.padding,
            rounding: productCardConfig.rounding,
            shadow: productCardConfig.shadow,
            hoverable: productCardConfig.hoverable,
          }}
          onChange={(cardProps: Record<string, unknown>) => {
            setProductCardConfig({ ...productCardConfig, ...cardProps });
          }}
          onSave={(props: Record<string, unknown>) => console.log('Card configured:', props)}
        />
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold">Generated Code</h2>
        <pre className="bg-gray-900 text-green-400 p-4 rounded-lg overflow-x-auto text-xs">
          {generateProductCard()}
        </pre>

        <div className="border rounded-lg p-4 bg-gray-50">
          <h3 className="font-semibold mb-2">Quick Stats:</h3>
          <ul className="text-sm space-y-1">
            <li>⚡ Configuration Time: &lt; 30 seconds</li>
            <li>📝 Generated Lines: {generateProductCard().split('\n').length}</li>
            <li>🎨 Tailwind Classes: Auto-generated</li>
            <li>✅ Type Safe: Full TypeScript support</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/**
 * Main Demo Component
 */
export default function ParametricUIDemo() {
  const [activeTab, setActiveTab] = useState('button');

  const tabs = [
    { id: 'button', label: 'Button Config' },
    { id: 'hero', label: 'Hero Section' },
    { id: 'presets', label: 'Presets' },
    { id: 'ecommerce', label: 'E-commerce' },
  ];

  return (
    <div className="max-w-7xl mx-auto p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Parametric UI Orchestrator</h1>
        <p className="text-gray-600">
          Configure high-quality components with visual property editors instead of pixel-pushing
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 font-medium transition ${
              activeTab === tab.id
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-lg shadow-sm">
        {activeTab === 'button' && <ButtonConfigExample />}
        {activeTab === 'hero' && <HeroConfigExample />}
        {activeTab === 'presets' && <PresetExample />}
        {activeTab === 'ecommerce' && <EcommerceExample />}
      </div>

      {/* Footer Stats */}
      <div className="mt-8 grid grid-cols-4 gap-4">
        <div className="bg-blue-50 p-4 rounded-lg text-center">
          <div className="text-2xl font-bold text-blue-600">4</div>
          <div className="text-sm text-gray-600">Components</div>
        </div>
        <div className="bg-green-50 p-4 rounded-lg text-center">
          <div className="text-2xl font-bold text-green-600">&lt;5min</div>
          <div className="text-sm text-gray-600">Time to Deploy</div>
        </div>
        <div className="bg-purple-50 p-4 rounded-lg text-center">
          <div className="text-2xl font-bold text-purple-600">100%</div>
          <div className="text-sm text-gray-600">Type Safe</div>
        </div>
        <div className="bg-orange-50 p-4 rounded-lg text-center">
          <div className="text-2xl font-bold text-orange-600">∞</div>
          <div className="text-sm text-gray-600">Customizable</div>
        </div>
      </div>
    </div>
  );
}
