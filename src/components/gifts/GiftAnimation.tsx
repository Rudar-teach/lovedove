'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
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
const BACKGROUND_STARS = Array.from({ length: 56 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  top: (index * 53 + 7) % 82,
  size: 1 + (index % 3),
  opacity: 0.28 + (index % 5) * 0.14,
  color: ['#ffffff', '#bfdbfe', '#fde68a', '#fbcfe8'][index % 4],
}));
const HEART_STARS = [
  [160, 76], [112, 42], [62, 68], [48, 108], [82, 170],
  [160, 268], [238, 170], [272, 108], [258, 68], [208, 42],
] as const;
const PETALS = Array.from({ length: 27 }, (_, index) => ({
  left: (index * 37 + 5) % 100,
  delay: (index % 10) * 0.24,
  duration: 3.4 + (index % 5) * 0.35 - (index % 3) * 0.25,
  size: 12 + (index % 4) * 5 + (index % 3) * 4,
  drift: index % 2 === 0 ? 34 : -30,
  sway: 14 + (index % 4) * 7,
  spin: index % 2 === 0 ? 1 : -1,
  startRotate: (index * 47) % 360,
  opacity: 0.45 + (index % 3) * 0.2,
  depth: index % 3,
  variant: index % 3,
}));
const POLLEN = Array.from({ length: 18 }, (_, index) => ({
  left: (index * 43 + 9) % 100,
  top: 12 + ((index * 29) % 68),
  delay: (index % 6) * 0.35,
  size: 2 + (index % 3),
}));

