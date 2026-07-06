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

/* Palette note: every tower is now a shade of slate/graphite — depth comes from
   layering (darker behind, lighter in front), not from hue. The one exception
   is the tallest center tower, the "keep," rendered in the same indigo as the
   headline accent. One accent, spent in one place. */

function Castle() {
  return (
    <div className="absolute bottom-[-20px] left-1/2 -translate-x-1/2 w-[1000px] h-[520px] pointer-events-none select-none scale-[0.5] sm:scale-[0.7] md:scale-100 origin-bottom">
      {/* ── BASE WALL ── */}
      <div className="absolute bottom-0 left-[80px] right-[80px] h-[130px] bg-gradient-to-t from-slate-700/55 to-slate-500/40 rounded-t-sm">
        {[...Array(20)].map((_, i) => (
          <div key={i} className="absolute -top-4 w-[16px] h-[14px] bg-slate-500/50" style={{ left: `${i * 5}%` }} />
        ))}
        {/* Big gate */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[60px] h-[80px] bg-[#050505] rounded-t-[30px] border-t-[3px] border-l-[3px] border-r-[3px] border-indigo-400/25" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[60px] h-[80px] rounded-t-[30px] border-t border-l border-r border-slate-300/10" />
        {/* Windows */}
        {[...Array(12)].map((_, i) => (
          <div key={i} className="absolute w-[14px] h-[20px] bg-[#050505] rounded-t-[7px] border border-slate-300/20" style={{ bottom: '45px', left: `${10 + i * 6.5}%` }} />
        ))}
      </div>

      {/* ── TOWER 1: LEFT (slate, medium) ── */}
      <div className="absolute bottom-[130px] left-[50px] w-[75px] h-[170px] bg-gradient-to-t from-slate-600/65 to-slate-400/45 rounded-t-sm">
        <div className="absolute -top-[38px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[50px] border-r-[50px] border-b-[38px] border-l-transparent border-r-transparent border-b-slate-500/70" />
        {/* Windows */}
        <div className="absolute top-[15px] left-1/2 -translate-x-1/2 w-[12px] h-[20px] bg-[#050505] rounded-t-[6px] border border-slate-300/20" />
        <div className="absolute top-[55px] left-1/2 -translate-x-1/2 w-[12px] h-[20px] bg-[#050505] rounded-t-[6px] border border-slate-300/20" />
        <div className="absolute top-[95px] left-1/2 -translate-x-1/2 w-[12px] h-[20px] bg-[#050505] rounded-t-[6px] border border-slate-300/20" />
        {/* Flag pole + flag */}
        <div className="absolute -top-[62px] left-1/2 w-[2px] h-[30px] bg-slate-300/50" />
        <div className="absolute -top-[62px] left-[calc(50%+2px)] w-[22px] h-[14px] bg-slate-300/70 rounded-r-full" />
      </div>

      {/* ── TOWER 2: CENTER-LEFT (slate, tall) ── */}
      <div className="absolute bottom-[130px] left-[200px] w-[65px] h-[230px] bg-gradient-to-t from-slate-700/60 to-slate-500/50 rounded-t-sm">
        <div className="absolute -top-[42px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[45px] border-r-[45px] border-b-[42px] border-l-transparent border-r-transparent border-b-slate-600/65" />
        {[...Array(5)].map((_, i) => (
          <div key={i} className="absolute w-[10px] h-[16px] bg-[#050505] rounded-t-[5px] border border-slate-300/20" style={{ top: `${18 + i * 42}px`, left: '50%', transform: 'translateX(-50%)' }} />
        ))}
        <div className="absolute -top-[72px] left-1/2 w-[2px] h-[35px] bg-slate-300/45" />
        <div className="absolute -top-[72px] left-[calc(50%+2px)] w-[24px] h-[14px] bg-slate-300/65 rounded-r-full" />
      </div>

      {/* ── TOWER 3: FAR-LEFT SHORT (light slate, small accent) ── */}
      <div className="absolute bottom-[130px] left-[130px] w-[45px] h-[100px] bg-gradient-to-t from-slate-500/55 to-slate-300/40 rounded-t-sm">
        <div className="absolute -top-[25px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[30px] border-r-[30px] border-b-[25px] border-l-transparent border-r-transparent border-b-slate-400/55" />
        <div className="absolute top-[20px] left-1/2 -translate-x-1/2 w-[8px] h-[14px] bg-[#050505] rounded-t-[4px]" />
        <div className="absolute -top-[45px] left-1/2 w-[2px] h-[24px] bg-slate-300/45" />
        <div className="absolute -top-[45px] left-[calc(50%+2px)] w-[18px] h-[10px] bg-slate-300/60 rounded-r-full" />
      </div>

      {/* ── TOWER 4: CENTER — THE KEEP (indigo, tallest, the one accent) ── */}
      <div className="absolute bottom-[130px] left-[380px] w-[80px] h-[290px] bg-gradient-to-t from-indigo-700/50 to-indigo-500/40 rounded-t-sm">
        <div className="absolute -top-[50px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[55px] border-r-[55px] border-b-[50px] border-l-transparent border-r-transparent border-b-indigo-600/60" />
        {[...Array(6)].map((_, i) => (
          <div key={i} className="absolute w-[13px] h-[20px] bg-[#050505] rounded-t-[7px] border border-indigo-300/25" style={{ top: `${20 + i * 42}px`, left: '50%', transform: 'translateX(-50%)' }} />
        ))}
        {/* Crown battlements */}
        {[...Array(6)].map((_, i) => (
          <div key={i} className="absolute -top-4 w-[12px] h-[12px] bg-indigo-500/45" style={{ left: `${10 + i * 14}%` }} />
        ))}
        <div className="absolute -top-[80px] left-1/2 w-[2px] h-[38px] bg-indigo-300/55" />
        <div className="absolute -top-[80px] left-[calc(50%+2px)] w-[26px] h-[16px] bg-indigo-300/80 rounded-r-full" />
      </div>

      {/* ── TOWER 5: CENTER-RIGHT (slate, tall) ── */}
      <div className="absolute bottom-[130px] right-[200px] w-[65px] h-[200px] bg-gradient-to-t from-slate-700/55 to-slate-500/45 rounded-t-sm">
        <div className="absolute -top-[40px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[44px] border-r-[44px] border-b-[40px] border-l-transparent border-r-transparent border-b-slate-600/55" />
        {[...Array(4)].map((_, i) => (
          <div key={i} className="absolute w-[10px] h-[16px] bg-[#050505] rounded-t-[5px] border border-slate-300/20" style={{ top: `${18 + i * 45}px`, left: '50%', transform: 'translateX(-50%)' }} />
        ))}
        <div className="absolute -top-[65px] left-1/2 w-[2px] h-[30px] bg-slate-300/45" />
        <div className="absolute -top-[65px] left-[calc(50%+2px)] w-[22px] h-[12px] bg-slate-300/65 rounded-r-full" />
      </div>

      {/* ── TOWER 6: FAR-RIGHT (slate, medium) ── */}
      <div className="absolute bottom-[130px] right-[50px] w-[70px] h-[160px] bg-gradient-to-t from-slate-600/60 to-slate-400/45 rounded-t-sm">
        <div className="absolute -top-[36px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[48px] border-r-[48px] border-b-[36px] border-l-transparent border-r-transparent border-b-slate-500/60" />
        <div className="absolute top-[18px] left-1/2 -translate-x-1/2 w-[11px] h-[18px] bg-[#050505] rounded-t-[6px] border border-slate-300/20" />
        <div className="absolute top-[55px] left-1/2 -translate-x-1/2 w-[11px] h-[18px] bg-[#050505] rounded-t-[6px] border border-slate-300/20" />
        <div className="absolute top-[92px] left-1/2 -translate-x-1/2 w-[11px] h-[18px] bg-[#050505] rounded-t-[6px] border border-slate-300/20" />
        <div className="absolute -top-[58px] left-1/2 w-[2px] h-[28px] bg-slate-300/45" />
        <div className="absolute -top-[58px] left-[calc(50%+2px)] w-[22px] h-[12px] bg-slate-300/60 rounded-r-full" />
      </div>

      {/* ── TOWER 7: SMALL RIGHT ACCENT (light slate) ── */}
      <div className="absolute bottom-[130px] right-[135px] w-[40px] h-[90px] bg-gradient-to-t from-slate-500/55 to-slate-300/40 rounded-t-sm">
        <div className="absolute -top-[22px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[28px] border-r-[28px] border-b-[22px] border-l-transparent border-r-transparent border-b-slate-400/55" />
        <div className="absolute top-[18px] left-1/2 -translate-x-1/2 w-[8px] h-[14px] bg-[#050505] rounded-t-[4px]" />
        <div className="absolute -top-[42px] left-1/2 w-[2px] h-[24px] bg-slate-300/45" />
        <div className="absolute -top-[42px] left-[calc(50%+2px)] w-[18px] h-[10px] bg-slate-300/60 rounded-r-full" />
      </div>

      {/* ── CONNECTING WALLS ── */}
      <div className="absolute bottom-[130px] left-[125px] w-[75px] h-[65px] bg-gradient-to-t from-slate-500/30 to-slate-400/20">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="absolute -top-3 w-[11px] h-[9px] bg-slate-400/25" style={{ left: `${i * 20}%` }} />
        ))}
      </div>
      <div className="absolute bottom-[130px] left-[265px] w-[115px] h-[55px] bg-gradient-to-t from-slate-500/25 to-slate-400/15">
        {[...Array(9)].map((_, i) => (
          <div key={i} className="absolute -top-3 w-[11px] h-[9px] bg-slate-400/20" style={{ left: `${i * 11}%` }} />
        ))}
      </div>
      <div className="absolute bottom-[130px] right-[270px] w-[110px] h-[55px] bg-gradient-to-t from-slate-500/25 to-slate-400/15">
        {[...Array(9)].map((_, i) => (
          <div key={i} className="absolute -top-3 w-[11px] h-[9px] bg-slate-400/20" style={{ left: `${i * 11}%` }} />
        ))}
      </div>
      <div className="absolute bottom-[130px] right-[120px] w-[65px] h-[60px] bg-gradient-to-t from-slate-500/25 to-slate-400/15">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="absolute -top-3 w-[11px] h-[9px] bg-slate-400/20" style={{ left: `${i * 25}%` }} />
        ))}
      </div>
    </div>
  );
}

