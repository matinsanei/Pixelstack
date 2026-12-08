import { CanvasStateSchema } from './src/schemas/canvas.js';

const testCanvas = {
  id: '550e8400-e29b-41d4-a716-446655440999',
  name: 'TestComponent',
  elements: [
    {
      id: 'btn-1',
      type: 'button',
      props: {
        label: 'Click Me'
      },
      position: { left: 0, top: 0 },
      size: { width: 100, height: 40 }
    }
  ],
  metadata: {}
};

const result = CanvasStateSchema.safeParse(testCanvas);

if (result.success) {
  console.log('✅ Validation SUCCESS');
  console.log(JSON.stringify(result.data, null, 2));
} else {
  console.log('❌ Validation FAILED');
  console.log('Errors:', result.error.errors);
  console.log('\nFormatted:');
  result.error.errors.forEach(err => {
    console.log(`  - Path: ${err.path.join('.')} | Code: ${err.code} | Message: ${err.message}`);
  });
}
