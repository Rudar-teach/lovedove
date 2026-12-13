'use client';

import { Toaster } from 'react-hot-toast';
import { MotionConfig } from 'framer-motion';

export default function ClientProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3000,
          style: {
            background: '#fff',
            color: '#831843',
            border: '1px solid #fbcfe8',
            borderRadius: '12px',
            boxShadow: '0 10px 40px rgba(236, 72, 153, 0.15)',
          },
        }}
      />
      {children}
    </MotionConfig>
  );
}
