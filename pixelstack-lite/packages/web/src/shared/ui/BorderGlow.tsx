'use client';

import { useRef, useCallback, useEffect } from 'react';

function parseHSL(hslStr) {
  const match = hslStr.match(/([\d.]+)\s*([\d.]+)%?\s*([\d.]+)%?/);
  if (!match) return { h: 40, s: 80, l: 80 };
  return { h: parseFloat(match[1]), s: parseFloat(match[2]), l: parseFloat(match[3]) };
}

function buildGlowVars(glowColor, intensity) {
  const { h, s, l } = parseHSL(glowColor);
  const base = `${h}deg ${s}% ${l}%`;
  const opacities = [100, 60, 50, 40, 30, 20, 10];
  const keys = ['', '-60', '-50', '-40', '-30', '-20', '-10'];
  const vars = {};
  for (let i = 0; i < opacities.length; i++) {
    vars[`--glow-color${keys[i]}`] = `hsl(${base} / ${Math.min(opacities[i] * intensity, 100)}%)`;
  }
  return vars;
}

const GP = ['80% 55%', '69% 34%', '8% 6%', '41% 38%', '86% 85%', '82% 18%', '51% 4%'];
const GK = ['--g1', '--g2', '--g3', '--g4', '--g5', '--g6', '--g7'];
const CM = [0, 1, 2, 0, 1, 2, 1];

function buildGradientVars(colors) {
  const vars = {};
  for (let i = 0; i < 7; i++) {
    const c = colors[Math.min(CM[i], colors.length - 1)];
    vars[GK[i]] = `radial-gradient(at ${GP[i]}, ${c} 0px, transparent 50%)`;
  }
  vars['--gbase'] = `linear-gradient(${colors[0]} 0 100%)`;
  return vars;
}

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function easeInCubic(x) { return x * x * x; }

function animateValue({ start = 0, end = 100, duration = 1000, delay = 0, ease = easeOutCubic, onUpdate, onEnd }) {
  const t0 = performance.now() + delay;
  function tick() {
    const elapsed = performance.now() - t0;
    const t = Math.min(elapsed / duration, 1);
    onUpdate(start + (end - start) * ease(t));
    if (t < 1) requestAnimationFrame(tick);
    else if (onEnd) onEnd();
  }
  setTimeout(() => requestAnimationFrame(tick), delay);
}

