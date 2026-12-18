'use client';
import { motion } from 'framer-motion';

interface MothProps {
  left: string;
  top: string;
  rotate: number;
  charging: boolean;
  flying: boolean;
}

/** Momo the kawaii moth — squishy body, fast little wings, big sparkly eyes. */
export default function Moth({ left, top, rotate, charging, flying }: MothProps) {
  const flap = charging || flying ? 0.16 : 0.55;
  return (
    <motion.div
      className="pointer-events-none select-none"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: flying ? 0 : [0, -10, 0], rotate, left, top, x: 0 }}
      exit={{ opacity: 0, rotate: rotate + 160, x: '90%', scale: 0.15 }}
      transition={{
        y: { duration: 0.8, repeat: flying ? 0 : Infinity, ease: 'easeInOut' },
        left: { type: 'spring', stiffness: 55, damping: 14, mass: 0.9 },
        top: { type: 'spring', stiffness: 55, damping: 14, mass: 0.9 },
        rotate: { type: 'spring', stiffness: 300, damping: 20 },
        x: { type: 'spring', stiffness: 340, damping: 24, mass: 0.7 },
        scale: { type: 'spring', stiffness: 300, damping: 20 },
        opacity: { duration: 0.35 },
      }}
      style={{ position: 'absolute', left, top }}
    >
      <div style={{ position: 'relative', width: 68, height: 68, transform: 'translate(-50%, -50%)' }}>
        <motion.div
          className="absolute"
          style={{ left: 6, top: 14, width: 30, height: 40 }}
          animate={{
            scaleX: [0.8, 0.45, 0.8],
            rotate: [-8, -22, -8],
            opacity: [0.95, 0.75, 0.95],
          }}
          transition={{ duration: flap, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div className="h-full w-full rounded-full bg-pink-200/90 border-2 border-pink-300" />
          <div className="absolute left-1/4 top-1/3 h-3 w-3 rounded-full bg-white/90" />
        </motion.div>
        <motion.div
          className="absolute"
          style={{ right: 6, top: 14, width: 30, height: 40 }}
          animate={{
            scaleX: [0.8, 0.45, 0.8],
            rotate: [8, 22, 8],
            opacity: [0.95, 0.75, 0.95],
          }}
          transition={{ duration: flap, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div className="h-full w-full rounded-full bg-pink-200/90 border-2 border-pink-300" />
          <div className="absolute right-1/4 top-1/3 h-3 w-3 rounded-full bg-white/90" />
        </motion.div>
        <motion.div
          className="absolute rounded-full bg-amber-100 border-2 border-amber-300"
          style={{ left: 19, top: 10, width: 30, height: 48 }}
          animate={{ scale: charging ? [1, 1.14, 1] : 1 }}
          transition={
            charging
              ? { duration: 0.25, repeat: Infinity, ease: 'easeInOut' }
              : { type: 'spring', stiffness: 400, damping: 20 }
          }
        >
          <div className="absolute inset-x-0 top-[40%] h-1.5 rounded-full bg-amber-300/70" />
          <div className="absolute inset-x-0 top-[62%] h-1.5 rounded-full bg-amber-300/70" />
          <div className="absolute left-1/2 top-[28%] -translate-x-1/2 flex gap-1.5">
            <div className="h-3 w-3 rounded-full bg-white border border-amber-400/50 relative">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-1.5 w-1.5 rounded-full bg-slate-800" />
                <div className="absolute h-0.5 w-0.5 rounded-full bg-white top-0.5 left-0.5" />
              </div>
            </div>
            <div className="h-3 w-3 rounded-full bg-white border border-amber-400/50 relative">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-1.5 w-1.5 rounded-full bg-slate-800" />
                <div className="absolute h-0.5 w-0.5 rounded-full bg-white top-0.5 left-0.5" />
              </div>
            </div>
          </div>
          <div className="absolute left-1/2 top-[54%] -translate-x-1/2">
            <div className="h-1.5 w-3 rounded-b-full border-b-2 border-amber-500/70" />
          </div>
          <div className="absolute left-0.5 top-[48%] h-1.5 w-1.5 rounded-full bg-pink-300/80" />
          <div className="absolute right-0.5 top-[48%] h-1.5 w-1.5 rounded-full bg-pink-300/80" />
        </motion.div>
        <div
          className="absolute rounded-full bg-slate-700"
          style={{ left: 22, top: 2, width: 2, height: 12, transform: 'rotate(-14deg)' }}
        />
        <div
          className="absolute rounded-full bg-slate-700"
          style={{ right: 22, top: 2, width: 2, height: 12, transform: 'rotate(14deg)' }}
        />
        <div className="absolute -top-1.5 left-[21%] h-2 w-2 rounded-full bg-pink-400" />
        <div className="absolute -top-1.5 right-[21%] h-2 w-2 rounded-full bg-pink-400" />
      </div>
    </motion.div>
  );
}
