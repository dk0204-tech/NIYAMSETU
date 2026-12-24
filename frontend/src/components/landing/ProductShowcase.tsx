import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  AudioLines,
  Files,
  Fingerprint,
  GitCompareArrows,
  LayoutDashboard,
  MoveHorizontal,
  Scale,
  type LucideIcon,
} from 'lucide-react';
import { Reveal } from './Reveal';

const FRAME_WIDTH = 1440;
const FRAME_HEIGHT = 900;
const MOBILE_QUERY = '(max-width: 767px)';
/* On phones the preview is panned and zoomed into the workspace content instead of
   shrinking the whole desktop screen into an unreadable thumbnail. */
const MOBILE_FOCUS_WIDTH = 620;
const MOBILE_FOCUS_X = 262;

interface ScreenDef {
  id: string;
  index: string;
  label: string;
  short: string;
  route: string;
  icon: LucideIcon;
  caption: string;
}

const SCREENS: ScreenDef[] = [
  {
    id: 'dashboard',
    index: '01',
    label: 'Intelligence dashboard',
    short: 'Dashboard',
    route: '/app/dashboard',
    icon: LayoutDashboard,
    caption: 'The command centre: live candidate pathway, readiness, workflow and the actions that need attention.',
  },
  {
    id: 'consultation',
    index: '02',
    label: 'Voice consultation workspace',
    short: 'Voice',
    route: '/app/consultation',
    icon: AudioLines,
    caption: 'A calm space for Telugu, Hindi, English or code-mixed conversations — with every extracted fact confirmed by the owner.',
  },
  {
    id: 'business-twin',
    index: '03',
    label: 'Digital business twin',
    short: 'Business twin',
    route: '/app/business-twin',
    icon: Fingerprint,
    caption: 'A versioned model of the business where facts, documents and evidence keep their provenance.',
  },
  {
    id: 'regulatory',
    index: '04',
    label: 'Regulatory decision room',
    short: 'Regulatory',
    route: '/app/regulatory',
    icon: Scale,
    caption: 'The candidate pathway and a decision trace that opens at every step from fact to rule to outcome.',
  },
  {
    id: 'documents',
    index: '05',
    label: 'Document intelligence workspace',
    short: 'Documents',
    route: '/app/documents',
    icon: Files,
    caption: 'Extraction, comparison and validation in one inspection view — what is present, what is missing and what needs review.',
  },
  {
    id: 'simulator',
    index: '06',
    label: 'Scenario simulator',
    short: 'Simulator',
    route: '/app/simulator',
    icon: GitCompareArrows,
    caption: 'A safe what-if room. Change business facts and watch a deterministic ruleset explain the difference.',
  },
];

/**
 * Section 06 — real product presentation. Each tab loads the actual NiyamSetu X
 * route inside a scaled browser frame. No invented screens or mock interfaces.
 */
