// src/pages/ai-generator/components/Landing.jsx
import { motion } from 'framer-motion';
import { ArrowUp, Plus } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';

const PHRASES = [
  'Generate production-ready React components, full apps, and prototypes just by describing what you need.',
  'Build a dashboard in seconds.',
  'Create a landing page with AI.',
  'Turn your ideas into code.',
  'Deploy full-stack apps instantly.',
];

export default function Landing({ onStart }) {
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false); // کنترل شفافیت
  const timerRef = useRef(null);

  // ====== TYPEWRITER LOGIC ======
  const [text, setText] = useState('');
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);

  useEffect(() => {
    const currentPhrase = PHRASES[phraseIndex % PHRASES.length];
    let timer;

    if (isWaiting) {
      timer = setTimeout(() => {
        setIsWaiting(false);
        setIsDeleting(true);
      }, 10000);
    } else if (isDeleting) {
      if (charIndex > 0) {
        timer = setTimeout(() => {
          setText(currentPhrase.substring(0, charIndex - 1));
          setCharIndex(charIndex - 1);
        }, 40);
      } else {
        setIsDeleting(false);
        setPhraseIndex((prev) => prev + 1);
        setCharIndex(0);
      }
    } else {
      if (charIndex < currentPhrase.length) {
        timer = setTimeout(() => {
          setText(currentPhrase.substring(0, charIndex + 1));
          setCharIndex(charIndex + 1);
        }, 70);
      } else {
        setIsWaiting(true);
      }
    }

    return () => clearTimeout(timer);
  }, [charIndex, isDeleting, isWaiting, phraseIndex]);

  // ====== REVEAL LOGIC (5 ثانیه بعد از لود یا هاور) ======
  useEffect(() => {
    timerRef.current = setTimeout(() => {
      setIsRevealed(true);
    }, 5000);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    if (!isRevealed) {
      setIsRevealed(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputValue.trim()) {
      onStart(inputValue.trim());
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex flex-col items-center justify-center h-[calc(100vh-4.5rem)] w-full overflow-hidden text-white px-4 bg-[#0a0a0f]"
    >
      
      {/* ====== BACKGROUND IMAGE ====== */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-[#0a0a0f]/20 z-10" />
        <img 
          src="/landing-wallpaper.png" 
          alt="Background" 
          className="w-full h-full object-cover "
        />
      </div>

      {/* ====== MAIN CONTENT ====== */}
      <div className="relative z-10 w-full max-w-3xl text-center flex flex-col items-center space-y-6">
        
        {/* تیتر اصلی (Deploy Runtime) */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-5xl md:text-7xl font-bold tracking-tight leading-tight"
        >
          Deploy <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Runtime</span>
        </motion.h1>

        {/* ====== INPUT (LOVABLE STYLE - NO HARD BORDERS) ====== */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4, type: "spring", stiffness: 100 }}
          className="relative w-full max-w-xl mx-auto"
        >
          {/* 
            لایه گرادینت برای شفافیت وسط (Reveal) 
            این لایه مشخص می‌کند که کدام قسمت از اینپوت دیده شود
          */}
          <div
            className={`absolute inset-0 rounded-full transition-opacity duration-1000 ease-in-out pointer-events-none
              ${isRevealed ? 'opacity-100' : 'opacity-0'}`}
            style={{
              background: 'linear-gradient(to right, #1C1C1C 0%, #1C1C1C 35%, transparent 35%, transparent 65%, #1C1C1C 65%, #1C1C1C 100%)',
            }}
          />

          {/* 
            لایه اصلی اینپوت با افکت شیشه‌ای (Glassmorphism)
            هیچ خط سخت (Border) در اینجا وجود ندارد. فقط سایه و تِه پشت کار.
          */}
          <form
            onSubmit={handleSubmit}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onMouseEnter={handleMouseEnter}
            className="relative z-10 flex items-center gap-2 p-2 rounded-full bg-transparent backdrop-blur-xl transition-all duration-300"
            style={{
              boxShadow: isFocused
                ? '0 0 0 2px rgba(168,85,247,0.35), 0 0 30px rgba(168,85,247,0.12)'
                : '0 25px 50px -12px rgba(0,0,0,0.5)',
            }}
          >
            {/* دکمه + */}
            <button
              type="button"
              className="p-2 rounded-full bg-[#2A2A2A] hover:bg-[#3A3A3A] text-white/60 hover:text-white transition-colors flex-shrink-0"
            >
              <Plus className="w-5 h-5" />
            </button>

            {/* اینپوت اصلی */}
            <div className="flex-1">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask Runtime to create a landing page for my..."
                style={{ outline: 'none', boxShadow: 'none', WebkitTapHighlightColor: 'transparent' }}
                className="w-full bg-transparent text-[15px] text-white placeholder:text-white/40 px-2 py-3"
              />
            </div>

            {/* کلمه "Build" - گزینه‌ای */}
            <button
              type="button"
              className="text-sm text-white/50 hover:text-white transition-colors flex-shrink-0 px-2 hidden sm:block"
            >
              Build
            </button>

            {/* دکمه ارسال (فلش بالا) */}
            <button
              type="submit"
              className="p-2 rounded-full bg-[#2A2A2A] hover:bg-[#3A3A3A] text-white/60 hover:text-white transition-colors flex-shrink-0"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
          </form>
        </motion.div>

        {/* ====== TYPEWRITER SUBTITLE ====== */}
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="text-[13px] text-white/40 max-w-xl mx-auto h-6 relative"
        >
          {text}
          <span className="inline-block w-[2px] h-4 bg-white/40 ml-1 animate-pulse align-middle" />
        </motion.div>

        {/* ====== VERSION BADGE در پایین ====== */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="pt-10 text-[11px] text-white/25 font-mono"
        >
          Enterprise AI · v3.2.1
        </motion.div>

      </div>
    </motion.div>
  );
}