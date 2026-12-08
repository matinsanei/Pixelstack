module.exports = {
  ci: {
    collect: {
      // Start the production standalone server locally and audit it.
      startServerCommand: 'docker run --rm -p 3100:3000 ${LHCI_IMAGE:-web-frontend:lhci}',
      url: ['http://localhost:3100/', 'http://localhost:3100/products'],
      numberOfRuns: 1,
    },
    assert: {
      assertions: {
        'categories:performance': ['warn', { minScore: 0.6 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['warn', { minScore: 0.8 }],
        'categories:seo': ['warn', { minScore: 0.8 }],
      },
    },
    upload: { target: 'temporary-public-storage' },
  },
}
