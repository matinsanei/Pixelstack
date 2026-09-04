import { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const GRID = 5;
const COLORS = ['#6366f1', '#8b5cf6', '#a78bfa', '#c4b5fd', '#818cf8'];

function Tile({ i, row, col }) {
  const color = COLORS[(row + col) % COLORS.length];
  const delay = (row + col) * 0.08;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, duration: 0.3, ease: 'easeOut' }}
      className="rounded-lg"
      style={{
        width: 28,
        height: 28,
        backgroundColor: color,
        opacity: 0.15 + ((row + col) / (GRID * 2)) * 0.85,
      }}
    />
  );
}

const SplashScreen = ({ onComplete }) => {
  const [exit, setExit] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setExit(true), 2200);
    return () => clearTimeout(timer);
  }, []);

  const tiles = useMemo(() => {
    const arr = [];
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        arr.push({ i: r * GRID + c, row: r, col: c });
      }
    }
    return arr;
  }, []);

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {!exit && (
        <motion.div
          key="splash"
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#05070c]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.6, ease: 'easeInOut' } }}
        >
          <div className="grid gap-2 mb-8" style={{ gridTemplateColumns: `repeat(${GRID}, 28px)` }}>
            {tiles.map((t) => (
              <Tile key={t.i} {...t} />
            ))}
          </div>

          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="text-3xl font-bold tracking-tight text-white mb-2"
          >
            ARTEMIS
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            transition={{ delay: 0.6, duration: 0.4 }}
            className="text-xs text-indigo-300/60 uppercase tracking-[0.25em]"
          >
            Visual Development Platform
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SplashScreen;