function DigitalRose({ finished, reduced }: { finished: boolean; reduced: boolean }) {
  const uid = useId().replace(/:/g, '');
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
      <motion.svg viewBox='0 0 320 360' className='absolute inset-0 mx-auto h-full' role='img' aria-label='A glowing digital rose' animate={{ rotate: reduced || finished ? 0 : [0, 0.8, 0, -0.8, 0] }} transition={{ duration: 7, repeat: reduced || finished ? 0 : Infinity, ease: 'easeInOut' }} style={{ transformOrigin: '50% 94%' }}>
        <defs>
          <radialGradient id={`${uid}-rosePetalOuter`} cx='50%' cy='8%' r='92%'>
            <stop offset='0%' stopColor='#ffe4e6' />
            <stop offset='28%' stopColor='#fb7185' />
            <stop offset='64%' stopColor='#e11d48' />
            <stop offset='100%' stopColor='#881337' />
          </radialGradient>
          <radialGradient id={`${uid}-rosePetalInner`} cx='50%' cy='10%' r='90%'>
            <stop offset='0%' stopColor='#fff1f2' />
            <stop offset='34%' stopColor='#fda4af' />
            <stop offset='70%' stopColor='#f43f5e' />
            <stop offset='100%' stopColor='#9f1239' />
          </radialGradient>
          <radialGradient id={`${uid}-roseCenter`} cx='42%' cy='34%' r='78%'>
            <stop offset='0%' stopColor='#fb7185' />
            <stop offset='55%' stopColor='#be123c' />
            <stop offset='100%' stopColor='#4c0519' />
          </radialGradient>
          <radialGradient id={`${uid}-roseHalo`} cx='50%' cy='50%' r='50%'>
            <stop offset='0%' stopColor='#f43f5e' stopOpacity='0.52' />
            <stop offset='58%' stopColor='#e11d48' stopOpacity='0.18' />
            <stop offset='100%' stopColor='#e11d48' stopOpacity='0' />
          </radialGradient>
          <linearGradient id={`${uid}-roseStem`} x1='0%' y1='0%' x2='100%' y2='0%'>
            <stop offset='0%' stopColor='#14532d' />
            <stop offset='45%' stopColor='#4ade80' />
            <stop offset='100%' stopColor='#166534' />
          </linearGradient>
          <linearGradient id={`${uid}-roseLeaf`} x1='0%' y1='0%' x2='100%' y2='100%'>
            <stop offset='0%' stopColor='#86efac' />
            <stop offset='48%' stopColor='#22c55e' />
            <stop offset='100%' stopColor='#14532d' />
          </linearGradient>
          <linearGradient id={`${uid}-roseLeafDark`} x1='0%' y1='0%' x2='100%' y2='100%'>
            <stop offset='0%' stopColor='#4ade80' />
            <stop offset='52%' stopColor='#16a34a' />
            <stop offset='100%' stopColor='#052e16' />
          </linearGradient>
          <filter id={`${uid}-roseGlow`} x='-45%' y='-45%' width='190%' height='190%'>
            <feGaussianBlur stdDeviation='5' result='blur' />
            <feMerge>
              <feMergeNode in='blur' />
              <feMergeNode in='SourceGraphic' />
            </feMerge>
          </filter>
        </defs>
        <motion.ellipse cx='160' cy='132' rx='122' ry='108' fill={`url(#${uid}-roseHalo)`} initial={{ opacity: 0, scale: reduced ? 1 : 0.72 }} animate={{ opacity: 0.95, scale: 1 }} transition={{ delay: reduced ? 0 : 1.85, duration: reduced ? 0 : 1.2 }} style={{ transformOrigin: '160px 132px' }} />
        <motion.path d='M164 340 C158 287 170 240 164 192' fill='none' stroke='#052e16' strokeWidth='10' strokeLinecap='round' opacity='0.55' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 1.5, delay: reduced ? 0 : 0.7 }} />
        <motion.path d='M160 338 C154 285 166 238 160 190' fill='none' stroke={`url(#${uid}-roseStem)`} strokeWidth='8' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 1.5, delay: reduced ? 0 : 0.7 }} style={{ filter: 'drop-shadow(0 0 7px rgba(74,222,128,.55))' }} />
        <motion.path d='M157 336 C152 286 162 240 157 194' fill='none' stroke='#bbf7d0' strokeWidth='2' strokeLinecap='round' opacity='0.65' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 1.5, delay: reduced ? 0 : 0.85 }} />
        <motion.path d='M160 275 C118 248 94 256 80 286 C110 304 142 300 160 275Z' fill={`url(#${uid}-roseLeaf)`} stroke='rgba(187,247,208,.4)' strokeWidth='1.5' initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 1.6, type: 'spring', stiffness: 95, damping: 13 }} style={{ transformOrigin: '160px 275px', filter: 'drop-shadow(0 8px 12px rgba(22,163,74,.35))' }} />
        <motion.path d='M158 273 C136 264 112 270 88 284' fill='none' stroke='rgba(220,252,231,.72)' strokeWidth='2' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 1.85, duration: reduced ? 0 : 0.55 }} />
        <motion.path d='M162 245 C204 216 228 226 240 256 C208 276 178 270 162 245Z' fill={`url(#${uid}-roseLeafDark)`} stroke='rgba(187,247,208,.35)' strokeWidth='1.5' initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 1.85, type: 'spring', stiffness: 95, damping: 13 }} style={{ transformOrigin: '162px 245px', filter: 'drop-shadow(0 8px 12px rgba(22,163,74,.32))' }} />
        <motion.path d='M164 243 C188 232 212 238 234 254' fill='none' stroke='rgba(220,252,231,.62)' strokeWidth='2' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 2.08, duration: reduced ? 0 : 0.55 }} />
        {[-56, -28, 0, 28, 56].map((rotate, index) => (
          <motion.path key={`sepal-${rotate}`} d='M160 188 C145 166 147 144 160 128 C173 144 175 166 160 188Z' fill={`url(#${uid}-roseLeafDark)`} stroke='rgba(187,247,208,.3)' strokeWidth='1.2' initial={{ scale: reduced ? 1 : 0, rotate, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, rotate, opacity: 1 }} transition={{ delay: reduced ? 0 : 1.95 + index * 0.07, type: 'spring', stiffness: 100, damping: 14 }} style={{ transformOrigin: '160px 188px' }} />
        ))}
        {[-72, -48, -24, 0, 24, 48, 72].map((rotate, index) => (
          <motion.path key={`outer-petal-${rotate}`} d='M160 186 C116 170 102 118 126 80 C138 60 151 52 160 52 C169 52 182 60 194 80 C218 118 204 170 160 186Z' fill={`url(#${uid}-rosePetalOuter)`} stroke='rgba(255,228,230,.48)' strokeWidth='1.5' opacity='0.97' initial={{ scale: reduced ? 1 : 0, rotate, opacity: reduced ? 0.97 : 0 }} animate={{ scale: 1, rotate, opacity: 0.97 }} transition={{ delay: reduced ? 0 : 2.05 + Math.abs(index - 3) * 0.1, type: 'spring', stiffness: 88, damping: 13 }} style={{ transformOrigin: '160px 186px' }} />
        ))}
        {[-46, -23, 0, 23, 46].map((rotate, index) => (
          <motion.path key={`inner-petal-${rotate}`} d='M160 178 C131 163 123 123 140 97 C148 83 154 76 160 76 C166 76 172 83 180 97 C197 123 189 163 160 178Z' fill={`url(#${uid}-rosePetalInner)`} stroke='rgba(255,241,242,.58)' strokeWidth='1.4' opacity='0.96' initial={{ scale: reduced ? 1 : 0, rotate, opacity: reduced ? 0.96 : 0 }} animate={{ scale: 1, rotate, opacity: 0.96 }} transition={{ delay: reduced ? 0 : 2.5 + Math.abs(index - 2) * 0.1, type: 'spring', stiffness: 92, damping: 13 }} style={{ transformOrigin: '160px 178px' }} />
        ))}
        {[-48, -24, 0, 24, 48].map((rotate, index) => (
          <motion.path key={`petal-shine-${rotate}`} d='M160 70 C143 91 138 124 150 154' fill='none' stroke='rgba(255,241,242,.55)' strokeWidth='3' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0, rotate, opacity: reduced ? 1 : 0 }} animate={{ pathLength: 1, rotate, opacity: 1 }} transition={{ delay: reduced ? 0 : 2.95 + index * 0.06, duration: reduced ? 0 : 0.55 }} style={{ transformOrigin: '160px 186px' }} />
        ))}
        <motion.ellipse cx='160' cy='136' rx='37' ry='33' fill={`url(#${uid}-roseCenter)`} stroke='rgba(253,164,175,.55)' strokeWidth='1.5' initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 2.9, type: 'spring', stiffness: 95, damping: 13 }} style={{ transformOrigin: '160px 136px', filter: `url(#${uid}-roseGlow)` }} />
        <motion.path d='M136 136 C147 112 177 114 183 137 C187 158 163 170 149 156 C138 145 147 128 161 130' fill='none' stroke='#fecdd3' strokeWidth='5.5' strokeLinecap='round' opacity='0.96' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 3.15, duration: reduced ? 0 : 0.85 }} style={{ filter: 'drop-shadow(0 0 6px rgba(253,164,175,.8))' }} />
        <motion.path d='M146 140 C152 124 171 123 175 136 C178 148 166 157 157 150 C150 144 154 134 163 136' fill='none' stroke='#fff1f2' strokeWidth='3.4' strokeLinecap='round' opacity='0.94' initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 3.42, duration: reduced ? 0 : 0.72 }} />
        <motion.path d='M139 119 C146 111 157 108 166 112' fill='none' stroke='rgba(255,255,255,.72)' strokeWidth='4' strokeLinecap='round' initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 3.62, duration: reduced ? 0 : 0.45 }} />
        {([[104, 108, 5, 8, -24], [216, 108, 5, 8, 24], [128, 72, 4, 7, -18], [192, 72, 4, 7, 18], [160, 58, 4, 6, 0]] as const).map(([cx, cy, rx, ry, rotate], index) => (
          <motion.ellipse key={`dew-${index}`} cx={cx} cy={cy} rx={rx} ry={ry} fill='rgba(224,242,254,.82)' stroke='rgba(255,255,255,.9)' strokeWidth='1' initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 0.9 : 0 }} animate={{ scale: 1, opacity: 0.9 }} transition={{ delay: reduced ? 0 : 3.55 + index * 0.12, type: 'spring', stiffness: 130, damping: 12 }} style={{ rotate, transformOrigin: `${cx}px ${cy}px` }} />
        ))}
        {!reduced && !finished && ([[74, 82], [246, 82], [92, 164], [228, 164], [160, 34]] as const).map(([x, y], index) => (
          <motion.path key={`sparkle-${index}`} d={`M${x} ${y - 8} L${x + 2.2} ${y - 2.2} L${x + 8} ${y} L${x + 2.2} ${y + 2.2} L${x} ${y + 8} L${x - 2.2} ${y + 2.2} L${x - 8} ${y} L${x - 2.2} ${y - 2.2}Z`} fill='#fde68a' initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1, 0], opacity: [0, 1, 0] }} transition={{ delay: 3.25 + index * 0.32, duration: 2.2, repeat: Infinity, repeatDelay: 1.1, ease: 'easeInOut' }} style={{ transformOrigin: `${x}px ${y}px`, filter: 'drop-shadow(0 0 7px rgba(253,224,71,.95))' }} />
        ))}
      </motion.svg>
    </div>
  );
}

