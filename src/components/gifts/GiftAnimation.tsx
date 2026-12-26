'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { RotateCcw, SkipForward } from 'lucide-react';
import {
  getGiftAnimation,
  getGiftPalette,
  type GiftAnimationStyle,
  type GiftPaletteId,
} from '@/lib/giftAnimations';

export interface GiftAnimationProps {
  style?: GiftAnimationStyle | string | null;
  message?: string;
  recipientName?: string;
  senderName?: string;
  palette?: GiftPaletteId | string | null;
  showControls?: boolean;
  className?: string;
  onComplete?: () => void;
}

const CODE_CHARS = ['0', '1', '<3', '{ }', 'love', '++', 'rose', '01'];
const STARS = [
  [18, 24], [30, 14], [43, 20], [56, 13], [70, 22], [82, 34],
  [76, 52], [63, 68], [50, 80], [37, 68], [24, 52], [15, 38],
] as const;
const PETALS = Array.from({ length: 28 }, (_, index) => ({
  left: (index * 37) % 100,
  delay: (index % 9) * 0.22,
  duration: 2.8 + (index % 5) * 0.35,
  size: 10 + (index % 4) * 4,
  drift: index % 2 === 0 ? 34 : -30,
}));

function DigitalRose({ finished, reduced }: { finished: boolean; reduced: boolean }) {
  return (
    <div className='absolute inset-0 overflow-hidden' style={{ background: 'radial-gradient(circle at 50% 34%, #173d28 0%, #07130d 52%, #020604 100%)' }}>
      {!reduced && CODE_CHARS.map((char, index) => (
        <motion.span
          key={`${char}-${index}`}
          className="absolute font-mono text-xs font-bold text-emerald-300/70"
          style={{ left: `${8 + index * 12}%`, textShadow: '0 0 12px #34d399' }}
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: [0, 120, 250], opacity: [0, 1, 0] }}
          transition={{ duration: 2.6, delay: index * 0.18, repeat: finished ? 0 : Infinity }}
        >
          {char}
        </motion.span>
      ))}
      <motion.svg viewBox='0 0 320 360' className='absolute inset-0 mx-auto h-full' role='img' aria-label='A glowing digital rose' animate={{ rotate: reduced ? 0 : [0, 0.8, 0, -0.8, 0] }} transition={{ duration: 7, repeat: reduced ? 0 : Infinity, ease: 'easeInOut' }} style={{ transformOrigin: '50% 94%' }}>
        <defs>
          <radialGradient id='rosePetalOuter' cx='50%' cy='8%' r='92%'>
            <stop offset='0%' stopColor='#ffe4e6' />
            <stop offset='28%' stopColor='#fb7185' />
            <stop offset='64%' stopColor='#e11d48' />
            <stop offset='100%' stopColor='#881337' />
          </radialGradient>
          <radialGradient id='rosePetalInner' cx='50%' cy='10%' r='90%'>
            <stop offset='0%' stopColor='#fff1f2' />
            <stop offset='34%' stopColor='#fda4af' />
            <stop offset='70%' stopColor='#f43f5e' />
            <stop offset='100%' stopColor='#9f1239' />
          </radialGradient>
          <radialGradient id='roseCenter' cx='42%' cy='34%' r='78%'>
            <stop offset='0%' stopColor='#fb7185' />
            <stop offset='55%' stopColor='#be123c' />
            <stop offset='100%' stopColor='#4c0519' />
          </radialGradient>
          <radialGradient id='roseHalo' cx='50%' cy='50%' r='50%'>
            <stop offset='0%' stopColor='#f43f5e' stopOpacity='0.52' />
            <stop offset='58%' stopColor='#e11d48' stopOpacity='0.18' />
            <stop offset='100%' stopColor='#e11d48' stopOpacity='0' />
          </radialGradient>
          <linearGradient id='roseStem' x1='0%' y1='0%' x2='100%' y2='0%'>
            <stop offset='0%' stopColor='#14532d' />
            <stop offset='45%' stopColor='#4ade80' />
            <stop offset='100%' stopColor='#166534' />
          </linearGradient>
          <linearGradient id='roseLeaf' x1='0%' y1='0%' x2='100%' y2='100%'>
            <stop offset='0%' stopColor='#86efac' />
            <stop offset='48%' stopColor='#22c55e' />
            <stop offset='100%' stopColor='#14532d' />
          </linearGradient>
          <linearGradient id='roseLeafDark' x1='0%' y1='0%' x2='100%' y2='100%'>
            <stop offset='0%' stopColor='#4ade80' />
            <stop offset='52%' stopColor='#16a34a' />
            <stop offset='100%' stopColor='#052e16' />
          </linearGradient>
          <filter id='roseGlow' x='-45%' y='-45%' width='190%' height='190%'>
            <feGaussianBlur stdDeviation='5' result='blur' />
            <feMerge>
              <feMergeNode in='blur' />
              <feMergeNode in='SourceGraphic' />
            </feMerge>
          </filter>
        </defs>
        <motion.ellipse cx='160' cy='132' rx='122' ry='108' fill='url(#roseHalo)' initial={{ opacity: 0, scale: reduced ? 1 : 0.72 }} animate={{ opacity: 0.95, scale: 1 }} transition={{ delay: reduced ? 0 : 1.85, duration: reduced ? 0 : 1.2 }} style={{ transformOrigin: '160px 132px' }} />
        <motion.path d='M164 340 C158 287 170 240 164 192' fill='none' stroke='#052e16' strokeWidth='10' strokeLinecap='round' opacity='0.55' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 1.5, delay: reduced ? 0 : 0.7 }} />
        <motion.path d='M160 338 C154 285 166 238 160 190' fill='none' stroke='url(#roseStem)' strokeWidth='8' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 1.5, delay: reduced ? 0 : 0.7 }} style={{ filter: 'drop-shadow(0 0 7px rgba(74,222,128,.55))' }} />
        <motion.path d='M157 336 C152 286 162 240 157 194' fill='none' stroke='#bbf7d0' strokeWidth='2' strokeLinecap='round' opacity='0.65' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 1.5, delay: reduced ? 0 : 0.85 }} />
        <motion.path d='M160 275 C118 248 94 256 80 286 C110 304 142 300 160 275Z' fill='url(#roseLeaf)' stroke='rgba(187,247,208,.4)' strokeWidth='1.5' initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 1.6, type: 'spring', stiffness: 95, damping: 13 }} style={{ transformOrigin: '160px 275px', filter: 'drop-shadow(0 8px 12px rgba(22,163,74,.35))' }} />
        <motion.path d='M158 273 C136 264 112 270 88 284' fill='none' stroke='rgba(220,252,231,.72)' strokeWidth='2' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 1.85, duration: reduced ? 0 : 0.55 }} />
        <motion.path d='M162 245 C204 216 228 226 240 256 C208 276 178 270 162 245Z' fill='url(#roseLeafDark)' stroke='rgba(187,247,208,.35)' strokeWidth='1.5' initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 1.85, type: 'spring', stiffness: 95, damping: 13 }} style={{ transformOrigin: '162px 245px', filter: 'drop-shadow(0 8px 12px rgba(22,163,74,.32))' }} />
        <motion.path d='M164 243 C188 232 212 238 234 254' fill='none' stroke='rgba(220,252,231,.62)' strokeWidth='2' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 2.08, duration: reduced ? 0 : 0.55 }} />
        {[-56, -28, 0, 28, 56].map((rotate, index) => (
          <motion.path key={`sepal-${rotate}`} d='M160 188 C145 166 147 144 160 128 C173 144 175 166 160 188Z' fill='url(#roseLeafDark)' stroke='rgba(187,247,208,.3)' strokeWidth='1.2' initial={{ scale: reduced ? 1 : 0, rotate, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, rotate, opacity: 1 }} transition={{ delay: reduced ? 0 : 1.95 + index * 0.07, type: 'spring', stiffness: 100, damping: 14 }} style={{ transformOrigin: '160px 188px' }} />
        ))}
        {[-72, -48, -24, 0, 24, 48, 72].map((rotate, index) => (
          <motion.path key={`outer-petal-${rotate}`} d='M160 186 C116 170 102 118 126 80 C138 60 151 52 160 52 C169 52 182 60 194 80 C218 118 204 170 160 186Z' fill='url(#rosePetalOuter)' stroke='rgba(255,228,230,.48)' strokeWidth='1.5' opacity='0.97' initial={{ scale: reduced ? 1 : 0, rotate, opacity: reduced ? 0.97 : 0 }} animate={{ scale: 1, rotate, opacity: 0.97 }} transition={{ delay: reduced ? 0 : 2.05 + Math.abs(index - 3) * 0.1, type: 'spring', stiffness: 88, damping: 13 }} style={{ transformOrigin: '160px 186px', filter: 'drop-shadow(0 0 16px rgba(244,63,94,.72))' }} />
        ))}
        {[-46, -23, 0, 23, 46].map((rotate, index) => (
          <motion.path key={`inner-petal-${rotate}`} d='M160 178 C131 163 123 123 140 97 C148 83 154 76 160 76 C166 76 172 83 180 97 C197 123 189 163 160 178Z' fill='url(#rosePetalInner)' stroke='rgba(255,241,242,.58)' strokeWidth='1.4' opacity='0.96' initial={{ scale: reduced ? 1 : 0, rotate, opacity: reduced ? 0.96 : 0 }} animate={{ scale: 1, rotate, opacity: 0.96 }} transition={{ delay: reduced ? 0 : 2.5 + Math.abs(index - 2) * 0.1, type: 'spring', stiffness: 92, damping: 13 }} style={{ transformOrigin: '160px 178px', filter: 'drop-shadow(0 5px 12px rgba(159,18,57,.42))' }} />
        ))}
        {[-48, -24, 0, 24, 48].map((rotate, index) => (
          <motion.path key={`petal-shine-${rotate}`} d='M160 70 C143 91 138 124 150 154' fill='none' stroke='rgba(255,241,242,.55)' strokeWidth='3' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0, rotate, opacity: reduced ? 1 : 0 }} animate={{ pathLength: 1, rotate, opacity: 1 }} transition={{ delay: reduced ? 0 : 2.95 + index * 0.06, duration: reduced ? 0 : 0.55 }} style={{ transformOrigin: '160px 186px' }} />
        ))}
        <motion.ellipse cx='160' cy='136' rx='37' ry='33' fill='url(#roseCenter)' stroke='rgba(253,164,175,.55)' strokeWidth='1.5' initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 2.9, type: 'spring', stiffness: 95, damping: 13 }} style={{ transformOrigin: '160px 136px', filter: 'url(#roseGlow)' }} />
        <motion.path d='M136 136 C147 112 177 114 183 137 C187 158 163 170 149 156 C138 145 147 128 161 130' fill='none' stroke='#fecdd3' strokeWidth='5.5' strokeLinecap='round' opacity='0.96' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 3.15, duration: reduced ? 0 : 0.85 }} style={{ filter: 'drop-shadow(0 0 6px rgba(253,164,175,.8))' }} />
        <motion.path d='M146 140 C152 124 171 123 175 136 C178 148 166 157 157 150 C150 144 154 134 163 136' fill='none' stroke='#fff1f2' strokeWidth='3.4' strokeLinecap='round' opacity='0.94' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 3.42, duration: reduced ? 0 : 0.72 }} />
        <motion.path d='M139 119 C146 111 157 108 166 112' fill='none' stroke='rgba(255,255,255,.72)' strokeWidth='4' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 3.62, duration: reduced ? 0 : 0.45 }} />
        {([[104, 108, 5, 8, -24], [216, 108, 5, 8, 24], [128, 72, 4, 7, -18], [192, 72, 4, 7, 18], [160, 58, 4, 6, 0]] as const).map(([cx, cy, rx, ry, rotate], index) => (
          <motion.ellipse key={`dew-${index}`} cx={cx} cy={cy} rx={rx} ry={ry} fill='rgba(224,242,254,.82)' stroke='rgba(255,255,255,.9)' strokeWidth='1' initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 0.9 : 0 }} animate={{ scale: 1, opacity: 0.9 }} transition={{ delay: reduced ? 0 : 3.55 + index * 0.12, type: 'spring', stiffness: 130, damping: 12 }} style={{ rotate, transformOrigin: `${cx}px ${cy}px`, filter: 'drop-shadow(0 0 5px rgba(186,230,253,.9))' }} />
        ))}
        {!reduced && ([[74, 82], [246, 82], [92, 164], [228, 164], [160, 34]] as const).map(([x, y], index) => (
          <motion.path key={`sparkle-${index}`} d={`M${x} ${y - 8} L${x + 2.2} ${y - 2.2} L${x + 8} ${y} L${x + 2.2} ${y + 2.2} L${x} ${y + 8} L${x - 2.2} ${y + 2.2} L${x - 8} ${y} L${x - 2.2} ${y - 2.2}Z`} fill='#fde68a' initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1, 0], opacity: [0, 1, 0] }} transition={{ delay: 3.25 + index * 0.32, duration: 2.2, repeat: Infinity, repeatDelay: 1.1, ease: 'easeInOut' }} style={{ transformOrigin: `${x}px ${y}px`, filter: 'drop-shadow(0 0 7px rgba(253,224,71,.95))' }} />
        ))}
      </motion.svg>
    </div>
  );
}

