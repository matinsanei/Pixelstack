
// Cache for storing previous search results
const searchCache = new Map();

self.onmessage = (e) => {
  const { query, suggestions, action } = e.data;

  try {
    if (action === 'search') {
      // Check cache first
      if (searchCache.has(query)) {
        self.postMessage({ results: searchCache.get(query), fromCache: true });
        return;
      }

      // Filter suggestions
      const filtered = suggestions
        .filter(s => s.includes(query))
        .slice(0, 6)
        .map((suggestion, index) => ({
          id: `suggestion-${index}`,
          value: suggestion,
          relevance: query ? suggestion.indexOf(query) : index
        }))
        .sort((a, b) => a.relevance - b.relevance);

      // Store in cache
      searchCache.set(query, filtered);

      // Keep cache size limited
      if (searchCache.size > 100) {
        const oldestKey = searchCache.keys().next().value;
        searchCache.delete(oldestKey);
      }

      self.postMessage({ results: filtered, fromCache: false });
    } else if (action === 'clearCache') {
      searchCache.clear();
      self.postMessage({ status: 'cache-cleared' });
    }
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
