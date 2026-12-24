import { useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';

const STEPS = [
  {
    word: 'Understand.',
    short: 'Understand',
    detail: 'Conversations, documents and business facts become one confirmed, versioned model of the business.',
  },
  {
    word: 'Determine.',
    short: 'Determine',
    detail: 'Versioned rules read the model and return a candidate pathway with a traceable reason for every condition.',
  },
  {
    word: 'Prepare.',
    short: 'Prepare',
    detail: 'Every requirement, document and open gap is mapped into a clear readiness checklist.',
  },
  {
    word: 'Protect.',
    short: 'Protect',
    detail: 'Facts, rules, evidence and human review stay attached to the decision — so it can be defended later.',
  },
];

const NODE_X = [90, 350, 650, 910];
const NODE_Y = [124, 118, 118, 118];
const ROUTE = 'M 90 124 C 180 54, 260 54, 350 118 S 520 182, 650 118 S 820 54, 910 118';

/**
 * Section 02 — a pinned scroll sequence that draws one route through four
 * phases: Understand, Determine, Prepare, Protect.
 */
export function TransformationSection() {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const pathLength = useTransform(scrollYProgress, [0.03, 0.94], [0, 1]);
  const glowOpacity = useTransform(scrollYProgress, [0, 0.2, 0.85, 1], [0.35, 0.7, 0.8, 0.55]);

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    const next = Math.min(3, Math.max(0, Math.floor(value * 4)));
    setActive((current) => (current === next ? current : next));
  });

  return (
    <section id="transformation" ref={ref} className="lp-transform" aria-labelledby="transform-title">
      <div className="lp-transform-sticky">
        <motion.div className="lp-transform-glow" style={{ opacity: reduce ? 0.6 : glowOpacity }} aria-hidden="true" />
        <div className="lp-transform-grid" aria-hidden="true" />

        <div className="lp-container lp-transform-content">
          <div className="lp-transform-head">
            <p className="lp-kicker">
              <span>02</span>
              <i />
              The transformation
            </p>
            <h2 id="transform-title" className="lp-h2 lp-transform-title">
              From uncertainty <em>to understanding.</em>
            </h2>
          </div>

          <div className="lp-transform-body">
            <div className="lp-transform-word" aria-live="polite">
              <span className="lp-transform-stepnum" aria-hidden="true">
                0{active + 1} <span>/ 04</span>
              </span>
              <div className="lp-transform-words">
                {STEPS.map((step, i) => (
                  <motion.h3
                    key={step.word}
                    className="lp-transform-word-item"
                    animate={{
                      opacity: active === i ? 1 : 0,
                      y: reduce ? 0 : active === i ? 0 : i < active ? -20 : 20,
                    }}
                    transition={{ duration: reduce ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
                    aria-hidden={active !== i}
                  >
                    {step.word}
                  </motion.h3>
                ))}
              </div>
              <div className="lp-transform-detail-wrap">
                {STEPS.map((step, i) => (
                  <motion.p
                    key={step.short}
                    className="lp-transform-detail"
                    animate={{ opacity: active === i ? 1 : 0, y: reduce ? 0 : active === i ? 0 : 12 }}
                    transition={{ duration: reduce ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
                    aria-hidden={active !== i}
                  >
                    {step.detail}
                  </motion.p>
                ))}
              </div>
            </div>

            <div className="lp-transform-map">
              <div className="lp-transform-svg-wrap">
                <svg viewBox="0 0 1000 220" className="lp-transform-svg" role="img" aria-label="A pathway moving through four phases: Understand, Determine, Prepare and Protect.">
                  <defs>
                    <linearGradient id="lp-route-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#a9864e" />
                      <stop offset="50%" stopColor="#f1d39b" />
                      <stop offset="100%" stopColor="#c8f065" />
                    </linearGradient>
                    <filter id="lp-route-glow" x="-20%" y="-50%" width="140%" height="200%">
                      <feGaussianBlur stdDeviation="8" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  <path d={ROUTE} fill="none" stroke="rgba(244,239,228,0.12)" strokeWidth="2" strokeDasharray="5 10" />
                  <motion.path
                    d={ROUTE}
                    fill="none"
                    stroke="url(#lp-route-gradient)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    filter="url(#lp-route-glow)"
                    style={reduce ? undefined : { pathLength }}
                  />

                  {NODE_X.map((x, i) => {
                    const on = active >= i;
                    return (
                      <g key={x}>
                        <circle cx={x} cy={NODE_Y[i]} r="25" fill="rgba(6,7,10,0.82)" stroke={on ? 'rgba(216,178,110,0.55)' : 'rgba(244,239,228,0.16)'} strokeWidth="1.5" />
                        <motion.circle
                          cx={x}
                          cy={NODE_Y[i]}
                          r="9"
                          fill={on ? '#e7c27c' : '#22211e'}
                          stroke={on ? '#fff1d4' : 'rgba(244,239,228,0.25)'}
                          strokeWidth="1.5"
                          animate={{ scale: active === i && !reduce ? [1, 1.28, 1] : 1 }}
                          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                          style={{ transformOrigin: `${x}px ${NODE_Y[i]}px` }}
                        />
                        <text x={x} y={NODE_Y[i] + 5} textAnchor="middle" fontSize="14" fill={on ? '#1b170d' : '#77736a'} fontFamily="'Geist Mono', monospace" fontWeight="600">
                          {i + 1}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="lp-transform-labels">
                {STEPS.map((step, i) => (
                  <div key={step.short} className={`lp-transform-label ${active === i ? 'is-active' : ''} ${active > i ? 'is-done' : ''}`}>
                    <span className="lp-transform-label-line" aria-hidden="true" />
                    <span className="lp-transform-label-index">0{i + 1}</span>
                    <span>{step.short}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lp-transform-foot" aria-hidden="true">
            <span>Scroll to move through the route</span>
            <span className="lp-transform-foot-rule" />
            <span>One connected thread</span>
          </div>
        </div>
      </div>
    </section>
  );
}