function HeartConstellation({ reduced }: { reduced: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#11102e]">
      {STARS.map(([left, top], index) => (
        <motion.span key={index} className="absolute h-2 w-2 rounded-full bg-amber-100" style={{ left: `${left}%`, top: `${top}%`, boxShadow: '0 0 14px #fde68a' }} initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ scale: [1, 1.7, 1], opacity: 1 }} transition={{ delay: reduced ? 0 : index * 0.14, duration: reduced ? 0 : 0.8 }} />
      ))}
      <svg viewBox="0 0 320 320" className="absolute inset-0 mx-auto h-full" role="img" aria-label="Stars forming a heart">
        <motion.path d="M160 268 C82 202 48 158 48 108 C48 67 79 42 112 42 C137 42 154 58 160 76 C166 58 183 42 208 42 C241 42 272 67 272 108 C272 158 238 202 160 268Z" fill="rgba(244,114,182,.16)" stroke="#f9a8d4" strokeWidth="5" strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 0.8, duration: reduced ? 0 : 2.2 }} style={{ filter: 'drop-shadow(0 0 16px rgba(244,114,182,.8))' }} />
      </svg>
    </div>
  );
}

function PetalShower({ reduced }: { reduced: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-gradient-to-b from-rose-100 via-pink-50 to-amber-50">
      {!reduced && PETALS.map((petal, index) => (
        <motion.span key={index} className="absolute top-[-8%] rounded-[70%_10%_70%_10%] bg-rose-300/80" style={{ left: `${petal.left}%`, width: petal.size, height: petal.size * 1.35 }} initial={{ y: 0, x: 0, rotate: 0, opacity: 0 }} animate={{ y: 430, x: petal.drift, rotate: 320, opacity: [0, 1, 1, 0] }} transition={{ duration: petal.duration, delay: petal.delay, repeat: Infinity, repeatDelay: 0.7 }} />
      ))}
      <motion.svg viewBox="0 0 240 240" className="absolute inset-0 m-auto h-52 w-52" role="img" aria-label="A heart surrounded by petals" initial={{ scale: reduced ? 1 : 0.55, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 0.7, type: 'spring', stiffness: 80, damping: 12 }}>
        <path d="M120 205 C55 154 30 120 30 82 C30 50 54 30 82 30 C101 30 115 42 120 56 C125 42 139 30 158 30 C186 30 210 50 210 82 C210 120 185 154 120 205Z" fill="#e11d48" style={{ filter: 'drop-shadow(0 18px 28px rgba(225,29,72,.35))' }} />
        <path d="M68 70 C78 52 99 48 108 62" fill="none" stroke="#fecdd3" strokeWidth="10" strokeLinecap="round" opacity="0.8" />
      </motion.svg>
    </div>
  );
}

