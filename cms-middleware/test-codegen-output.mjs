#!/usr/bin/env node

// Test real code generation output
import { ReactComponentGenerator } from './packages/artemis-codegen/src/generators/react/ReactComponentGenerator.ts';

const generator = new ReactComponentGenerator({
  typescript: true,
  styleFormat: 'tailwind',
  componentType: 'functional',
});

// Simulate a real Hero Section element
const heroElement = {
  id: 'hero-1',
  type: 'container',
  transform: {
    x: 0,
    y: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    skewX: 0,
    skewY: 0,
  },
  styles: {
    layout: {
      width: '100%',
      height: '100vh',
      position: 'relative',
    },
    flex: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
    },
    background: {
      backgroundColor: '#1a1a2e',
    },
    spacing: {
      padding: {
        top: '40px',
        right: '20px',
        bottom: '40px',
        left: '20px',
      },
    },
  },
  metadata: {
    createdAt: Date.now(),
    updatedAt: Date.now(),
    locked: false,
    visible: true,
    collapsed: false,
  },
  children: [],
};

console.log('='.repeat(80));
console.log('🎨 ARTEMIS CODE GENERATION - REAL OUTPUT TEST');
console.log('='.repeat(80));
console.log('');

try {
  const result = generator.generate(heroElement, 'HeroSection');
  
  console.log('📦 Generated Component Name:', result.name);
  console.log('📝 Number of Dependencies:', result.dependencies?.length || 0);
  console.log('');
  console.log('─'.repeat(80));
  console.log('📄 IMPORTS:');
  console.log('─'.repeat(80));
  result.imports.forEach(imp => console.log(imp));
  
  console.log('');
  console.log('─'.repeat(80));
  console.log('💻 GENERATED CODE:');
  console.log('─'.repeat(80));
  console.log(result.code);
  
  if (result.styles) {
    console.log('');
    console.log('─'.repeat(80));
    console.log('🎨 STYLES:');
    console.log('─'.repeat(80));
    console.log(result.styles);
  }
  
  console.log('');
  console.log('─'.repeat(80));
  console.log('✅ CODE QUALITY CHECK:');
  console.log('─'.repeat(80));
  
  const checks = {
    'Has TypeScript types': result.code.includes('interface') || result.code.includes('type'),
    'Uses modern React': result.code.includes('export function') || result.code.includes('const'),
    'Has proper imports': result.imports.length > 0,
    'Clean indentation': /\n  /.test(result.code),
    'No console.logs': !result.code.includes('console.log'),
    'No TODO comments': !result.code.includes('TODO'),
    'Has JSX': result.code.includes('<') && result.code.includes('>'),
    'Proper exports': result.code.includes('export'),
  };
  
  Object.entries(checks).forEach(([check, passed]) => {
    console.log(`${passed ? '✅' : '❌'} ${check}`);
  });
  
  console.log('');
  console.log('─'.repeat(80));
  const passedChecks = Object.values(checks).filter(v => v).length;
  const totalChecks = Object.keys(checks).length;
  const score = Math.round((passedChecks / totalChecks) * 100);
  
  console.log(`📊 QUALITY SCORE: ${score}%  (${passedChecks}/${totalChecks} checks passed)`);
  console.log('─'.repeat(80));
  
} catch (error) {
  console.error('❌ Error:', error.message);
  console.error(error.stack);
}
