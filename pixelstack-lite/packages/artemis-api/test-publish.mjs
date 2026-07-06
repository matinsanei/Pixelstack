/**
 * Direct test of Publisher Service
 */

const testPayload = {
  componentName: 'WelcomeHero',
  canvasState: {
    id: '550e8400-e29b-41d4-a716-446655440999',
    name: 'WelcomeHero',
    elements: [
      {
        id: 'hero-text',
        type: 'text',
        props: {
          content: 'Welcome to Phase 6',
          className: 'text-4xl font-bold text-gray-900'
        },
        position: { left: 0, top: 0 },
        size: { width: 400, height: 60 }
      },
      {
        id: 'cta-btn',
        type: 'button',
        props: {
          label: 'Get Started',
          className: 'px-8 py-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700',
          event_logic: [
            {
              trigger: 'onClick',
              action: 'INCREMENT',
              key: 'ctaClicks'
            }
          ]
        },
        position: { left: 0, top: 80 },
        size: { width: 200, "height": 60 }
      }
    ],
    metadata: {}
  },
  metadata: {
    author: 'Direct Node Test',
    version: '1.0.0'
  }
};

fetch('http://localhost:3100/api/publish/publish', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(testPayload)
})
  .then(res => res.json())
  .then(data => {
    console.log('\n✅ Publish Response:');
    console.log(JSON.stringify(data, null, 2));
  })
  .catch(err => {
    console.error('\n❌ Error:', err);
  });