function ForeverBouquet({ palette, reduced }: { palette: ReturnType<typeof getGiftPalette>; reduced: boolean }) {
  const flowers = [
    [96, 104, 38], [142, 72, 44], [190, 82, 42], [226, 122, 36],
    [120, 142, 40], [176, 140, 44], [160, 112, 34],
  ] as const;
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: `linear-gradient(180deg, ${palette.background}, #ffffff)` }}>
      <svg viewBox="0 0 320 360" className="absolute inset-0 mx-auto h-full" role="img" aria-label="A blooming forever bouquet">
        {flowers.map(([x, y], index) => (
          <motion.path key={`stem-${index}`} d={`M160 330 C${150 + index * 3} 275 ${x} ${y + 48} ${x} ${y + 18}`} fill="none" stroke={palette.leaf} strokeWidth="5" strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 0.35 + index * 0.1, duration: reduced ? 0 : 1 }} />
        ))}
        <motion.path d="M104 218 L216 218 L178 344 L142 344Z" fill="#fde68a" stroke="#d97706" strokeWidth="3" initial={{ y: reduced ? 0 : 45, opacity: reduced ? 1 : 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: reduced ? 0 : 0.8 }} />
        <motion.path d="M104 218 L216 218 L202 258 L118 258Z" fill="#fff7ed" opacity="0.85" initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 0.85 }} transition={{ delay: reduced ? 0 : 1 }} />
        {flowers.map(([x, y, radius], index) => (
          <motion.g key={`flower-${index}`} initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 1.15 + index * 0.16, type: 'spring', stiffness: 85, damping: 12 }} style={{ transformOrigin: `${x}px ${y}px` }}>
            {[0, 72, 144, 216, 288].map((angle) => {
              const radians = (angle * Math.PI) / 180;
              return <circle key={angle} cx={Number((x + Math.cos(radians) * radius * 0.48).toFixed(2))} cy={Number((y + Math.sin(radians) * radius * 0.48).toFixed(2))} r={Number((radius * 0.46).toFixed(2))} fill={index % 2 ? palette.secondary : palette.primary} opacity="0.92" />;
            })}
            <circle cx={x} cy={y} r={radius * 0.34} fill={palette.accent} />
            <circle cx={x} cy={y} r={radius * 0.15} fill="#fff7ed" />
          </motion.g>
        ))}
        <motion.path d="M160 282 C132 258 104 270 108 292 C112 312 142 308 160 282 C178 308 208 312 212 292 C216 270 188 258 160 282Z" fill={palette.primary} initial={{ scale: reduced ? 1 : 0 }} animate={{ scale: 1 }} transition={{ delay: reduced ? 0 : 2.35, type: 'spring' }} style={{ transformOrigin: '160px 282px' }} />
      </svg>
    </div>
  );
}

