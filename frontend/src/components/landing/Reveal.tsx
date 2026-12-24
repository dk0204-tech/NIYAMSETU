import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export const LP_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  once?: boolean;
  amount?: number;
}

/** Restrained viewport reveal. Motion is skipped when the visitor prefers reduced motion. */
export function Reveal({ children, className, delay = 0, y = 26, once = true, amount = 0.18 }: RevealProps) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount }}
      transition={{ duration: 0.85, delay, ease: LP_EASE }}
    >
      {children}
    </motion.div>
  );
}