export function ProductShowcase() {
  const [activeId, setActiveId] = useState(SCREENS[0].id);
  const [loaded, setLoaded] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [isPhone, setIsPhone] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches,
  );
  const [scale, setScale] = useState(() => {
    if (typeof window === 'undefined') return 0.72;
    const available = Math.min(window.innerWidth - 36, FRAME_WIDTH);
    return window.matchMedia(MOBILE_QUERY).matches
      ? Math.min(0.66, Math.max(0.5, available / MOBILE_FOCUS_WIDTH))
      : available / FRAME_WIDTH;
  });
  const active = SCREENS.find((screen) => screen.id === activeId) ?? SCREENS[0];

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return undefined;
    const query = window.matchMedia(MOBILE_QUERY);
    const measure = () => {
      const phone = query.matches;
      setIsPhone(phone);
      setScale(
        phone
          ? Math.min(0.66, Math.max(0.5, node.clientWidth / MOBILE_FOCUS_WIDTH))
          : Math.max(0.1, node.clientWidth / FRAME_WIDTH),
      );
    };
    measure();
    query.addEventListener('change', measure);
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      query.removeEventListener('change', measure);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    node.scrollLeft = isPhone ? Math.round(MOBILE_FOCUS_X * scale) : 0;
  }, [activeId, isPhone, scale]);

  const choose = (id: string) => {
    if (id === activeId) return;
    setLoaded(false);
    setActiveId(id);
  };

  return (
    <section id="showcase" className="lp-section lp-showcase" aria-labelledby="showcase-title">
      <div className="lp-container">
        <Reveal className="lp-showcase-head">
          <div>
            <p className="lp-kicker">
              <span>06</span>
              <i />
              Product showcase
            </p>
            <h2 id="showcase-title" className="lp-h2">
              A workspace that <em>shows its work.</em>
            </h2>
          </div>
          <p className="lp-lead">
            Live previews of the actual NiyamSetu X workspace. Switch between the six rooms where a regulatory decision takes shape.
          </p>
        </Reveal>

        <Reveal className="lp-showcase-tabs-wrap" y={18}>
          <div className="lp-showcase-tabs" role="tablist" aria-label="Product screens">
            {SCREENS.map((screen) => {
              const Icon = screen.icon;
              const selected = screen.id === activeId;
              return (
                <button
                  key={screen.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="lp-showcase-panel"
                  onClick={() => choose(screen.id)}
                  className={`lp-showcase-tab ${selected ? 'is-active' : ''}`}
                >
                  <span className="lp-showcase-tab-index">{screen.index}</span>
                  <Icon size={14} strokeWidth={1.6} />
                  <span>{screen.short}</span>
                </button>
              );
            })}
          </div>
        </Reveal>

        <Reveal className="lp-showcase-stage" y={28}>
          <div className="lp-showcase-glow" aria-hidden="true" />
          <div className="lp-browser">
            <div className="lp-browser-bar">
              <span className="lp-browser-dots" aria-hidden="true"><i /><i /><i /></span>
              <span className="lp-browser-url">
                <span className="lp-browser-lock" aria-hidden="true" />
                niyamsetu-x / app / {active.id}
              </span>
              <span className="lp-browser-flag">Demo workspace</span>
            </div>

            <div className="lp-showcase-view">
              <div id="lp-showcase-panel" role="tabpanel" aria-label={active.label} className="lp-showcase-viewport" ref={viewportRef}>
                <div
                  className="lp-showcase-canvas"
                  style={{ width: `${FRAME_WIDTH * scale}px`, height: `${FRAME_HEIGHT * scale}px` }}
                >
                  <iframe
                    key={active.route}
                    src={active.route}
                    title={`${active.label} — live preview of the NiyamSetu X workspace`}
                    className="lp-showcase-iframe"
                    style={{
                      width: `${FRAME_WIDTH}px`,
                      height: `${FRAME_HEIGHT}px`,
                      transform: `scale(${scale})`,
                    }}
                    loading="lazy"
                    tabIndex={-1}
                    onLoad={() => setLoaded(true)}
                  />
                </div>
              </div>

              <AnimatePresence>
                {!loaded && (
                  <motion.div
                    className="lp-showcase-loader"
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35 }}
                  >
                    <span className="lp-loader-ring" aria-hidden="true" />
                    <span>Loading live workspace</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="lp-showcase-frame-tint" aria-hidden="true" />
            </div>
          </div>

          <p className="lp-showcase-pan-hint">
            <MoveHorizontal size={14} strokeWidth={1.6} aria-hidden="true" />
            Swipe the live preview to explore
          </p>

          <div className="lp-showcase-caption">
            <div>
              <p className="lp-showcase-caption-index">{active.index} / 06 · Live workspace preview</p>
              <h3>{active.label}</h3>
              <p>{active.caption}</p>
            </div>
            <Link to={active.route} className="lp-text-link">
              Open this workspace <ArrowUpRight size={15} strokeWidth={1.7} />
            </Link>
          </div>
          <p className="lp-showcase-note">
            Previews run the real application in a scaled frame. The workspace uses fictional demonstration data.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