export default function GiftAnimation({
  style,
  message,
  recipientName,
  senderName,
  palette,
  showControls = true,
  className = '',
  onComplete,
}: GiftAnimationProps) {
  const definition = getGiftAnimation(style);
  const colors = getGiftPalette(palette);
  const systemReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && systemReducedMotion;
  const [runId, setRunId] = useState(0);
  const [finished, setFinished] = useState(false);
  const completedRun = useRef<number | null>(null);

  const complete = useCallback(() => {
    setFinished(true);
    if (completedRun.current !== runId) {
      completedRun.current = runId;
      onComplete?.();
    }
  }, [onComplete, runId]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      complete();
      return;
    }
    setFinished(false);
    const timer = window.setTimeout(complete, definition.durationMs);
    return () => window.clearTimeout(timer);
  }, [complete, definition.durationMs, prefersReducedMotion, runId]);

  const replay = () => {
    completedRun.current = null;
    setFinished(prefersReducedMotion);
    setRunId((value) => value + 1);
  };

  const darkScene = definition.id === 'digital-rose' || definition.id === 'heart-constellation';
  const scene = useMemo(() => {
    switch (definition.id) {
      case 'heart-constellation':
        return <HeartConstellation reduced={prefersReducedMotion} />;
      case 'petal-shower':
        return <PetalShower reduced={prefersReducedMotion} />;
      case 'forever-bouquet':
        return <ForeverBouquet palette={colors} reduced={prefersReducedMotion} />;
      case 'digital-rose':
      default:
        return <DigitalRose finished={finished} reduced={prefersReducedMotion} />;
    }
  }, [colors, definition.id, finished, prefersReducedMotion]);

  return (
    <section className={`relative mx-auto w-full max-w-[420px] overflow-hidden rounded-[2rem] shadow-2xl ${className}`} aria-label={definition.label}>
      <div key={runId} className="relative aspect-[4/5] min-h-[360px] w-full sm:min-h-[420px]">
        {scene}
        <motion.div
          className={`absolute inset-x-4 bottom-16 rounded-3xl px-5 py-4 text-center backdrop-blur-md ${darkScene ? 'bg-black/45 text-white' : 'bg-white/82 text-rose-950 shadow-lg'}`}
          initial={false}
          animate={{ opacity: finished ? 1 : 0, y: finished ? 0 : 18 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.45 }}
          aria-live="polite"
        >
          {recipientName && <p className="text-sm font-bold uppercase tracking-[0.18em] opacity-80">For {recipientName}</p>}
          <p className="mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap px-1 text-lg font-black leading-snug sm:text-xl">{message || 'I miss you.'}</p>
          {senderName && <p className="mt-2 text-sm font-semibold opacity-80">— {senderName}</p>}
        </motion.div>
      </div>
      {showControls && (
        <div className={`absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-4 py-3 ${darkScene ? 'bg-black/55 text-white' : 'bg-white/88 text-rose-950'}`}>
          <span className="min-w-0 truncate text-sm font-bold">{definition.label}</span>
          <div className="flex shrink-0 gap-2">
            {!finished && (
              <button type="button" onClick={complete} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-rose-500 px-4 py-2 text-sm font-bold text-white shadow focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300" aria-label={`Skip ${definition.label} animation`}>
                <SkipForward className="h-4 w-4" aria-hidden="true" /> Skip
              </button>
            )}
            <button type="button" onClick={replay} className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold shadow focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300 ${darkScene ? 'bg-white text-rose-950' : 'bg-rose-500 text-white'}`} aria-label={`Replay ${definition.label} animation`}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Replay
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