export default function BorderGlow({
  children,
  className = '',
  edgeSensitivity = 30,
  glowColor = '40 80 80',
  backgroundColor = '#120F17',
  borderRadius = 28,
  glowRadius = 40,
  glowIntensity = 1.0,
  coneSpread = 25,
  animated = false,
  colors = ['#c084fc', '#f472b6', '#38bdf8'],
  fillOpacity = 0.5,
}) {
  const cardRef = useRef(null);

  const getCenter = useCallback((el) => {
    const { width, height } = el.getBoundingClientRect();
    return [width / 2, height / 2];
  }, []);

  const getEdgeProximity = useCallback((el, x, y) => {
    const [cx, cy] = getCenter(el);
    const dx = x - cx;
    const dy = y - cy;
    let kx = Infinity, ky = Infinity;
    if (dx !== 0) kx = cx / Math.abs(dx);
    if (dy !== 0) ky = cy / Math.abs(dy);
    return Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
  }, [getCenter]);

  const getCursorAngle = useCallback((el, x, y) => {
    const [cx, cy] = getCenter(el);
    const dx = x - cx;
    const dy = y - cy;
    if (dx === 0 && dy === 0) return 0;
    let deg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    if (deg < 0) deg += 360;
    return deg;
  }, [getCenter]);

  const handlePointerMove = useCallback((e) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    card.style.setProperty('--edge-proximity', `${(getEdgeProximity(card, x, y) * 100).toFixed(3)}`);
    card.style.setProperty('--cursor-angle', `${getCursorAngle(card, x, y).toFixed(3)}deg`);
  }, [getEdgeProximity, getCursorAngle]);

  useEffect(() => {
    if (!animated || !cardRef.current) return;
    const card = cardRef.current;
    const s = 110, e = 465;
    card.classList.add('sweep-active');
    card.style.setProperty('--cursor-angle', `${s}deg`);
    animateValue({ duration: 500, onUpdate: v => card.style.setProperty('--edge-proximity', v) });
    animateValue({ ease: easeInCubic, duration: 1500, end: 50, onUpdate: v => {
      card.style.setProperty('--cursor-angle', `${(e - s) * (v / 100) + s}deg`);
    }});
    animateValue({ ease: easeOutCubic, delay: 1500, duration: 2250, start: 50, end: 100, onUpdate: v => {
      card.style.setProperty('--cursor-angle', `${(e - s) * (v / 100) + s}deg`);
    }});
    animateValue({ ease: easeInCubic, delay: 2500, duration: 1500, start: 100, end: 0,
      onUpdate: v => card.style.setProperty('--edge-proximity', v),
      onEnd: () => card.classList.remove('sweep-active'),
    });
  }, [animated]);

  const glowVars = buildGlowVars(glowColor, glowIntensity);

  return (
    <>
      <style>{`
        .bg-card{--ep:0;--ca:45deg;position:relative;border-radius:var(--br);isolation:isolate;transform:translate3d(0,0,.01px);display:grid;border:1px solid rgb(255 255 255/15%);background:var(--cbg,#120F17);overflow:visible;box-shadow:0 1px 2px rgba(0,0,0,.1),0 2px 4px rgba(0,0,0,.1),0 4px 8px rgba(0,0,0,.1),0 8px 16px rgba(0,0,0,.1),0 16px 32px rgba(0,0,0,.1),0 32px 64px rgba(0,0,0,.1)}
        .bg-card::before,.bg-card::after,.bg-card>.el{content:"";position:absolute;inset:0;border-radius:inherit;transition:opacity .25s ease-out;z-index:-1}
        .bg-card:not(:hover):not(.sweep-active)::before,.bg-card:not(:hover):not(.sweep-active)::after,.bg-card:not(:hover):not(.sweep-active)>.el{opacity:0;transition:opacity .75s ease-in-out}
        .bg-card::before{border:1px solid transparent;background:linear-gradient(var(--cbg,#120F17) 0 100%) padding-box,linear-gradient(rgb(255 255 255/0%) 0% 100%) border-box,var(--g1) border-box,var(--g2) border-box,var(--g3) border-box,var(--g4) border-box,var(--g5) border-box,var(--g6) border-box,var(--g7) border-box,var(--gbase) border-box;opacity:calc((var(--ep) - var(--cs))/100 - var(--cs)));mask-image:conic-gradient(from var(--ca) at center,black calc(var(--cs)*1%),transparent calc((var(--cs)+15)*1%),transparent calc((100-var(--cs)-15)*1%),black calc((100-var(--cs))*1%))}
        .bg-card::after{background:var(--g1) padding-box,var(--g2) padding-box,var(--g3) padding-box,var(--g4) padding-box,var(--g5) padding-box,var(--g6) padding-box,var(--g7) padding-box,var(--gbase) padding-box;mask-image:linear-gradient(to bottom,black,black),radial-gradient(ellipse at 50% 50%,black 40%,transparent 65%);mask-composite:subtract,add;opacity:calc(var(--fo,.5)*(var(--ep) - var(--cs))/(100-var(--cs)));mix-blend-mode:soft-light}
        .bg-card>.el{inset:calc(var(--gp)*-1);pointer-events:none;z-index:1;mask-image:conic-gradient(from var(--ca) at center,black 2.5%,transparent 10%,transparent 90%,black 97.5%);opacity:calc((var(--ep) - var(--es))/(100-var(--es)));mix-blend-mode:plus-lighter}
        .bg-card>.el::before{content:"";position:absolute;inset:var(--gp);border-radius:inherit;box-shadow:inset 0 0 0 1px var(--gc),inset 0 0 3px 0 var(--gc-50),inset 0 0 15px 0 var(--gc-30),inset 0 0 50px 2px var(--gc-10),0 0 3px 0 var(--gc-50),0 0 15px 0 var(--gc-30),0 0 50px 2px var(--gc-10)}
        .bg-inner{display:flex;flex-direction:column;position:relative;overflow:auto;z-index:1}
      `}</style>
      <div
        ref={cardRef}
        onPointerMove={handlePointerMove}
        className={`bg-card ${className}`}
        style={{
          '--cbg': backgroundColor,
          '--es': edgeSensitivity,
          '--cs': edgeSensitivity + 20,
          '--br': `${borderRadius}px`,
          '--gp': `${glowRadius}px`,
          '--cs': coneSpread,
          '--fo': fillOpacity,
          ...glowVars,
          ...buildGradientVars(colors),
        }}
      >
        <span className="el" />
        <div className="bg-inner">
          {children}
        </div>
      </div>
    </>
  );
}
