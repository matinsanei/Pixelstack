// src/pages/ai-generator/components/DrawingModal.jsx
import React, { useRef, useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { motion } from 'framer-motion';
import {
  X, Upload, Trash2, Pencil, Highlighter, Eraser, Square,
  Circle, Minus, ArrowRight, Type, Undo2, Redo2, Search
} from 'lucide-react';
import { getStroke } from 'perfect-freehand';

// ------------------------------------------------------------------
// ابعاد بوم
// ------------------------------------------------------------------
const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 700;

// رنگ‌های پیش‌فرض
const PRESET_COLORS = [
  '#000000', '#a855f7', '#3b82f6', '#10b981', '#f59e0b',
  '#ef4444', '#ec4899', '#6366f1', '#14b8a6', '#f97316',
  '#8b5cf6', '#ffffff'
];

// تابع کمکی برای رسم یک المان با Canvas 2D
const drawElement = (ctx, el, highlight = false) => {
  ctx.save();
  ctx.strokeStyle = el.type === 'eraser' ? '#ffffff' : el.color;
  ctx.fillStyle = el.type === 'text' ? '#000000' : el.color;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (el.type === 'text') {
    ctx.font = `${el.strokeWidth * 4}px sans-serif`;
    ctx.fillText(el.text, el.x, el.y);
    if (highlight) {
      const metrics = ctx.measureText(el.text);
      ctx.strokeStyle = '#ff0';
      ctx.lineWidth = 2;
      ctx.strokeRect(el.x - 2, el.y - metrics.actualBoundingBoxAscent - 2, metrics.width + 4, metrics.actualBoundingBoxAscent + 4);
    }
  } else if (el.type === 'pen' || el.type === 'marker' || el.type === 'highlighter' || el.type === 'eraser') {
    // استفاده از perfect-freehand برای خطوط روان
    if (el.points && el.points.length > 1) {
      const outlinePoints = getStroke(
        el.points.map(p => [p.x, p.y, 0.5]),
        {
          size: el.type === 'highlighter' ? el.strokeWidth + 6 : el.type === 'marker' ? el.strokeWidth + 3 : el.strokeWidth,
          thinning: 0.5,
          smoothing: 0.5,
          streamline: 0.5,
        }
      );
      if (outlinePoints.length > 1) {
        ctx.globalAlpha = el.type === 'highlighter' ? 0.4 : el.type === 'marker' ? 0.7 : 1;
        ctx.beginPath();
        ctx.moveTo(outlinePoints[0][0], outlinePoints[0][1]);
        for (let i = 1; i < outlinePoints.length; i++) {
          ctx.lineTo(outlinePoints[i][0], outlinePoints[i][1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  } else if (el.type === 'rectangle') {
    ctx.beginPath();
    ctx.rect(el.x, el.y, el.width, el.height);
    ctx.stroke();
  } else if (el.type === 'circle') {
    ctx.beginPath();
    ctx.ellipse(el.x + el.width / 2, el.y + el.height / 2, Math.abs(el.width / 2), Math.abs(el.height / 2), 0, 0, 2 * Math.PI);
    ctx.stroke();
  } else if (el.type === 'line') {
    ctx.beginPath();
    ctx.moveTo(el.x, el.y);
    ctx.lineTo(el.x + el.width, el.y + el.height);
    ctx.stroke();
  } else if (el.type === 'arrow') {
    const angle = Math.atan2(el.height, el.width);
    const headlen = 15;
    ctx.beginPath();
    ctx.moveTo(el.x, el.y);
    ctx.lineTo(el.x + el.width, el.y + el.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(el.x + el.width, el.y + el.height);
    ctx.lineTo(el.x + el.width - headlen * Math.cos(angle - Math.PI / 6), el.y + el.height - headlen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(el.x + el.width - headlen * Math.cos(angle + Math.PI / 6), el.y + el.height - headlen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};

// ------------------------------------------------------------------
// کامپوننت اصلی
// ------------------------------------------------------------------
export default function DrawingModal({ isOpen, onClose, onSave }) {
  const canvasRef = useRef(null);
  const elementsRef = useRef([]);            // تمام المان‌های ذخیره‌شده
  const drawingRef = useRef(null);           // المان در حال ترسیم
  const historyRef = useRef([]);             // تاریخچه برای Undo
  const redoStackRef = useRef([]);           // پشته Redo
  const rafIdRef = useRef(null);            // شناسه requestAnimationFrame
  const needsRedrawRef = useRef(false);     // آیا رندر درخواست شده است؟

  // State فقط برای UI (تأثیری در بازترسیم بوم ندارند)
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState('#a855f7');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [textInput, setTextInput] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedTextIds, setHighlightedTextIds] = useState([]);
  const [isExporting, setIsExporting] = useState(false);
  const [historyLength, setHistoryLength] = useState(0);  // فقط برای فعال/غیرفعال کردن دکمه Undo
  const [redoLength, setRedoLength] = useState(0);

  // ------------------------------------------------------------------
  // بازترسیم کامل بوم (فقط با requestAnimationFrame)
  // ------------------------------------------------------------------
  const scheduleRedraw = useCallback(() => {
    if (!needsRedrawRef.current) {
      needsRedrawRef.current = true;
      rafIdRef.current = requestAnimationFrame(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // پس‌زمینه سفید
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // رسم تمام المان‌های ذخیره‌شده
        elementsRef.current.forEach(el => drawElement(ctx, el, highlightedTextIds.includes(el.id)));
        // رسم المان در حال ترسیم (اگر وجود دارد)
        if (drawingRef.current) {
          drawElement(ctx, drawingRef.current, false);
        }
        needsRedrawRef.current = false;
        rafIdRef.current = null;
      });
    }
  }, [highlightedTextIds]);

  // پاک‌سازی RAF در خروج
  useEffect(() => {
    return () => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    };
  }, []);

  // هر بار که highlightedTextIds تغییر کرد، بوم را دوباره رسم کن
  useLayoutEffect(() => {
    scheduleRedraw();
  }, [highlightedTextIds, scheduleRedraw]);

  // ------------------------------------------------------------------
  // رویدادهای ماوس
  // ------------------------------------------------------------------
  const handleMouseDown = useCallback((e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (tool === 'text') {
      setTextInput({ x, y, text: '' });
      return;
    }

    const newElement = {
      id: Date.now().toString(),
      type: tool,
      color: tool === 'eraser' ? '#ffffff' : color,
      strokeWidth: tool === 'highlighter' ? strokeWidth + 6 : tool === 'marker' ? strokeWidth + 3 : strokeWidth,
      points: (tool === 'pen' || tool === 'highlighter' || tool === 'marker' || tool === 'eraser') ? [{ x, y }] : null,
      x,
      y,
      width: 0,
      height: 0,
    };
    drawingRef.current = newElement;
    scheduleRedraw();
  }, [tool, color, strokeWidth, scheduleRedraw]);

  const handleMouseMove = useCallback((e) => {
    if (!drawingRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const el = drawingRef.current;
    if (el.type === 'pen' || el.type === 'highlighter' || el.type === 'marker' || el.type === 'eraser') {
      el.points = [...el.points, { x, y }];
    } else {
      el.width = x - el.x;
      el.height = y - el.y;
    }
    scheduleRedraw();
  }, [scheduleRedraw]);

  const handleMouseUp = useCallback(() => {
    if (!drawingRef.current) return;
    // ذخیره المان تکمیل‌شده
    const finishedElement = { ...drawingRef.current };
    elementsRef.current = [...elementsRef.current, finishedElement];
    // افزودن به تاریخچه
    historyRef.current = [...historyRef.current, elementsRef.current];
    redoStackRef.current = [];
    drawingRef.current = null;
    // به‌روزرسانی state برای UI
    setHistoryLength(historyRef.current.length);
    setRedoLength(0);
    scheduleRedraw();
  }, [scheduleRedraw]);

  // ------------------------------------------------------------------
  // ابزار متن
  // ------------------------------------------------------------------
  const handleTextSubmit = useCallback((e) => {
    e?.preventDefault();
    if (!textInput || !textInput.text.trim()) {
      setTextInput(null);
      return;
    }
    const newText = {
      id: Date.now().toString(),
      type: 'text',
      text: textInput.text,
      x: textInput.x,
      y: textInput.y,
      color,
      strokeWidth: Math.max(1, strokeWidth),
    };
    elementsRef.current = [...elementsRef.current, newText];
    historyRef.current = [...historyRef.current, elementsRef.current];
    redoStackRef.current = [];
    setTextInput(null);
    setHistoryLength(historyRef.current.length);
    setRedoLength(0);
    scheduleRedraw();
  }, [textInput, color, strokeWidth, scheduleRedraw]);

  // ------------------------------------------------------------------
  // Undo / Redo
  // ------------------------------------------------------------------
  const undo = useCallback(() => {
    if (historyRef.current.length === 0) return;
    const previous = historyRef.current[historyRef.current.length - 1];
    redoStackRef.current = [...redoStackRef.current, elementsRef.current];
    elementsRef.current = previous;
    historyRef.current = historyRef.current.slice(0, -1);
    setHistoryLength(historyRef.current.length);
    setRedoLength(redoStackRef.current.length);
    scheduleRedraw();
  }, [scheduleRedraw]);

  const redo = useCallback(() => {
    if (redoStackRef.current.length === 0) return;
    const next = redoStackRef.current[redoStackRef.current.length - 1];
    historyRef.current = [...historyRef.current, elementsRef.current];
    elementsRef.current = next;
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    setHistoryLength(historyRef.current.length);
    setRedoLength(redoStackRef.current.length);
    scheduleRedraw();
  }, [scheduleRedraw]);

  // ------------------------------------------------------------------
  // پاک کردن کل بوم
  // ------------------------------------------------------------------
  const clearAll = useCallback(() => {
    elementsRef.current = [];
    historyRef.current = [];
    redoStackRef.current = [];
    drawingRef.current = null;
    setHistoryLength(0);
    setRedoLength(0);
    scheduleRedraw();
  }, [scheduleRedraw]);

  // ------------------------------------------------------------------
  // جستجوی متن
  // ------------------------------------------------------------------
  const handleSearch = useCallback((term) => {
    setSearchTerm(term);
    if (!term.trim()) {
      setHighlightedTextIds([]);
      return;
    }
    const matches = elementsRef.current
      .filter(el => el.type === 'text' && el.text.toLowerCase().includes(term.toLowerCase()))
      .map(el => el.id);
    setHighlightedTextIds(matches);
  }, []);

  // ------------------------------------------------------------------
  // خروجی PNG
  // ------------------------------------------------------------------
  const handleExport = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setIsExporting(true);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      onSave(dataUrl);
      onClose();
    } catch (e) {
      console.error('Export failed', e);
    } finally {
      setIsExporting(false);
    }
  }, [onSave, onClose]);

  // ------------------------------------------------------------------
  // میانبرهای صفحه‌کلید
  // ------------------------------------------------------------------
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.key === 'z') { e.preventDefault(); undo(); }
      if (e.ctrlKey && e.key === 'y') { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  // ------------------------------------------------------------------
  // UI مودال
  // ------------------------------------------------------------------
  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-[#0a0a0a] border border-purple-500/30 rounded-2xl shadow-2xl overflow-hidden"
           style={{ width: CANVAS_WIDTH + 40, height: CANVAS_HEIGHT + 80 }}
      >
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-purple-500/20 bg-white/[0.02] backdrop-blur-xl">
          {[
            { id: 'pen', icon: Pencil, label: 'Pen' },
            { id: 'marker', icon: Pencil, label: 'Marker' },
            { id: 'highlighter', icon: Highlighter, label: 'Highlighter' },
            { id: 'eraser', icon: Eraser, label: 'Eraser' },
            { id: 'rectangle', icon: Square, label: 'Rectangle' },
            { id: 'circle', icon: Circle, label: 'Circle' },
            { id: 'line', icon: Minus, label: 'Line' },
            { id: 'arrow', icon: ArrowRight, label: 'Arrow' },
            { id: 'text', icon: Type, label: 'Text' },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setTool(t.id)}
              className={`p-2 rounded-lg transition-colors ${
                tool === t.id ? 'bg-purple-500/20 text-purple-400' : 'text-white/60 hover:text-white/90 hover:bg-white/10'
              }`}
              title={t.label}
            >
              <t.icon className="w-4 h-4" />
            </button>
          ))}
          <div className="w-px h-6 bg-white/10 mx-1" />
          {/* انتخاب رنگ */}
          <div className="flex items-center gap-1">
            {PRESET_COLORS.map((c) => (
              <div
                key={c}
                onClick={() => setColor(c)}
                className="w-5 h-5 rounded-full border-2 cursor-pointer transition-transform hover:scale-110"
                style={{ backgroundColor: c, borderColor: color === c ? '#fff' : 'transparent' }}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-5 h-5 rounded-full cursor-pointer border-0 p-0 bg-transparent"
              title="Custom color"
            />
          </div>
          <div className="w-px h-6 bg-white/10 mx-1" />
          {/* ضخامت قلم */}
          <input
            type="range"
            min="1"
            max="20"
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(parseInt(e.target.value))}
            className="w-20"
          />
          <div className="w-px h-6 bg-white/10 mx-1" />
          {/* جستجو */}
          <div className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search text..."
              className="pl-7 pr-2 py-1 text-sm bg-white/5 border border-white/10 rounded text-white placeholder:text-white/30 w-32"
            />
            <Search className="w-3 h-3 absolute left-2 top-2.5 text-white/50" />
          </div>
          <div className="flex-1" />
          {/* Undo/Redo */}
          <button onClick={undo} disabled={historyLength === 0} className="p-2 rounded-lg text-white/60 hover:text-white/90 hover:bg-white/10 disabled:opacity-30" title="Undo"><Undo2 className="w-4 h-4" /></button>
          <button onClick={redo} disabled={redoLength === 0} className="p-2 rounded-lg text-white/60 hover:text-white/90 hover:bg-white/10 disabled:opacity-30" title="Redo"><Redo2 className="w-4 h-4" /></button>
          <div className="w-px h-6 bg-white/10 mx-1" />
          <button onClick={clearAll} className="p-2 rounded-lg text-white/60 hover:text-white/90 hover:bg-white/10" title="Clear"><Trash2 className="w-4 h-4" /></button>
          <button
            onClick={handleExport}
            disabled={isExporting}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:shadow-lg hover:shadow-purple-500/20 transition-all disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            {isExporting ? 'Exporting...' : 'Send to AI'}
          </button>
          <button onClick={onClose} className="p-2 rounded-lg text-white/60 hover:text-white/90 hover:bg-white/10"><X className="w-5 h-5" /></button>
        </div>

        {/* بوم نقاشی */}
        <div className="relative">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className="cursor-crosshair block"
          />
          {textInput && (
            <form
              onSubmit={handleTextSubmit}
              className="absolute bg-black/80 border border-purple-500/30 rounded p-2"
              style={{ left: textInput.x + 10, top: textInput.y }}
            >
              <input
                type="text"
                autoFocus
                value={textInput.text}
                onChange={(e) => setTextInput(prev => ({ ...prev, text: e.target.value }))}
                onBlur={handleTextSubmit}
                className="bg-transparent text-white border-b border-white/30 outline-none px-1"
                placeholder="Enter text"
              />
            </form>
          )}
        </div>
      </div>
    </motion.div>
  );
}