export default function Landing({ onStart }) {
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const timerRef = useRef(null);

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
      className="relative flex flex-col items-center justify-center h-[calc(100vh-4.5rem)] w-full overflow-hidden text-white px-4 bg-[#050505]"
    >
      <Castle />

      <div className="relative z-10 w-full max-w-3xl text-center flex flex-col items-center space-y-6 px-4">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-4xl sm:text-5xl md:text-7xl font-bold tracking-tight leading-tight"
        >
          Deploy <span className="text-indigo-400">Runtime</span>
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4, type: "spring", stiffness: 100 }}
          className="relative w-full max-w-xl mx-auto"
        >
          <form
            onSubmit={handleSubmit}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            className="relative z-10 flex items-center gap-2 p-2 rounded-full border border-white/[0.08] bg-white/[0.03] transition-all duration-300"
          >
            <button
              type="button"
              className="p-2 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/50 hover:text-white transition-colors flex-shrink-0"
            >
              <Plus className="w-5 h-5" />
            </button>

            <div className="flex-1">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask Runtime to create a landing page for my..."
                style={{ outline: 'none', boxShadow: 'none', WebkitTapHighlightColor: 'transparent' }}
                className="w-full bg-transparent text-[15px] text-white placeholder:text-white/30 px-2 py-3"
              />
            </div>

            <button
              type="button"
              className="text-sm text-white/40 hover:text-white transition-colors flex-shrink-0 px-2 hidden sm:block"
            >
              Build
            </button>

            <button
              type="submit"
              className="p-2 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/50 hover:text-white transition-colors flex-shrink-0"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
          </form>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="text-[13px] text-white/30 max-w-xl mx-auto h-6 relative"
        >
          {text}
          <span className="inline-block w-[2px] h-4 bg-white/30 ml-1 animate-pulse align-middle" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="pt-10 text-[11px] text-white/20 font-mono"
        >
          Artemis AI
        </motion.div>
      </div>
    </motion.div>
  );
}