function HeartConstellation({ finished, reduced }: { finished: boolean; reduced: boolean }) {
  const uid = useId().replace(/:/g, '');
  const heartPath = 'M160 268 C82 202 48 158 48 108 C48 67 79 42 112 42 C137 42 154 58 160 76 C166 58 183 42 208 42 C241 42 272 67 272 108 C272 158 238 202 160 268Z';
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 38%, #2a1650 0%, #11102e 55%, #05040f 100%)' }}>
      <div className="absolute -left-16 top-6 h-56 w-56 rounded-full" style={{ background: 'radial-gradient(circle, rgba(244,114,182,.28) 0%, rgba(244,114,182,0) 70%)' }} />
      <div className="absolute -right-14 top-16 h-64 w-64 rounded-full" style={{ background: 'radial-gradient(circle, rgba(56,189,248,.22) 0%, rgba(56,189,248,0) 70%)' }} />
      {BACKGROUND_STARS.map((star, index) => (
        <motion.span key={index} className="absolute rounded-full" style={{ left: `${star.left}%`, top: `${star.top}%`, width: star.size, height: star.size, backgroundColor: star.color, boxShadow: `0 0 ${star.size * 4}px ${star.color}` }} initial={{ opacity: reduced ? star.opacity : 0 }} animate={{ opacity: reduced ? star.opacity : [0, star.opacity, star.opacity * 0.45, star.opacity] }} transition={{ delay: reduced ? 0 : (index % 12) * 0.07, duration: reduced ? 0 : 2.6 + (index % 5) * 0.35, repeat: reduced || finished ? 0 : Infinity, ease: 'easeInOut' }} />
      ))}
      <svg viewBox="0 0 320 320" className="absolute inset-0 mx-auto h-full" role="img" aria-label="Stars forming a heart">
        <defs>
          <radialGradient id={`${uid}-heart-fill`} cx="38%" cy="28%" r="85%">
            <stop offset="0%" stopColor="#fbcfe8" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#f472b6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.08" />
          </radialGradient>
          <linearGradient id={`${uid}-heart-stroke`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fdf2f8" />
            <stop offset="38%" stopColor="#f9a8d4" />
            <stop offset="72%" stopColor="#f43f5e" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
          <linearGradient id={`${uid}-line`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f9a8d4" />
            <stop offset="100%" stopColor="#fde68a" />
          </linearGradient>
          <radialGradient id={`${uid}-heart-halo`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f472b6" stopOpacity="0.5" />
            <stop offset="58%" stopColor="#e11d48" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#e11d48" stopOpacity="0" />
          </radialGradient>
        </defs>
        <motion.ellipse cx="160" cy="150" rx="132" ry="122" fill={`url(#${uid}-heart-halo)`} initial={{ opacity: reduced ? 0.95 : 0, scale: reduced ? 1 : 0.72 }} animate={{ opacity: 0.95, scale: 1 }} transition={{ delay: reduced ? 0 : 2.5, duration: reduced ? 0 : 1.1 }} style={{ transformOrigin: '160px 150px' }} />
        {HEART_STARS.map(([x, y], index) => {
          const [nextX, nextY] = HEART_STARS[(index + 1) % HEART_STARS.length];
          return <motion.path key={`line-${index}`} d={`M${x} ${y} L${nextX} ${nextY}`} fill="none" stroke={`url(#${uid}-line)`} strokeWidth="1.4" strokeLinecap="round" opacity="0.75" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 0.35 + index * 0.16, duration: reduced ? 0 : 0.55 }} />;
        })}
        {([[0, 5], [1, 6], [3, 8]] as const).map(([a, b], index) => (
          <motion.path key={`chord-${index}`} d={`M${HEART_STARS[a][0]} ${HEART_STARS[a][1]} L${HEART_STARS[b][0]} ${HEART_STARS[b][1]}`} fill="none" stroke="#f9a8d4" strokeWidth="1" strokeLinecap="round" opacity="0.2" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 1.15 + index * 0.22, duration: reduced ? 0 : 0.7 }} />
        ))}
        <motion.g animate={{ scale: reduced || finished ? 1 : [1, 1, 1.035, 1, 1.02, 1] }} transition={{ delay: reduced ? 0 : 3.1, duration: 1.9, repeat: reduced || finished ? 0 : Infinity, ease: 'easeInOut' }} style={{ transformOrigin: '160px 155px' }}>
          <motion.path d={heartPath} fill={`url(#${uid}-heart-fill)`} stroke="none" initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 2.65, duration: reduced ? 0 : 0.9 }} />
          <motion.path d={heartPath} fill="none" stroke="#f472b6" strokeWidth="9" strokeLinecap="round" opacity="0.28" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 0.9, duration: reduced ? 0 : 2.2, ease: 'easeInOut' }} />
          <motion.path d={heartPath} fill="none" stroke={`url(#${uid}-heart-stroke)`} strokeWidth="3.5" strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduced ? 0 : 0.9, duration: reduced ? 0 : 2.2, ease: 'easeInOut' }} style={{ filter: 'drop-shadow(0 0 12px rgba(244,114,182,.75))' }} />
          <motion.path d={heartPath} transform="translate(28.8 27.9) scale(0.82)" fill="none" stroke="rgba(251,207,232,.4)" strokeWidth="2" strokeLinecap="round" initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 2.9, duration: reduced ? 0 : 0.7 }} />
          <motion.path d="M78 82 C88 60 112 52 128 64" fill="none" stroke="rgba(255,255,255,.75)" strokeWidth="5" strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 3.05, duration: reduced ? 0 : 0.55 }} />
        </motion.g>
        {HEART_STARS.map(([x, y], index) => (
          <motion.g key={`star-${index}`} initial={{ scale: reduced ? 1 : 0, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : index * 0.11, type: 'spring', stiffness: 150, damping: 12 }} style={{ transformOrigin: `${x}px ${y}px` }}>
            <motion.circle cx={x} cy={y} r={index % 3 === 0 ? 6 : 4.5} fill={['#fef3c7', '#fbcfe8', '#ffffff', '#bfdbfe'][index % 4]} stroke="rgba(255,255,255,.85)" strokeWidth="1" animate={{ scale: reduced || finished ? 1 : [1, 1.32, 1] }} transition={{ delay: reduced ? 0 : 1.2 + index * 0.13, duration: 1.9 + (index % 3) * 0.35, repeat: reduced || finished ? 0 : Infinity, ease: 'easeInOut' }} style={{ transformOrigin: `${x}px ${y}px`, filter: 'drop-shadow(0 0 7px rgba(253,224,71,.9))' }} />
          </motion.g>
        ))}
        {!reduced && !finished && ([[72, 44], [248, 44], [160, 24], [58, 150], [262, 150]] as const).map(([x, y], index) => (
          <motion.path key={`sparkle-${index}`} d={`M${x} ${y - 9} L${x + 2.4} ${y - 2.4} L${x + 9} ${y} L${x + 2.4} ${y + 2.4} L${x} ${y + 9} L${x - 2.4} ${y + 2.4} L${x - 9} ${y} L${x - 2.4} ${y - 2.4}Z`} fill="#fde68a" initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1, 0], opacity: [0, 1, 0] }} transition={{ delay: 3 + index * 0.3, duration: 2.1, repeat: Infinity, repeatDelay: 1.1, ease: 'easeInOut' }} style={{ transformOrigin: `${x}px ${y}px`, filter: 'drop-shadow(0 0 7px rgba(253,224,71,.95))' }} />
        ))}
      </svg>
    </div>
  );
}

