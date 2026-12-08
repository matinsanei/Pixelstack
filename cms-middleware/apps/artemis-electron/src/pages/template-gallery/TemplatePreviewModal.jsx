import React, { useState, useEffect } from 'react';
import { X, Download, Copy, Code, Eye, Smartphone, Tablet, Monitor } from 'lucide-react';
import { templateManager } from '@artemis/codegen/templates';

/**
 * Template Preview Modal
 * Shows full preview with device modes and code export
 */
const TemplatePreviewModal = ({ templateId, isOpen, onClose, onUseTemplate }) => {
  const [template, setTemplate] = useState(null);
  const [deviceMode, setDeviceMode] = useState('desktop');
  const [showCode, setShowCode] = useState(false);
  const [generatedCode, setGeneratedCode] = useState('');

  useEffect(() => {
    if (templateId && isOpen) {
      const tmpl = templateManager.getTemplate(templateId);
      setTemplate(tmpl);
      
      // Generate preview code
      const code = generatePreviewCode(tmpl);
      setGeneratedCode(code);
    }
  }, [templateId, isOpen]);

  if (!isOpen || !template) return null;

  const deviceSizes = {
    mobile: { width: '375px', height: '667px' },
    tablet: { width: '768px', height: '1024px' },
    desktop: { width: '100%', height: '100%' },
  };

  const handleUseTemplate = () => {
    if (onUseTemplate) {
      onUseTemplate(template);
    }
    onClose();
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(generatedCode);
    // Show toast notification
  };

  const handleDownload = () => {
    const blob = new Blob([generatedCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${template.id}.tsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="artemis-modal w-full h-full max-w-[95vw] max-h-[95vh] bg-[#101012] border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white">{template.name}</h2>
            <p className="text-sm text-white/60 mt-1">{template.description}</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Device Selector */}
            <div className="flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] rounded-lg p-1">
              <button
                onClick={() => setDeviceMode('mobile')}
                className={`p-2 rounded transition-colors ${
                  deviceMode === 'mobile'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/60 hover:text-white'
                }`}
                title="Mobile View"
              >
                <Smartphone size={18} />
              </button>
              <button
                onClick={() => setDeviceMode('tablet')}
                className={`p-2 rounded transition-colors ${
                  deviceMode === 'tablet'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/60 hover:text-white'
                }`}
                title="Tablet View"
              >
                <Tablet size={18} />
              </button>
              <button
                onClick={() => setDeviceMode('desktop')}
                className={`p-2 rounded transition-colors ${
                  deviceMode === 'desktop'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/60 hover:text-white'
                }`}
                title="Desktop View"
              >
                <Monitor size={18} />
              </button>
            </div>

            {/* View Toggle */}
            <div className="flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] rounded-lg p-1">
              <button
                onClick={() => setShowCode(false)}
                className={`p-2 rounded transition-colors ${
                  !showCode
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/60 hover:text-white'
                }`}
                title="Preview"
              >
                <Eye size={18} />
              </button>
              <button
                onClick={() => setShowCode(true)}
                className={`p-2 rounded transition-colors ${
                  showCode
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/60 hover:text-white'
                }`}
                title="Code"
              >
                <Code size={18} />
              </button>
            </div>

            {/* Actions */}
            <button
              onClick={handleCopyCode}
              className="p-2 text-white/60 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors"
              title="Copy Code"
            >
              <Copy size={20} />
            </button>
            <button
              onClick={handleDownload}
              className="p-2 text-white/60 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors"
              title="Download"
            >
              <Download size={20} />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-white/60 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {showCode ? (
            // Code View
            <div className="flex-1 overflow-auto bg-black p-6">
              <pre className="text-sm text-white/85 font-mono">
                <code>{generatedCode}</code>
              </pre>
            </div>
          ) : (
            // Preview
            <div className="flex-1 flex items-center justify-center bg-[#08080a] p-8">
              <div
                className="bg-[#141416] border border-white/10 rounded-lg shadow-2xl overflow-auto transition-all duration-300"
                style={
                  deviceMode === 'desktop'
                    ? { width: '100%', height: '100%' }
                    : {
                        width: deviceSizes[deviceMode].width,
                        height: deviceSizes[deviceMode].height,
                        maxWidth: '100%',
                        maxHeight: '100%',
                      }
                }
              >
                <TemplatePreview template={template} />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-white/[0.08] bg-white/[0.02]">
          <div className="flex items-center gap-2">
            {template.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 bg-white/[0.04] border border-white/10 text-white/70 rounded-full text-sm font-medium"
              >
                {tag}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-6 py-2 text-white/70 border border-white/10 hover:bg-white/[0.06] hover:text-white rounded-lg font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleUseTemplate}
              className="px-6 py-2 bg-white text-black rounded-lg hover:bg-white/90 font-medium transition-colors"
            >
              Use Template
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Template Preview Component
 * Renders the actual template structure
 */
const TemplatePreview = ({ template }) => {
  if (!template || !template.structure) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        <p>No preview available</p>
      </div>
    );
  }

  // Render template structure as HTML
  return (
    <div
      className="w-full h-full overflow-auto"
      dangerouslySetInnerHTML={{
        __html: renderTemplateNode(template.structure),
      }}
    />
  );
};

/**
 * Render template node to HTML
 */
function renderTemplateNode(node) {
  if (typeof node === 'string') {
    return node;
  }

  const { type, props = {}, children } = node;
  const { className = '', children: propsChildren, content, ...otherProps } = props;

  // Build attributes string
  const attrs = Object.entries(otherProps)
    .map(([key, value]) => `${key}="${value}"`)
    .join(' ');

  // Build children HTML
  let childrenHtml = '';
  if (children) {
    if (Array.isArray(children)) {
      childrenHtml = children.map(renderTemplateNode).join('');
    } else if (typeof children === 'string') {
      childrenHtml = children;
    }
  } else if (propsChildren) {
    childrenHtml = propsChildren;
  } else if (content) {
    childrenHtml = content;
  }

  // Map component types to HTML tags
  const tagMap = {
    container: 'div',
    text: 'span',
    button: 'button',
    link: 'a',
    image: 'img',
    input: 'input',
    section: 'section',
    header: 'header',
    footer: 'footer',
    nav: 'nav',
    aside: 'aside',
    main: 'main',
  };

  const tag = tagMap[type] || type;

  return `<${tag} class="${className}" ${attrs}>${childrenHtml}</${tag}>`;
}

/**
 * Generate preview code for template
 */
function generatePreviewCode(template) {
  if (!template) return '';

  return `import React from 'react';

/**
 * ${template.name}
 * ${template.description}
 * 
 * Generated by Artemis
 */
export default function ${template.id.replace(/-/g, '_')}() {
  return (
${generateComponentCode(template.structure, 2)}
  );
}`;
}

/**
 * Generate React component code from template node
 */
function generateComponentCode(node, indent = 0) {
  if (typeof node === 'string') {
    return ' '.repeat(indent) + node;
  }

  const { type, props = {}, children } = node;
  const indentStr = ' '.repeat(indent);

  // Map types to JSX elements
  const tagMap = {
    container: 'div',
    text: 'span',
    button: 'button',
    link: 'a',
    image: 'img',
    input: 'input',
  };

  const tag = tagMap[type] || type;

  // Build props string
  let propsStr = '';
  if (props.className) {
    propsStr += ` className="${props.className}"`;
  }
  Object.entries(props).forEach(([key, value]) => {
    if (key !== 'className' && key !== 'children' && key !== 'content') {
      propsStr += ` ${key}="${value}"`;
    }
  });

  // Build children
  let childrenCode = '';
  if (children) {
    if (Array.isArray(children)) {
      childrenCode = children
        .map((child) => generateComponentCode(child, indent + 2))
        .join('\n');
    } else if (typeof children === 'string') {
      childrenCode = children;
    }
  } else if (props.children) {
    childrenCode = props.children;
  } else if (props.content) {
    childrenCode = props.content;
  }

  if (childrenCode) {
    return `${indentStr}<${tag}${propsStr}>\n${childrenCode}\n${indentStr}</${tag}>`;
  } else {
    return `${indentStr}<${tag}${propsStr} />`;
  }
}

export default TemplatePreviewModal;
