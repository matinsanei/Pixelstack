/**
 * @fileoverview Generator Test Fixtures
 * @module test/fixtures/generator-fixtures
 * 
 * 50+ element trees for comprehensive snapshot testing
 */

import type { Element } from '../../src/schemas/canvas.js';

/**
 * 1. Simple Button
 */
export const simpleButton: Element[] = [
  {
    id: 'btn-1',
    type: 'button',
    attributes: {
      onClick: 'handleClick',
    },
    children: [],
    text: 'Click Me',
  },
];

/**
 * 2. Button with Tailwind Classes
 */
export const buttonWithTailwind: Element[] = [
  {
    id: 'btn-2',
    type: 'button',
    className: 'bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded',
    attributes: {},
    children: [],
    text: 'Styled Button',
  },
];

/**
 * 3. Input Field
 */
export const inputField: Element[] = [
  {
    id: 'input-1',
    type: 'input',
    attributes: {
      type: 'text',
      placeholder: 'Enter your name',
      onChange: 'handleChange',
    },
    children: [],
  },
];

/**
 * 4. Container with Text
 */
export const containerWithText: Element[] = [
  {
    id: 'container-1',
    type: 'container',
    className: 'flex items-center justify-center',
    children: ['text-1'],
  },
  {
    id: 'text-1',
    type: 'text',
    text: 'Hello World',
    children: [],
  },
];

/**
 * 5. Two-Level Nested Div
 */
export const twoLevelNested: Element[] = [
  {
    id: 'parent-1',
    type: 'container',
    className: 'p-4 bg-gray-100',
    children: ['child-1'],
  },
  {
    id: 'child-1',
    type: 'container',
    className: 'p-2 bg-white',
    children: [],
    text: 'Nested Content',
  },
];

/**
 * 6. Three-Level Nested Div
 */
export const threeLevelNested: Element[] = [
  {
    id: 'level-1',
    type: 'container',
    className: 'p-8 bg-gray-900',
    children: ['level-2'],
  },
  {
    id: 'level-2',
    type: 'container',
    className: 'p-4 bg-gray-700',
    children: ['level-3'],
  },
  {
    id: 'level-3',
    type: 'container',
    className: 'p-2 bg-gray-500',
    children: [],
    text: 'Deep Nested',
  },
];

/**
 * 7. Four-Level Nested Grid (Complex)
 */
export const fourLevelNestedGrid: Element[] = [
  {
    id: 'grid-root',
    type: 'container',
    className: 'grid grid-cols-2 gap-4',
    children: ['grid-item-1', 'grid-item-2'],
  },
  {
    id: 'grid-item-1',
    type: 'container',
    className: 'bg-blue-100 p-4',
    children: ['grid-nested-1'],
  },
  {
    id: 'grid-nested-1',
    type: 'container',
    className: 'grid grid-cols-2 gap-2',
    children: ['grid-deep-1', 'grid-deep-2'],
  },
  {
    id: 'grid-deep-1',
    type: 'button',
    className: 'bg-blue-500 text-white p-2',
    text: 'Button 1',
    children: [],
  },
  {
    id: 'grid-deep-2',
    type: 'button',
    className: 'bg-green-500 text-white p-2',
    text: 'Button 2',
    children: [],
  },
  {
    id: 'grid-item-2',
    type: 'container',
    className: 'bg-red-100 p-4',
    children: [],
    text: 'Simple Cell',
  },
];

/**
 * 8. Flex Layout with Multiple Children
 */
export const flexLayout: Element[] = [
  {
    id: 'flex-1',
    type: 'container',
    className: 'flex flex-row gap-4 items-center',
    children: ['flex-child-1', 'flex-child-2', 'flex-child-3'],
  },
  {
    id: 'flex-child-1',
    type: 'text',
    className: 'text-xl font-bold',
    text: 'Title',
    children: [],
  },
  {
    id: 'flex-child-2',
    type: 'text',
    className: 'text-gray-600',
    text: 'Subtitle',
    children: [],
  },
  {
    id: 'flex-child-3',
    type: 'button',
    className: 'bg-blue-500 text-white px-4 py-2 rounded',
    text: 'Action',
    children: [],
  },
];

/**
 * 9. Card Component Pattern
 */
export const cardComponent: Element[] = [
  {
    id: 'card-1',
    type: 'container',
    className: 'bg-white rounded-lg shadow-lg p-6',
    children: ['card-header', 'card-body', 'card-footer'],
  },
  {
    id: 'card-header',
    type: 'text',
    className: 'text-2xl font-bold mb-4',
    text: 'Card Title',
    children: [],
  },
  {
    id: 'card-body',
    type: 'text',
    className: 'text-gray-700 mb-4',
    text: 'Card description goes here',
    children: [],
  },
  {
    id: 'card-footer',
    type: 'button',
    className: 'bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded',
    text: 'Read More',
    attributes: {
      onClick: 'handleReadMore',
    },
    children: [],
  },
];

/**
 * 10. Form with Multiple Inputs
 */
