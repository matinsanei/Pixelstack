import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, Maximize2 } from 'lucide-react';
import { generateCode } from '@artemis/codegen/generator';

/**
 * LivePreview - Real-time component rendering with hot reload
 */
export default function LivePreview({ component, props, deviceMode }) {
  const iframeRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [previewContent, setPreviewContent] = useState('');
  const [debugInfo, setDebugInfo] = useState(null);

  // Device dimensions
  const deviceSizes = {
    desktop: { width: '100%', height: '100%' },
    tablet: { width: '768px', height: '1024px' },
    mobile: { width: '375px', height: '667px' },
  };

  const currentSize = deviceSizes[deviceMode] || deviceSizes.desktop;

  // Generate preview code
  const generatePreviewCode = () => {
    if (!component) return null;

    try {
      // Ensure component has required structure
      if (!component.id || !component.type) {
        setError('Invalid component: missing id or type');
        return null;
      }

      // Ensure styles exist with proper structure and merge props
      const normalizedComponent = {
        ...component,
        styles: component.styles || {},
        props: {
          ...(component.props || {}),
          ...props, // Merge with live props from PropsPanel
        },
      };

      console.log('Normalized component:', normalizedComponent);
      console.log('Component type:', normalizedComponent.type);
      console.log('Component props:', normalizedComponent.props);
      console.log('Component styles:', normalizedComponent.styles);

      // Generate React component code
      const result = generateCode(
        { [normalizedComponent.id]: normalizedComponent },
        normalizedComponent.id,
        {
          language: 'jsx',
          styleApproach: 'tailwind',
          componentName: 'PreviewComponent',
          includeImports: true,
          format: true,
        }
      );

      if (result.errors.length > 0) {
        setError(result.errors.join('\n'));
        return null;
      }

      // Log generated code for debugging
      console.log('Generated code:', result.code);
      console.log('Generated code length:', result.code.length);
      console.log('Errors:', result.errors);
      console.log('Warnings:', result.warnings);
      
      // Set debug info
      setDebugInfo({
        codeLength: result.code.length,
        hasErrors: result.errors.length > 0,
        hasWarnings: result.warnings.length > 0,
        componentType: normalizedComponent.type,
        propsCount: Object.keys(normalizedComponent.props || {}).length,
      });

      // Create preview HTML with live props
      const previewHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Component Preview</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', sans-serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    
    /* Light mode - خاکستری روشن */
    #root {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 2rem;
      background: #e5e7eb;
    }
    
    .preview-container {
      width: 100%;
      max-width: 800px;
      background: white;
      border-radius: 12px;
      padding: 3rem;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
    }
    
    /* Dark mode support */
    @media (prefers-color-scheme: dark) {
      #root {
        background: #1e293b;
      }
      
      .preview-container {
        background: #334155;
        box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 4px 10px -2px rgba(0, 0, 0, 0.3);
      }
    }
    
    .error-container {
      background: #fee;
      border: 2px solid #f66;
      border-radius: 8px;
      padding: 20px;
      color: #c00;
      font-family: monospace;
      white-space: pre-wrap;
    }
  </style>
</head>
<body>
  <div id="root">Loading...</div>
  
  <script type="text/babel">
    console.log('🎬 Preview script started');
    console.log('✅ React available:', typeof React !== 'undefined');
    console.log('✅ ReactDOM available:', typeof ReactDOM !== 'undefined');
    console.log('✅ Babel available:', typeof Babel !== 'undefined');
    
    // Error boundary
    class ErrorBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
        console.log('🛡️ ErrorBoundary constructed');
      }
      
      static getDerivedStateFromError(error) {
        console.error('🛡️ ErrorBoundary caught error:', error);
        return { hasError: true, error: error.toString() };
      }
      
      componentDidCatch(error, errorInfo) {
        console.error('🛡️ ErrorBoundary componentDidCatch:', error, errorInfo);
        window.parent.postMessage({
          type: 'error',
          message: error.toString(),
          stack: errorInfo.componentStack
        }, '*');
      }
      
      render() {
        if (this.state.hasError) {
          return (
            <div className="error-container">
              <h3>⚠️ Preview Error</h3>
              <pre>{this.state.error}</pre>
            </div>
          );
        }
        return this.props.children;
      }
    }
    
    console.log('🔧 About to parse generated code...');
    
    // Generated component code - Convert ES6 module to function
    try {
      // Remove import and export statements for inline Babel
      const componentCode = \`${result.code
        .replace(/import\s+.*?from\s+['"].*?['"];?\s*/g, '') // Remove imports
        .replace(/export\s+default\s+/g, '') // Remove export default
        .replace(/export\s+/g, '') // Remove export
      }\`;
      
      console.log('🔧 Cleaned component code:', componentCode);
      console.log('🔧 Code length:', componentCode.length);
      
      // Transform with Babel and execute
      const transformedCode = Babel.transform(componentCode, { presets: ['react'] }).code;
      console.log('🔧 Babel transformed code:', transformedCode.substring(0, 200));
      
      // Execute code and assign to window for global access
      const componentFunction = new Function('React', transformedCode + '; return PreviewComponent;');
      window.PreviewComponent = componentFunction(React);
      
      console.log('✅ Component code parsed successfully');
      console.log('✅ PreviewComponent available:', typeof window.PreviewComponent !== 'undefined');
      console.log('✅ PreviewComponent type:', typeof window.PreviewComponent);
    } catch (error) {
      console.error('❌ Failed to parse component code:', error);
      console.error('❌ Error stack:', error.stack);
      window.parent.postMessage({
        type: 'error',
        message: 'Code parse error: ' + error.toString()
      }, '*');
    }
    
    // Main App component
    function App() {
      console.log('🎨 App component rendering...');
      try {
        // Merge props
        const componentProps = ${JSON.stringify(props)};
        console.log('📦 Component props:', componentProps);
        console.log('📦 PreviewComponent in scope:', typeof window.PreviewComponent);
        
        // Get component from window
        const PreviewComponent = window.PreviewComponent;
        
        if (!PreviewComponent) {
          throw new Error('PreviewComponent not found in window scope');
        }
        
        return (
          <ErrorBoundary>
            <div className="preview-container">
              <PreviewComponent {...componentProps} />
            </div>
          </ErrorBoundary>
        );
      } catch (error) {
        console.error('❌ App render error:', error);
        return (
          <div className="error-container">
            <h3>⚠️ Render Error</h3>
            <pre>{error.toString()}</pre>
          </div>
        );
      }
    }
    
    // Render with error handling
    console.log('🚀 Starting React render...');
    try {
      const rootElement = document.getElementById('root');
      console.log('📍 Root element:', rootElement);
      
      const root = ReactDOM.createRoot(rootElement);
      console.log('🌳 React root created:', root);
      
      root.render(<App />);
      console.log('✅ React render called successfully');
      
      setTimeout(() => {
        console.log('📄 Final DOM:', document.body.innerHTML.substring(0, 300));
        window.parent.postMessage({
          type: 'success',
          message: 'Preview rendered successfully'
        }, '*');
      }, 100);
    } catch (error) {
      console.error('❌ Fatal render error:', error);
      window.parent.postMessage({
        type: 'error',
        message: 'Fatal error: ' + error.toString()
      }, '*');
      document.getElementById('root').innerHTML = 
        '<div class="error-container"><h3>⚠️ Fatal Error</h3><pre>' + 
        error.toString() + '</pre></div>';
    }
  </script>
</body>
</html>
      `;

      return previewHTML;
    } catch (err) {
      console.error('Preview generation error:', err);
      setError(err.message);
      return null;
    }
  };

  // Update iframe content when component or props change
  useEffect(() => {
    if (!component) return;

    setIsLoading(true);
    setError(null);

    const timer = setTimeout(() => {
      const previewHTML = generatePreviewCode();
      
      if (previewHTML) {
        setPreviewContent(previewHTML);
        
        // Listen for iframe messages
        const handleIframeMessage = (event) => {
          console.log('📨 Message from iframe:', event.data);
          if (event.data.type === 'error') {
            setError(event.data.message);
            setIsLoading(false);
          } else if (event.data.type === 'success') {
            setIsLoading(false);
            setError(null);
          }
        };
        
        window.addEventListener('message', handleIframeMessage);
        
        // Check iframe after load
        setTimeout(() => {
          if (iframeRef.current) {
            try {
              const iframeDoc = iframeRef.current.contentWindow?.document;
              console.log('📄 Iframe document:', iframeDoc);
              console.log('📄 Iframe body:', iframeDoc?.body?.innerHTML?.substring(0, 200));
            } catch (err) {
              console.error('❌ Cannot access iframe:', err);
            }
          }
        }, 1000);
        
        return () => window.removeEventListener('message', handleIframeMessage);
      }
    }, 300); // Debounce updates

    return () => clearTimeout(timer);
  }, [component, props]);

  const handleRefresh = () => {
    setIsLoading(true);
    setError(null);
    
    setTimeout(() => {
      const previewHTML = generatePreviewCode();
      
      if (previewHTML) {
        setPreviewContent(previewHTML);
      }
      
      setIsLoading(false);
    }, 100);
  };

  const handleFullscreen = () => {
    if (iframeRef.current) {
      if (iframeRef.current.requestFullscreen) {
        iframeRef.current.requestFullscreen();
      }
    }
  };

  if (!component) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-50 dark:bg-gray-900">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <p className="text-sm">Select a component to preview</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full bg-gray-100 dark:bg-gray-900 flex flex-col">
      {/* Debug Info Bar */}
      {debugInfo && (
        <div className="px-4 py-2 bg-gray-800 text-white text-xs flex items-center gap-4 border-b border-gray-700">
          <span className="font-semibold">🔍 Debug:</span>
          <span>Type: <span className="text-blue-400">{debugInfo.componentType}</span></span>
          <span>Props: <span className="text-green-400">{debugInfo.propsCount}</span></span>
          <span>Code: <span className="text-yellow-400">{debugInfo.codeLength} chars</span></span>
          {debugInfo.hasErrors && <span className="text-red-400">⚠️ Errors</span>}
          {debugInfo.hasWarnings && <span className="text-orange-400">⚠️ Warnings</span>}
        </div>
      )}
      
      {/* Toolbar */}
      <div className="flex-shrink-0 flex items-center justify-end gap-2 p-4 z-10">
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          className="p-2 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors disabled:opacity-50"
          title="Refresh Preview"
        >
          <RefreshCw className={`w-4 h-4 text-gray-700 dark:text-gray-300 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
        <button
          onClick={handleFullscreen}
          className="p-2 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
          title="Fullscreen"
        >
          <Maximize2 className="w-4 h-4 text-gray-700 dark:text-gray-300" />
        </button>
      </div>

      {/* Preview Container */}
      <div className="flex-1 flex items-center justify-center p-4 overflow-auto">
        <div
          className="bg-white rounded-lg shadow-xl overflow-hidden transition-all duration-300"
          style={{
            width: currentSize.width,
            height: currentSize.height,
            maxWidth: '100%',
            maxHeight: '100%',
          }}
        >
          {error ? (
            <div className="flex items-center justify-center h-full p-8">
              <div className="text-center">
                <div className="text-red-500 font-semibold mb-2">Preview Error</div>
                <pre className="text-xs text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-4 rounded overflow-auto max-w-md">
                  {error}
                </pre>
              </div>
            </div>
          ) : (
            <iframe
              ref={iframeRef}
              title="Component Preview"
              className="w-full h-full border-0"
              srcDoc={previewContent}
              sandbox="allow-scripts allow-same-origin"
              style={{ background: 'white' }}
            />
          )}
        </div>
      </div>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-black bg-opacity-10 flex items-center justify-center z-20">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg px-4 py-3 flex items-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
            <span className="text-sm text-gray-700 dark:text-gray-300">Updating preview...</span>
          </div>
        </div>
      )}
    </div>
  );
}