function PetalShape({ variant, uid }: { variant: number; uid: string }) {
  const paths = [
    'M20 2 C34 14 36 34 20 54 C4 34 6 14 20 2Z',
    'M20 8 C28 2 38 10 36 24 C34 40 26 50 20 54 C14 50 6 40 4 24 C2 10 12 2 20 8Z',
    'M24 2 C38 16 34 38 16 54 C6 38 8 14 24 2Z',
  ];
  return (
    <svg viewBox="0 0 40 56" className="h-full w-full" aria-hidden="true">
      <path d={paths[variant]} fill={`url(#${uid}-petal-fill)`} stroke="rgba(255,241,242,.75)" strokeWidth="1.2" />
      <path d="M20 8 C19 22 19 38 20 50" fill="none" stroke="rgba(190,24,60,.38)" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M20 20 C15 24 12 29 11 35 M20 20 C25 24 28 29 29 35" fill="none" stroke="rgba(255,241,242,.55)" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M13 10 C9 18 9 28 13 38" fill="none" stroke="rgba(255,255,255,.65)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function FallingPetal({ petal, uid, finished, foreground = false }: { petal: (typeof PETALS)[number]; uid: string; finished: boolean; foreground?: boolean }) {
  return (
    <motion.span className="pointer-events-none absolute top-[-10%] block" style={{ left: `${petal.left}%`, width: petal.size, height: petal.size * 1.4, zIndex: petal.depth + 1, filter: foreground ? 'blur(1px)' : 'none' }} initial={{ y: -20, x: 0, rotate: petal.startRotate, scaleX: 1, opacity: 0 }} animate={{ y: 470, x: [0, petal.sway, -petal.sway * 0.6, petal.drift], rotate: [petal.startRotate, petal.startRotate + petal.spin * 180, petal.startRotate + petal.spin * 360], scaleX: [1, 0.55, 1, 0.7, 1], opacity: [0, petal.opacity, petal.opacity, 0] }} transition={{ duration: petal.duration, delay: petal.delay, repeat: finished ? 0 : Infinity, repeatDelay: 0.5, ease: 'easeInOut' }}>
      <PetalShape variant={petal.variant} uid={uid} />
    </motion.span>
  );
}

function PetalShower({ finished, reduced }: { finished: boolean; reduced: boolean }) {
  const uid = useId().replace(/:/g, '');
  const heartPath = 'M120 205 C55 154 30 120 30 82 C30 50 54 30 82 30 C101 30 115 42 120 56 C125 42 139 30 158 30 C186 30 210 50 210 82 C210 120 185 154 120 205Z';
  const staticPetals = [[10, 16, -32], [82, 14, 36], [16, 58, 24], [84, 56, -28], [28, 8, 18], [68, 76, -18]] as const;
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 38%, #fff7ed 0%, #ffe4e6 42%, #fecdd3 78%, #fda4af 100%)' }}>
      <svg className="absolute h-0 w-0" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-petal-fill`} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#fff1f2" />
            <stop offset="38%" stopColor="#fda4af" />
            <stop offset="72%" stopColor="#fb7185" />
            <stop offset="100%" stopColor="#be123c" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute left-1/2 top-[34%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(circle, rgba(244,63,94,.34) 0%, rgba(244,63,94,0) 70%)' }} />
      {!reduced && POLLEN.map((dot, index) => (
        <motion.span key={`pollen-${index}`} className="absolute rounded-full bg-amber-200" style={{ left: `${dot.left}%`, top: `${dot.top}%`, width: dot.size, height: dot.size, boxShadow: '0 0 8px rgba(251,191,36,.85)' }} initial={{ y: 0, opacity: 0 }} animate={{ y: [0, -18, 0], opacity: [0, 0.85, 0] }} transition={{ delay: dot.delay, duration: 3.2, repeat: finished ? 0 : Infinity, ease: 'easeInOut' }} />
      ))}
      {!reduced && PETALS.filter((petal) => petal.depth === 0).map((petal, index) => <FallingPetal key={`back-${index}`} petal={petal} uid={uid} finished={finished} />)}
      {!reduced && PETALS.filter((petal) => petal.depth === 1).map((petal, index) => <FallingPetal key={`mid-${index}`} petal={petal} uid={uid} finished={finished} />)}
      <div className="absolute inset-0 grid place-items-center">
        <motion.div initial={{ scale: reduced ? 1 : 0.55, opacity: reduced ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: reduced ? 0 : 0.7, type: 'spring', stiffness: 80, damping: 12 }}>
          <motion.svg viewBox="0 0 240 240" className="h-56 w-56" role="img" aria-label="A heart surrounded by petals" animate={{ scale: reduced || finished ? 1 : [1, 1, 1.04, 1, 1.02, 1] }} transition={{ delay: reduced ? 0 : 1.8, duration: 1.9, repeat: reduced || finished ? 0 : Infinity, ease: 'easeInOut' }} style={{ transformOrigin: '50% 52%' }}>
            <defs>
              <radialGradient id={`${uid}-petal-heart`} cx="36%" cy="26%" r="88%">
                <stop offset="0%" stopColor="#ffe4e6" />
                <stop offset="34%" stopColor="#fb7185" />
                <stop offset="70%" stopColor="#e11d48" />
                <stop offset="100%" stopColor="#881337" />
              </radialGradient>
              <radialGradient id={`${uid}-petal-halo`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fb7185" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="120" cy="116" rx="112" ry="104" fill={`url(#${uid}-petal-halo)`} />
            <ellipse cx="120" cy="214" rx="62" ry="12" fill="rgba(136,19,55,.22)" />
            <path d={heartPath} fill={`url(#${uid}-petal-heart)`} stroke="rgba(255,228,230,.8)" strokeWidth="2" style={{ filter: 'drop-shadow(0 18px 28px rgba(225,29,72,.35))' }} />
            <path d={heartPath} transform="translate(21.6 20.7) scale(0.82)" fill="none" stroke="rgba(255,228,230,.42)" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M68 70 C78 52 99 48 108 62" fill="none" stroke="#fff1f2" strokeWidth="9" strokeLinecap="round" opacity="0.85" />
            <path d="M62 92 C66 76 78 64 94 58" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="4" strokeLinecap="round" />
            {([[82, 96], [158, 88], [120, 150]] as const).map(([cx, cy], index) => (
              <ellipse key={`dew-${index}`} cx={cx} cy={cy} rx="4" ry="6" fill="rgba(224,242,254,.78)" stroke="rgba(255,255,255,.9)" strokeWidth="1" />
            ))}
            {!reduced && !finished && ([[38, 48], [202, 48], [120, 18]] as const).map(([x, y], index) => (
              <motion.path key={`sparkle-${index}`} d={`M${x} ${y - 8} L${x + 2.2} ${y - 2.2} L${x + 8} ${y} L${x + 2.2} ${y + 2.2} L${x} ${y + 8} L${x - 2.2} ${y + 2.2} L${x - 8} ${y} L${x - 2.2} ${y - 2.2}Z`} fill="#f59e0b" initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1, 0], opacity: [0, 1, 0] }} transition={{ delay: 1.7 + index * 0.35, duration: 2.1, repeat: Infinity, repeatDelay: 1.1, ease: 'easeInOut' }} style={{ transformOrigin: `${x}px ${y}px` }} />
            ))}
          </motion.svg>
        </motion.div>
      </div>
      {!reduced && PETALS.filter((petal) => petal.depth === 2).map((petal, index) => <FallingPetal key={`front-${index}`} petal={petal} uid={uid} finished={finished} foreground />)}
      {reduced && staticPetals.map(([left, top, rotate], index) => (
        <span key={`static-${index}`} className="absolute block" style={{ left: `${left}%`, top: `${top}%`, width: 34, height: 48, transform: `rotate(${rotate}deg)`, opacity: 0.9 }}>
          <PetalShape variant={index % 3} uid={uid} />
        </span>
      ))}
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
        return <HeartConstellation finished={finished} reduced={prefersReducedMotion} />;
      case 'petal-shower':
        return <PetalShower finished={finished} reduced={prefersReducedMotion} />;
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