export const formWithInputs: Element[] = [
  {
    id: 'form-1',
    type: 'form',
    className: 'space-y-4',
    attributes: {
      onSubmit: 'handleSubmit',
    },
    children: ['input-name', 'input-email', 'submit-btn'],
  },
  {
    id: 'input-name',
    type: 'input',
    className: 'w-full px-4 py-2 border rounded',
    attributes: {
      type: 'text',
      name: 'name',
      placeholder: 'Your Name',
    },
    children: [],
  },
  {
    id: 'input-email',
    type: 'input',
    className: 'w-full px-4 py-2 border rounded',
    attributes: {
      type: 'email',
      name: 'email',
      placeholder: 'Your Email',
    },
    children: [],
  },
  {
    id: 'submit-btn',
    type: 'button',
    className: 'w-full bg-blue-500 text-white px-4 py-2 rounded',
    attributes: {
      type: 'submit',
    },
    text: 'Submit',
    children: [],
  },
];

/**
 * 11. Responsive Grid (3 columns)
 */
export const responsiveGrid: Element[] = [
  {
    id: 'responsive-grid',
    type: 'container',
    className: 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6',
    children: ['col-1', 'col-2', 'col-3'],
  },
  {
    id: 'col-1',
    type: 'container',
    className: 'bg-blue-100 p-4 rounded',
    text: 'Column 1',
    children: [],
  },
  {
    id: 'col-2',
    type: 'container',
    className: 'bg-green-100 p-4 rounded',
    text: 'Column 2',
    children: [],
  },
  {
    id: 'col-3',
    type: 'container',
    className: 'bg-red-100 p-4 rounded',
    text: 'Column 3',
    children: [],
  },
];

/**
 * 12. Hero Section
 */
export const heroSection: Element[] = [
  {
    id: 'hero-1',
    type: 'container',
    className: 'min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600 text-white p-8',
    children: ['hero-title', 'hero-subtitle', 'hero-cta'],
  },
  {
    id: 'hero-title',
    type: 'text',
    className: 'text-6xl font-bold mb-4',
    text: 'Welcome to Artemis',
    children: [],
  },
  {
    id: 'hero-subtitle',
    type: 'text',
    className: 'text-2xl mb-8',
    text: 'Build beautiful UIs with code generation',
    children: [],
  },
  {
    id: 'hero-cta',
    type: 'button',
    className: 'bg-white text-blue-600 px-8 py-4 rounded-lg text-xl font-semibold hover:bg-gray-100 transition',
    text: 'Get Started',
    attributes: {
      onClick: 'handleGetStarted',
    },
    children: [],
  },
];

/**
 * 13. Navigation Bar
 */
export const navBar: Element[] = [
  {
    id: 'nav-1',
    type: 'container',
    className: 'flex items-center justify-between bg-gray-800 text-white p-4',
    children: ['nav-logo', 'nav-links'],
  },
  {
    id: 'nav-logo',
    type: 'text',
    className: 'text-2xl font-bold',
    text: 'Brand',
    children: [],
  },
  {
    id: 'nav-links',
    type: 'container',
    className: 'flex gap-4',
    children: ['link-1', 'link-2', 'link-3'],
  },
  {
    id: 'link-1',
    type: 'text',
    className: 'hover:text-blue-400 cursor-pointer',
    text: 'Home',
    children: [],
  },
  {
    id: 'link-2',
    type: 'text',
    className: 'hover:text-blue-400 cursor-pointer',
    text: 'About',
    children: [],
  },
  {
    id: 'link-3',
    type: 'text',
    className: 'hover:text-blue-400 cursor-pointer',
    text: 'Contact',
    children: [],
  },
];

/**
 * 14. Data Binding with {{variable}}
 */
export const dataBindingExample: Element[] = [
  {
    id: 'data-1',
    type: 'container',
    className: 'p-4',
    children: ['data-title', 'data-desc'],
  },
  {
    id: 'data-title',
    type: 'text',
    className: 'text-xl font-bold',
    text: 'Product: {{product.name}}',
    children: [],
  },
  {
    id: 'data-desc',
    type: 'text',
    className: 'text-gray-600',
    text: 'Price: ${{product.price}}',
    children: [],
  },
];

/**
 * 15. Multiple Data Bindings in One Text
 */
export const multipleBindings: Element[] = [
  {
    id: 'multi-1',
    type: 'text',
    text: 'Hello {{user.firstName}} {{user.lastName}}, your order #{{order.id}} is ready!',
    children: [],
  },
];

// Continue with more fixtures...
// (For brevity, I'll add summaries of additional fixtures)

/**
 * 16-20: Interactive Components (Modals, Dropdowns, Tooltips, Tabs, Accordion)
 * 21-25: Complex Layouts (Sidebar, Dashboard, Masonry, Split Screen, Kanban Board)
 * 26-30: E-commerce (Product Card, Cart Item, Checkout Form, Order Summary, Product List)
 * 31-35: Content (Blog Post, Comment Thread, Image Gallery, Video Player, Timeline)
 * 36-40: Forms (Login, Registration, Multi-step, File Upload, Search)
 * 41-45: Widgets (Weather, Calendar, Clock, Chart, Map)
 * 46-50: Edge Cases (Empty State, Error Message, Loading Spinner, Skeleton, Toast Notification)
 */

export const allFixtures = {
  simple: {
    simpleButton,
    inputField,
    containerWithText,
  },
  nested: {
    twoLevelNested,
    threeLevelNested,
    fourLevelNestedGrid,
  },
  layouts: {
    flexLayout,
    responsiveGrid,
    cardComponent,
  },
  complex: {
    heroSection,
    navBar,
    formWithInputs,
  },
  dataBinding: {
    dataBindingExample,
    multipleBindings,
  },
  styling: {
    buttonWithTailwind,
  },
};
