/**
 * Artemis DOM Interceptor
 * Phase 12: Universal Canvas & DOM Interceptor
 * 
 * This script is injected into proxied pages to enable:
 * - DOM traversal and tree building
 * - Element selection and highlighting
 * - Click hijacking
 * - Real-time DOM manipulation
 * - Communication with parent window (Admin Panel)
 */

(function() {
  'use strict';

  console.log('🎯 Artemis Interceptor loaded');

  // Configuration
  // Priority: Injected Parent Origin > Hardcoded Dev URL
  const PARENT_ORIGIN = window.ARTEMIS_PARENT_ORIGIN || 'http://localhost:32003';
  const TARGET_URL = window.ARTEMIS_TARGET_URL || window.location.href;

  // State
  let selectedElement = null;
  let hoveredElement = null;
  let isDragging = false;

  // Generate unique ID for each element
  function generateElementId(element) {
    if (element.id) return element.id;
    
    // Generate path-based ID
    const path = [];
    let current = element;
    
    while (current && current !== document.body) {
      const parent = current.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children);
        const index = siblings.indexOf(current);
        path.unshift(`${current.tagName.toLowerCase()}[${index}]`);
      }
      current = parent;
    }
    
    return 'artemis-' + path.join('_');
  }

  // Build DOM Tree (recursive)
  function buildDOMTree(element, depth = 0, maxDepth = 10) {
    if (depth > maxDepth) return null;
    if (!element || element.nodeType !== 1) return null;
    
    // Skip script and style tags
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'META', 'LINK'].includes(element.tagName)) {
      return null;
    }

    const rect = element.getBoundingClientRect();
    const node = {
      id: generateElementId(element),
      tag: element.tagName.toLowerCase(),
      classes: Array.from(element.classList),
      attributes: {},
      text: element.childNodes.length === 1 && element.childNodes[0].nodeType === 3
        ? element.childNodes[0].textContent.trim().substring(0, 50)
        : '',
      bounds: {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        top: rect.top,
        left: rect.left,
        right: rect.right,
        bottom: rect.bottom
      },
      visible: rect.width > 0 && rect.height > 0,
      children: []
    };

    // Capture important attributes
    ['id', 'href', 'src', 'alt', 'title', 'type', 'name', 'value'].forEach(attr => {
      if (element.hasAttribute(attr)) {
        node.attributes[attr] = element.getAttribute(attr);
      }
    });

    // Recursively build children
    const children = Array.from(element.children);
    node.children = children
      .map(child => buildDOMTree(child, depth + 1, maxDepth))
      .filter(Boolean);

    return node;
  }

  // Send message to parent window
  function sendToParent(type, data) {
    try {
      window.parent.postMessage({
        source: 'artemis-interceptor',
        type,
        data,
        timestamp: Date.now()
      }, PARENT_ORIGIN);
    } catch (error) {
      console.error('Failed to send message to parent:', error);
    }
  }

  // Find element by Artemis ID
  function findElementById(artemisId) {
    // Try native ID first
    if (!artemisId.startsWith('artemis-')) {
      return document.getElementById(artemisId);
    }

    // Parse path-based ID
    const path = artemisId.replace('artemis-', '').split('_');
    let current = document.body;

    for (const segment of path) {
      const match = segment.match(/^(\w+)\[(\d+)\]$/);
      if (!match) break;

      const [, tag, index] = match;
      const children = Array.from(current.children).filter(
        el => el.tagName.toLowerCase() === tag
      );

      if (children[index]) {
        current = children[index];
      } else {
        return null;
      }
    }

    return current;
  }

  // Highlight element (inject inline overlay)
  function highlightElement(element) {
    if (!element) return;

    // Remove previous highlights
    const existingHighlight = document.getElementById('artemis-highlight');
    if (existingHighlight) {
      existingHighlight.remove();
    }

    const rect = element.getBoundingClientRect();
    
    // Create highlight overlay
    const highlight = document.createElement('div');
    highlight.id = 'artemis-highlight';
    highlight.style.cssText = `
      position: fixed;
      top: ${rect.top}px;
      left: ${rect.left}px;
      width: ${rect.width}px;
      height: ${rect.height}px;
      border: 2px solid #3b82f6;
      background: rgba(59, 130, 246, 0.1);
      pointer-events: none;
      z-index: 999999;
      transition: all 0.1s ease;
    `;

    document.body.appendChild(highlight);
  }

  // Remove highlight
  function removeHighlight() {
    const highlight = document.getElementById('artemis-highlight');
    if (highlight) {
      highlight.remove();
    }
  }

  // Track hover (for hover highlighting)
  function trackHover(e) {
    if (e.target === document.body || e.target === document.documentElement) return;
    
    hoveredElement = e.target;
    const artemisId = generateElementId(e.target);
    
    sendToParent('element-hovered', {
      id: artemisId,
      tag: e.target.tagName.toLowerCase(),
      classes: Array.from(e.target.classList),
      bounds: e.target.getBoundingClientRect()
    });
  }

  // Hijack clicks to select elements
  function hijackClicks(e) {
    if (e.target === document.body || e.target === document.documentElement) return;
    
    // Stop ALL default behavior (links, forms, etc)
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    // Only process on mouse up (click completion)
    if (e.type !== 'click' && e.type !== 'mousedown') return;
    if (e.type === 'mousedown') return; // Just block mousedown

    const target = e.target;
    const artemisId = generateElementId(target);
    
    console.log('👆 Clicked:', target.tagName, artemisId);

    // Highlight integration
    if (selectedElement) {
      selectedElement.classList.remove('artemis-selected');
    }
    
    selectedElement = target;
    // We don't verify visual class here to avoid polluting the DOM too much
    // user style injection does that if needed
    
    // Get computed styles for initial inspector population
    const computed = window.getComputedStyle(target);

    sendToParent('element-selected', {
      id: artemisId,
      tag: target.tagName.toLowerCase(),
      classes: Array.from(target.classList),
      text: target.innerText,
      attributes: Array.from(target.attributes).reduce((acc, attr) => {
        acc[attr.name] = attr.value;
        return acc;
      }, {}),
      computedStyles: {
        color: computed.color,
        backgroundColor: computed.backgroundColor,
        fontSize: computed.fontSize,
        display: computed.display
      },
      bounds: target.getBoundingClientRect()
    });
    
    return false;
  }

  // Handle messages from parent (Artemis Editor)
  function handleParentMessage(event) {
    // Basic origin check
    // if (event.origin !== PARENT_ORIGIN) return; 

    console.log('📨 Message received from parent:', event.data);

    const { source, type, data } = event.data;
    
    // Only process messages from artemis-admin
    if (source !== 'artemis-admin') return;

    console.log('✅ Processing command:', type, data);

    switch (type) {
      case 'request-dom-tree':
        sendToParent('dom-tree', buildDOMTree(document.body));
        break;

      case 'select-element':
        const el = findElementById(data.id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // Trigger the highlight logic ideally
        }
        break;

      case 'update-element-style':
        console.log('🎨 Applying styles:', data.id, data.styles);
        applyStyle(data.id, data.styles);
        sendToParent('element-updated', { id: data.id, styles: data.styles });
        break;

      case 'update-element-text':
        const textEl = findElementById(data.id);
        if (textEl) {
          textEl.innerText = data.text;
          console.log('✏️ Updated text:', data.text);
        }
        break;
        
      case 'update-element-classes':
        const classEl = findElementById(data.id);
        if (classEl) {
          classEl.className = data.classes.join(' ');
          console.log('🎨 Updated classes:', data.classes);
        }
        break;
    }
  }

  // Apply styles to element
  function applyStyle(id, styles) {
    console.log('🔍 Looking for element:', id);
    const element = findElementById(id);
    
    if (!element) {
      console.error('❌ Element not found:', id);
      return;
    }

    console.log('✅ Found element:', element.tagName, element);
    
    Object.entries(styles).forEach(([prop, value]) => {
      console.log(`   Setting ${prop} = ${value}`);
      element.style[prop] = value;
    });
    
    console.log('✅ Applied styles successfully:', styles);
    console.log('   Current element style:', element.style.cssText);
  }

  // Initialize interceptor
  function init() {
    console.log('🚀 Initializing Artemis Interceptor');

    // Send initial DOM tree
    setTimeout(() => {
      const tree = buildDOMTree(document.body);
      sendToParent('dom-tree', tree);
      sendToParent('page-loaded', {
        url: TARGET_URL,
        title: document.title
      });
    }, 100);

    // Intercept all clicks
    document.addEventListener('click', hijackClicks, true);
    document.addEventListener('mousedown', hijackClicks, true);
    document.addEventListener('mouseup', hijackClicks, true);
    document.addEventListener('mousemove', trackHover, true);

    // Listen for parent commands
    window.addEventListener('message', handleParentMessage);

    // Observe DOM mutations
    const observer = new MutationObserver((mutations) => {
      // Debounce: send updated tree after 500ms of no changes
      clearTimeout(observer.debounceTimer);
      observer.debounceTimer = setTimeout(() => {
        const tree = buildDOMTree(document.body);
        sendToParent('dom-tree-updated', tree);
      }, 500);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'id']
    });

    console.log('✅ Artemis Interceptor ready');
  }

  // Start when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
