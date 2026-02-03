import { useState, useEffect } from 'react';
import { Type, Palette, Layout, Hash } from 'lucide-react';

interface StyleInspectorProps {
  selectedElement: {
    id: string;
    tag: string;
    text: string;
    classes: string[];
    attributes: Record<string, string>;
    computedStyles?: Record<string, string>;
  } | null;
  onUpdateStyle: (id: string, property: string, value: string) => void;
  onUpdateText: (id: string, text: string) => void;
  onUpdateClasses: (id: string, classes: string[]) => void;
}

const StyleInspector = ({ 
  selectedElement, 
  onUpdateStyle, 
  onUpdateText, 
  onUpdateClasses 
}: StyleInspectorProps) => {
  const [localText, setLocalText] = useState('');
  const [localClasses, setLocalClasses] = useState('');

  // Sync state when selection changes
  useEffect(() => {
    if (selectedElement) {
      setLocalText(selectedElement.text || '');
      setLocalClasses(selectedElement.classes.join(' '));
    }
  }, [selectedElement]);

  if (!selectedElement) {
    return (
      <div className="p-4 text-center text-gray-500 text-sm">
        Select an element to edit styles
      </div>
    );
  }

  const handleClassChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setLocalClasses(newVal);
    onUpdateClasses(selectedElement.id, newVal.split(' ').filter(Boolean));
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 text-white">
      <div className="p-3 bg-gray-800 border-b border-gray-700 font-medium flex items-center gap-2">
        <span className="text-blue-400 font-mono text-sm">
          &lt;{selectedElement.tag}&gt;
        </span>
        <span className="text-xs text-gray-500 truncate flex-1">
          #{selectedElement.id}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* Text Content */}
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-gray-400 uppercase">
            <Type className="w-3 h-3" />
            Content
          </label>
          <input
            type="text"
            value={localText}
            onChange={(e) => {
              setLocalText(e.target.value);
              onUpdateText(selectedElement.id, e.target.value);
            }}
            className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm focus:border-blue-500 outline-none transition-colors"
            placeholder="Inner Text"
          />
        </div>

        {/* CSS Classes */}
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-gray-400 uppercase">
            <Hash className="w-3 h-3" />
            Classes (Tailwind)
          </label>
          <input
            type="text"
            value={localClasses}
            onChange={handleClassChange}
            className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm font-mono text-green-400 focus:border-blue-500 outline-none transition-colors"
            placeholder="flex bg-red-500..."
          />
        </div>

        {/* Styles */}
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-gray-400 uppercase">
            <Palette className="w-3 h-3" />
            Visual Styles
          </label>
          
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-xs text-gray-500 mb-1 block">Color</span>
              <div className="flex items-center gap-2 bg-gray-800 border border-gray-700 rounded px-2 py-1">
                <div 
                  className="w-4 h-4 rounded border border-gray-600"
                  style={{ backgroundColor: selectedElement.computedStyles?.color || 'transparent' }} 
                />
                <input
                  type="text"
                  placeholder="inherit"
                  className="w-full bg-transparent text-xs outline-none"
                  onChange={(e) => onUpdateStyle(selectedElement.id, 'color', e.target.value)}
                />
              </div>
            </div>

            <div>
              <span className="text-xs text-gray-500 mb-1 block">Background</span>
              <div className="flex items-center gap-2 bg-gray-800 border border-gray-700 rounded px-2 py-1">
                <div 
                  className="w-4 h-4 rounded border border-gray-600"
                  style={{ backgroundColor: selectedElement.computedStyles?.backgroundColor || 'transparent' }} 
                />
                <input
                  type="text"
                  placeholder="inherit"
                  className="w-full bg-transparent text-xs outline-none"
                  onChange={(e) => onUpdateStyle(selectedElement.id, 'backgroundColor', e.target.value)}
                />
              </div>
            </div>
            
             <div>
              <span className="text-xs text-gray-500 mb-1 block">Font Size</span>
               <input
                  type="text"
                  placeholder="16px"
                  className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs outline-none focus:border-blue-500"
                  onChange={(e) => onUpdateStyle(selectedElement.id, 'fontSize', e.target.value)}
                />
            </div>
            
             <div>
              <span className="text-xs text-gray-500 mb-1 block">Display</span>
               <input
                  type="text"
                  placeholder="block"
                  className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs outline-none focus:border-blue-500"
                  onChange={(e) => onUpdateStyle(selectedElement.id, 'display', e.target.value)}
                />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default StyleInspector;
