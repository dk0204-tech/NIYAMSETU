import { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import {
  BadgeCheck,
  Bell,
  Calculator,
  ClipboardList,
  Compass,
  Factory,
  FileStack,
  FileText,
  FlaskConical,
  Layers,
  MapPin,
  Scale,
  type LucideIcon,
} from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';

interface FragmentDef {
  label: string;
  title: string;
  icon: LucideIcon;
}

const FRAGMENTS: FragmentDef[] = [
  { label: 'Business fact', title: 'Annual turnover', icon: Calculator },
  { label: 'Eligibility', title: 'Turnover band', icon: Scale },
  { label: 'Application', title: 'Form A', icon: FileText },
  { label: 'Premises', title: 'Lease deed', icon: MapPin },
  { label: 'Product', title: 'Category 14.2.1', icon: Layers },
  { label: 'Document', title: 'Layout plan', icon: FileStack },
  { label: 'Notification', title: 'Licensing update', icon: Bell },
  { label: 'Requirement', title: 'Water test report', icon: FlaskConical },
  { label: 'Identity', title: 'Authorised signatory', icon: BadgeCheck },
  { label: 'Operations', title: 'Capacity 300 kg/day', icon: Factory },
  { label: 'Evidence', title: 'Machinery list', icon: ClipboardList },
  { label: 'Decision', title: 'Next step', icon: Compass },
];

const SCATTER_DESKTOP: [number, number, number][] = [
  [65, 1, 8],
  [7, 9, -6],
  [69, 22, 5],
  [37, 30, -8],
  [3, 43, 7],
  [66, 53, -4],
  [25, 60, 6],
  [65, 76, 4],
  [39, 10, -9],
  [5, 28, 9],
  [43, 67, -7],
  [70, 39, 10],
];

const SCATTER_MOBILE: [number, number, number][] = [
  [50, 1, -5],
  [2, 10, 5],
  [50, 21, -4],
  [5, 30, 6],
  [48, 42, -5],
  [1, 52, 4],
  [47, 64, -4],
  [8, 76, 5],
  [52, 8, 5],
  [0, 22, -5],
  [50, 55, 4],
  [4, 42, -6],
];

function FragmentCard({
  def,
  index,
  converge,
  compact,
  reduce,
}: {
  def: FragmentDef;
  index: number;
  converge: MotionValue<number>;
  compact: boolean;
  reduce: boolean;
}) {
  const Icon = def.icon;
  const cols = compact ? 2 : 3;
  const finalX = compact ? [2, 52][index % cols] : [2, 35.5, 69][index % cols];
  const row = Math.floor(index / cols);
  const finalY = compact ? row * 16 : row * 24.5;
  const scatter = compact ? SCATTER_MOBILE[index] : SCATTER_DESKTOP[index];

  const left = useTransform(converge, (t) => `${scatter[0] + (finalX - scatter[0]) * t}%`);
  const top = useTransform(converge, (t) => `${scatter[1] + (finalY - scatter[1]) * t}%`);
  const rotate = useTransform(converge, (t) => scatter[2] * (1 - t));
  const scale = useTransform(converge, (t) => 0.9 + 0.1 * t);

  const staticStyle = reduce
    ? { left: `${finalX}%`, top: `${finalY}%`, rotate: 0, scale: 1 }
    : { left, top, rotate, scale };

  return (
    <motion.div className="lp-fragment" style={staticStyle} aria-hidden="true">
      <span className="lp-fragment-icon">
        <Icon size={14} strokeWidth={1.6} />
      </span>
      <span className="lp-fragment-copy">
        <span className="lp-fragment-label">{def.label}</span>
        <span className="lp-fragment-title">{def.title}</span>
      </span>
    </motion.div>
  );
}

/**
 * Section 01 — fragments of a regulatory journey, scattered at first and
 * gradually ordered into a clean dossier as the visitor scrolls.
 */
export function ProblemSection() {
  const ref = useRef<HTMLElement>(null);
  const compact = useMediaQuery('(max-width: 767px)');
  const reduce = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  const converge = useTransform(scrollYProgress, (value) => {
    const t = Math.min(1, Math.max(0, (value - 0.06) / 0.68));
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  });
  const lineProgress = useTransform(scrollYProgress, [0.42, 0.96], [0, 1]);
  const meterScale = useTransform(scrollYProgress, [0.02, 0.92], [0.04, 1]);

  return (
    <section id="problem" ref={ref} className="lp-problem" aria-labelledby="problem-title">
      <div className="lp-problem-sticky">
        <div className="lp-problem-haze" aria-hidden="true" />
        <div className="lp-container lp-problem-layout">
          <div className="lp-problem-copy">
            <p className="lp-kicker">
              <span>01</span>
              <i />
              The problem
            </p>
            <h2 id="problem-title" className="lp-h2 lp-problem-title">
              Government compliance shouldn&apos;t feel like navigating a <em>maze.</em>
            </h2>
            <p className="lp-lead">
              A form asks for one thing. A notification changes another. A document holds a fact nobody connected.
              The path is there — it is just buried in fragments.
            </p>
            <div className="lp-problem-meter" aria-hidden="true">
              <span>Fragmented</span>
              <span className="lp-meter-track">
                <motion.span
                  className="lp-meter-fill"
                  style={{ scaleY: reduce ? 1 : meterScale }}
                />
              </span>
              <span>Clear path</span>
            </div>
          </div>

          <div className="lp-problem-field">
            <svg className="lp-problem-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {[
                'M12 22 C 28 30, 36 48, 52 64 S 70 82, 88 76',
                'M32 12 C 40 28, 52 38, 58 56 S 68 72, 80 44',
                'M8 58 C 22 64, 34 72, 46 78 S 60 88, 74 84',
                'M44 18 C 50 32, 60 34, 72 30',
              ].map((d, i) => (
                <motion.path
                  key={d}
                  d={d}
                  fill="none"
                  stroke="rgba(216,178,110,0.36)"
                  strokeWidth="0.22"
                  strokeLinecap="round"
                  style={reduce ? undefined : { pathLength: lineProgress }}
                />
              ))}
            </svg>

            {FRAGMENTS.map((def, i) => (
              <FragmentCard key={def.title} def={def} index={i} converge={converge} compact={compact} reduce={reduce} />
            ))}

            <div className="lp-problem-counter" aria-hidden="true">
              <span>12 fragments</span>
              <span className="lp-problem-counter-line" />
              <span>one pathway</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
