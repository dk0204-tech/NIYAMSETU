import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Menu,
  Sparkles,
  X,
} from 'lucide-react';
import '@/styles/landing.css';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { LP_EASE, Reveal } from '@/components/landing/Reveal';
import { ProblemSection } from '@/components/landing/ProblemSection';
import { TransformationSection } from '@/components/landing/TransformationSection';
import { CapabilitiesSection } from '@/components/landing/CapabilitiesSection';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { ProductShowcase } from '@/components/landing/ProductShowcase';
import { TrustSection } from '@/components/landing/TrustSection';

const BridgeScene = lazy(() => import('@/components/landing/BridgeScene'));

const NAV_LINKS = [
  { label: 'Platform', href: '#platform' },
  { label: 'Capabilities', href: '#capabilities' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Trust', href: '#trust' },
];

/* ---------------------------------- Brand --------------------------------- */
function BrandMark({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link to="/" className="lp-brand" aria-label="NiyamSetu X — home" onClick={onNavigate}>
      <svg viewBox="0 0 36 36" className="lp-brand-mark" aria-hidden="true">
        <rect x="2.5" y="2.5" width="31" height="31" rx="9" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M8 24.5c0-7.4 4.5-12.4 10-12.4s10 5 10 12.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M6 24.5h24M12 24.5v-6.2M24 24.5v-6.2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="18" cy="12.1" r="1.6" fill="currentColor" />
      </svg>
      <span className="lp-brand-word">NiyamSetu <em>X</em></span>
    </Link>
  );
}

/* ---------------------------------- Header -------------------------------- */
function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <header className={`lp-nav ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}>
        <div className="lp-nav-shell">
          <div className="lp-container lp-nav-inner">
            <BrandMark />

            <nav className="lp-nav-links" aria-label="Primary">
              {NAV_LINKS.map((link) => (
                <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="lp-nav-actions">
              <Link to="/app" className="lp-nav-signin">Sign in</Link>
              <Link to="/app" className="lp-btn lp-btn--gold lp-btn--sm">
                Launch platform <ArrowUpRight size={14} strokeWidth={1.8} />
              </Link>
              <button
                type="button"
                className="lp-nav-menu"
                aria-label="Open menu"
                aria-expanded={open}
                aria-controls="lp-mobile-menu"
                onClick={() => setOpen(true)}
              >
                <Menu size={20} strokeWidth={1.6} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="lp-mobile-menu"
            className="lp-mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <div className="lp-mobile-menu-head">
              <BrandMark onNavigate={() => setOpen(false)} />
              <button type="button" className="lp-nav-menu is-close" aria-label="Close menu" onClick={() => setOpen(false)}>
                <X size={22} strokeWidth={1.6} />
              </button>
            </div>

            <nav className="lp-mobile-links" aria-label="Mobile primary">
              {NAV_LINKS.map((link, i) => (
                <motion.a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.06 + i * 0.05, duration: 0.4, ease: LP_EASE }}
                >
                  <span>0{i + 1}</span>
                  {link.label}
                  <ArrowUpRight size={18} strokeWidth={1.4} />
                </motion.a>
              ))}
            </nav>

            <div className="lp-mobile-menu-foot">
              <Link to="/app" className="lp-btn lp-btn--gold" onClick={() => setOpen(false)}>
                Launch platform <ArrowUpRight size={15} />
              </Link>
              <Link to="/app" className="lp-btn lp-btn--outline" onClick={() => setOpen(false)}>
                Sign in to the demo workspace
              </Link>
              <p>Demonstration only · Fictional data · Not an official FSSAI service</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------ Static fallback --------------------------- */
function HeroFallback({ compact }: { compact: boolean }) {
  const pages = [
    { x: 808, y: 256, w: 58, h: 78, r: -11, kind: 'business' as const },
    { x: 962, y: 536, w: 72, h: 96, r: 7, kind: 'business' as const },
    { x: 754, y: 628, w: 62, h: 86, r: 5, kind: 'business' as const },
    { x: 1376, y: 236, w: 60, h: 82, r: 9, kind: 'regulation' as const },
    { x: 1452, y: 486, w: 68, h: 92, r: -8, kind: 'regulation' as const },
    { x: 1322, y: 664, w: 52, h: 72, r: 12, kind: 'regulation' as const },
  ];

  return (
    <div className="lp-hero-fallback" aria-hidden="true">
      <svg
        viewBox={compact ? '930 0 490 900' : '0 0 1600 900'}
        preserveAspectRatio="xMidYMid slice"
        className="lp-hero-fallback-svg"
      >
        <defs>
          <radialGradient id="lp-fb-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f1c57b" stopOpacity="0.62" />
            <stop offset="38%" stopColor="#b78545" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#06070a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="lp-fb-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e0b56e" stopOpacity="0" />
            <stop offset="52%" stopColor="#e0b56e" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#e0b56e" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="lp-fb-deck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#17140f" />
            <stop offset="100%" stopColor="#06070a" />
          </linearGradient>
        </defs>

        <rect width="1600" height="900" fill="#06070a" />
        <rect y="250" width="1600" height="430" fill="url(#lp-fb-haze)" />
        <ellipse cx="1180" cy="435" rx="500" ry="310" fill="url(#lp-fb-glow)" />

        <path d="M 1008 900 L 1150 480 L 1211 480 L 1512 900 Z" fill="url(#lp-fb-deck)" stroke="rgba(216,178,110,0.18)" strokeWidth="1.5" />
        <path d="M 1026 900 L 1153 487 M 1500 900 L 1207 487" fill="none" stroke="rgba(216,178,110,0.48)" strokeWidth="2" />
        <path d="M 1258 900 C 1218 762 1228 652 1186 562 S 1175 504 1180 474" fill="none" stroke="#e7c27c" strokeWidth="2.4" strokeLinecap="round" />

        {[0.1, 0.22, 0.36, 0.52, 0.7, 0.9].map((d) => {
          const baseY = 476 + d * d * 370;
          const rx = 26 + d * 315;
          const ry = 20 + d * 240;
          return (
            <path
              key={d}
              d={`M ${1180 - rx} ${baseY} A ${rx} ${ry} 0 0 1 ${1180 + rx} ${baseY}`}
              fill="none"
              stroke="#d8b26e"
              strokeOpacity={0.18 + d * 0.2}
              strokeWidth={1 + d * 1.1}
            />
          );
        })}

        {pages.map((page, i) => {
          const stroke = page.kind === 'business' ? 'rgba(244,239,228,0.48)' : 'rgba(216,178,110,0.58)';
          const fill = page.kind === 'business' ? 'rgba(244,239,228,0.05)' : 'rgba(216,178,110,0.07)';
          return (
            <g key={i} transform={`translate(${page.x} ${page.y}) rotate(${page.r} ${page.w / 2} ${page.h / 2})`}>
              <rect width={page.w} height={page.h} fill={fill} stroke={stroke} strokeWidth="1.2" />
              <rect x="8" y="10" width={page.w * 0.46} height="4" fill={stroke} opacity="0.8" />
              {[0, 1, 2, 3].map((line) => (
                <rect key={line} x="8" y={22 + line * 7} width={page.w * (0.72 - line * 0.08)} height="2" fill={stroke} opacity="0.38" />
              ))}
              {page.kind === 'regulation' && <circle cx={page.w - 14} cy={page.h - 15} r="7" fill="none" stroke="rgba(216,178,110,0.8)" strokeWidth="1.4" />}
            </g>
          );
        })}

        {[[1080, 250, 2], [1260, 330, 1.4], [1150, 600, 2.2], [1330, 540, 1.3], [1210, 780, 1.7], [950, 420, 1.2], [1390, 380, 1.8]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#f8dfae" opacity="0.72" />
        ))}
      </svg>
    </div>
  );
}

/* ------------------------------- Hero section ----------------------------- */
function HeroSection() {
  const heroRef = useRef<HTMLElement>(null);
  const compact = useMediaQuery('(max-width: 767px)');
  const reduce = useReducedMotion() ?? false;
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -96]);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.72, 1], [1, 0.76, 0]);

  useEffect(() => {
    try {
      const probe = document.createElement('canvas');
      const context = probe.getContext('webgl2') || probe.getContext('webgl');
      setWebgl(Boolean(context));
    } catch {
      setWebgl(false);
    }
  }, []);

  const handleReady = useCallback(() => setSceneReady(true), []);
  const handleError = useCallback(() => {
    setSceneFailed(true);
    setSceneReady(false);
  }, []);

  const showScene = webgl === true && !sceneFailed;

  return (
    <section ref={heroRef} className={`lp-hero ${sceneReady ? 'is-live' : ''}`} aria-labelledby="hero-title">
      <div className="lp-hero-stage">
        <HeroFallback compact={compact} />
        {showScene && (
          <div className="lp-bridge-layer">
            <Suspense fallback={null}>
              <BridgeScene onReady={handleReady} onError={handleError} />
            </Suspense>
          </div>
        )}
        <div className="lp-hero-scrim" aria-hidden="true" />
        <div className="lp-hero-grain noise" aria-hidden="true" />
      </div>

      <div className="lp-hero-aside" aria-hidden="true">
        Intelligence that bridges business and government
      </div>

      <div className="lp-container lp-hero-inner">
        <motion.div className="lp-hero-copy" style={reduce ? undefined : { y: copyY, opacity: copyOpacity }}>
          <motion.p
            className="lp-kicker lp-hero-kicker"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease: LP_EASE }}
          >
            <span>NiyamSetu X</span>
            <i />
            Regulatory intelligence for India
          </motion.p>

          <h1 id="hero-title" className="lp-hero-title">
            <span className="lp-line-mask">
              <motion.span
                className="lp-line"
                initial={reduce ? false : { y: '113%' }}
                animate={{ y: '0%' }}
                transition={{ duration: 1.05, delay: 0.2, ease: LP_EASE }}
              >
                Complex regulations.
              </motion.span>
            </span>
            <span className="lp-line-mask">
              <motion.span
                className="lp-line lp-hero-em"
                initial={reduce ? false : { y: '113%' }}
                animate={{ y: '0%' }}
                transition={{ duration: 1.05, delay: 0.34, ease: LP_EASE }}
              >
                A clearer path forward.
              </motion.span>
            </span>
          </h1>

          <motion.p
            className="lp-hero-lead"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.6, ease: LP_EASE }}
          >
            An intelligent regulatory navigator that helps Indian businesses understand requirements, determine their next steps and prepare with confidence.
          </motion.p>

          <motion.div
            className="lp-hero-ctas"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.74, ease: LP_EASE }}
          >
            <a href="#platform" className="lp-btn lp-btn--gold lp-btn--lg">
              Explore NiyamSetu <ArrowDown size={16} strokeWidth={1.8} />
            </a>
            <Link to="/app" className="lp-btn lp-btn--outline lp-btn--lg">
              Experience the platform <ArrowUpRight size={16} strokeWidth={1.8} />
            </Link>
          </motion.div>
        </motion.div>
      </div>

      <div className="lp-hero-foot">
        <div className="lp-container lp-hero-foot-inner">
          <span>Built for Indian MSMEs</span>
          <span className="lp-hero-foot-rule" aria-hidden="true" />
          <span>Deterministic rules</span>
          <span className="lp-hero-foot-rule" aria-hidden="true" />
          <span>Evidence-backed</span>
          <span className="lp-hero-foot-rule" aria-hidden="true" />
          <span>Demo environment</span>
          <a href="#problem" className="lp-hero-scroll">
            Scroll to trace the path <ArrowDown size={12} strokeWidth={1.8} />
          </a>
        </div>
      </div>
    </section>
  );
}

/* -------------------------- Product visual for 03 ------------------------- */
function PlatformPreview() {
  return (
    <div className="lp-preview-wrap">
      <div className="lp-preview-glow" aria-hidden="true" />
      <div className="lp-platform-preview">
        <div className="lp-preview-top">
          <span className="lp-browser-dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="lp-preview-case">NiyamSetu X / Case NSX-2026-00417</span>
          <span className="lp-preview-live"><i /> Demo case</span>
        </div>

        <div className="lp-preview-body">
          <div className="lp-preview-col lp-preview-profile">
            <p className="lp-mini-label">Business twin · v1</p>
            <h3>Annapurna Foods <em>Pvt. Ltd.</em></h3>
            <p className="lp-preview-sub">Food manufacturing · Telangana</p>
            <dl className="lp-preview-dl">
              <div><dt>Annual turnover</dt><dd>₹1.20 crore</dd></div>
              <div><dt>Capacity</dt><dd>300 kg/day</dd></div>
              <div><dt>Product category</dt><dd>Savoury snacks</dd></div>
            </dl>
          </div>

          <div className="lp-preview-col lp-preview-compiler">
            <p className="lp-mini-label">Deterministic ruleset</p>
            <span className="lp-preview-ruleset">fssai-general-demo@2.1.0</span>
            <div className="lp-preview-rule-list">
              <div><span><Check size={11} /> R-FSSAI-001</span><em>Licensing band</em></div>
              <div><span><Check size={11} /> R-FSSAI-004</span><em>Classification gate</em></div>
              <div><span><Check size={11} /> R-FSSAI-020</span><em>Product approval</em></div>
            </div>
            <div className="lp-preview-connectors" aria-hidden="true">
              <span /><span /><span />
            </div>
            <p className="lp-preview-note">
              <Sparkles size={12} /> Same facts + same ruleset = same pathway
            </p>
          </div>

          <div className="lp-preview-col lp-preview-decision">
            <p className="lp-mini-label">Candidate pathway</p>
            <div className="lp-preview-pathway">
              <h3>Registration</h3>
              <div className="lp-chip-row">
                <span className="lp-chip lp-chip--gold">Form A</span>
                <span className="lp-chip">Conditional</span>
              </div>
            </div>
            <div className="lp-preview-stats">
              <div><strong>7<span>/8</span></strong><p>requirements met</p></div>
              <div><strong>7<span>/7</span></strong><p>documents validated</p></div>
            </div>
            <Link to="/app/regulatory" className="lp-preview-link">
              Inspect decision trace <ArrowUpRight size={14} strokeWidth={1.7} />
            </Link>
          </div>
        </div>

        <div className="lp-preview-foot">
          <span><span className="lp-dot" /> 13 confirmed facts</span>
          <span>Versioned evidence attached</span>
          <span>Human review available</span>
        </div>
      </div>
    </div>
  );
}

function PlatformIntro() {
  return (
    <section id="platform" className="lp-section lp-platform" aria-labelledby="platform-title">
      <div className="lp-container">
        <div className="lp-platform-grid">
          <Reveal className="lp-platform-copy">
            <p className="lp-kicker">
              <span>03</span>
              <i />
              The platform
            </p>
            <h2 id="platform-title" className="lp-h2">
              Meet your intelligent <em>regulatory navigator.</em>
            </h2>
            <p className="lp-lead">
              NiyamSetu X builds a structured model of the business, interprets official requirements through versioned rules and prepares an evidence-backed readiness journey — so every next step is explainable.
            </p>

            <div className="lp-platform-points">
              <div>
                <span>01</span>
                <h3>Understands the business</h3>
                <p>Conversations and documents become confirmed facts, not loose notes.</p>
              </div>
              <div>
                <span>02</span>
                <h3>Interprets requirements</h3>
                <p>Versioned rules read the model and show the reason behind each condition.</p>
              </div>
              <div>
                <span>03</span>
                <h3>Prepares the path</h3>
                <p>Every open requirement, document and piece of evidence has a place.</p>
              </div>
            </div>
          </Reveal>

          <Reveal className="lp-platform-visual" delay={0.08} y={34}>
            <PlatformPreview />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ Final pathway ----------------------------- */
function FinalPathway() {
  return (
    <div className="lp-final-art" aria-hidden="true">
      <svg viewBox="0 0 1600 760" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="lp-final-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f0c47b" stopOpacity="0.48" />
            <stop offset="42%" stopColor="#b98645" stopOpacity="0.17" />
            <stop offset="100%" stopColor="#06070a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="lp-final-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e7b45a" stopOpacity="0" />
            <stop offset="50%" stopColor="#e7b45a" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#e7b45a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="lp-final-deck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#18140e" />
            <stop offset="100%" stopColor="#06070a" />
          </linearGradient>
        </defs>

        <rect width="1600" height="760" fill="#06070a" />
        <rect y="170" width="1600" height="460" fill="url(#lp-final-haze)" />
        <ellipse cx="800" cy="360" rx="620" ry="300" fill="url(#lp-final-glow)" />

        <path d="M 510 760 L 752 350 L 848 350 L 1090 760 Z" fill="url(#lp-final-deck)" stroke="rgba(216,178,110,0.17)" strokeWidth="1.4" />
        <path d="M 534 760 L 758 356 M 1066 760 L 842 356" fill="none" stroke="rgba(216,178,110,0.42)" strokeWidth="2" />
        <path d="M 800 760 C 770 630 822 512 797 420 S 800 372 800 348" fill="none" stroke="#f1c57b" strokeWidth="2.4" strokeLinecap="round" />

        {[0.08, 0.2, 0.34, 0.5, 0.68, 0.88].map((d) => {
          const baseY = 355 + d * d * 350;
          const rx = 30 + d * 420;
          const ry = 22 + d * 250;
          return (
            <path
              key={d}
              d={`M ${800 - rx} ${baseY} A ${rx} ${ry} 0 0 1 ${800 + rx} ${baseY}`}
              fill="none"
              stroke="#d8b26e"
              strokeOpacity={0.14 + d * 0.18}
              strokeWidth={1 + d * 1.1}
            />
          );
        })}

        <path d="M 0 720 L 560 360 M 1600 720 L 1040 360" fill="none" stroke="rgba(216,178,110,0.1)" strokeWidth="1" />
        <path d="M 0 610 L 560 345 M 1600 610 L 1040 345" fill="none" stroke="rgba(216,178,110,0.07)" strokeWidth="1" />

        {[[660, 430, 1.7, 0.65], [736, 310, 1.2, 0.5], [884, 290, 1.4, 0.55], [932, 470, 1.8, 0.65], [800, 240, 2, 0.75], [690, 560, 1.4, 0.5], [906, 596, 1.3, 0.45], [552, 320, 1.2, 0.4], [1040, 336, 1.3, 0.45]].map(([x, y, r, o], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#f7dfb0" opacity={o} />
        ))}
      </svg>
    </div>
  );
}

function FinalCta() {
  return (
    <section id="launch" className="lp-final" aria-labelledby="final-title">
      <FinalPathway />
      <div className="lp-final-scrim" aria-hidden="true" />
      <div className="lp-container lp-final-content">
        <Reveal>
          <p className="lp-kicker lp-final-kicker">
            <span>08</span>
            <i />
            Begin
          </p>
          <h2 id="final-title" className="lp-h2 lp-final-title">
            Make your next regulatory step <em>a clearer one.</em>
          </h2>
          <p className="lp-lead lp-final-lead">
            Explore a more intelligent way to understand and prepare for government requirements.
          </p>
          <div className="lp-final-ctas">
            <Link to="/app" className="lp-btn lp-btn--gold lp-btn--lg">
              Launch NiyamSetu <ArrowUpRight size={16} strokeWidth={1.8} />
            </Link>
            <a href="#how-it-works" className="lp-btn lp-btn--outline lp-btn--lg">
              Explore how it works <ArrowDown size={15} strokeWidth={1.8} />
            </a>
          </div>
          <p className="lp-final-small">Demo workspace · fictional data · no account required</p>
        </Reveal>
      </div>

      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-grid">
            <div className="lp-footer-brand">
              <BrandMark />
              <p>Intelligence that bridges business and government.</p>
              <span>Built for Indian MSMEs. Designed for clarity.</span>
            </div>

            <div className="lp-footer-col">
              <h4>Explore</h4>
              {NAV_LINKS.map((link) => (
                <a key={link.href} href={link.href}>{link.label}</a>
              ))}
              <a href="#showcase">Product showcase</a>
            </div>

            <div className="lp-footer-col">
              <h4>Workspace</h4>
              <Link to="/app/dashboard">Overview</Link>
              <Link to="/app/consultation">Voice consultation</Link>
              <Link to="/app/business-twin">Business twin</Link>
              <Link to="/app/regulatory">Regulatory intelligence</Link>
              <Link to="/app/documents">Documents</Link>
              <Link to="/app/simulator">Scenario simulator</Link>
            </div>

            <div className="lp-footer-col">
              <h4>Enter</h4>
              <Link to="/app">Launch platform</Link>
              <Link to="/app/readiness">Readiness workspace</Link>
              <Link to="/app/research-lab">Research lab</Link>
              <Link to="/app/escalations">Escalation centre</Link>
              <Link to="/app/settings">Settings</Link>
            </div>
          </div>

          <div className="lp-footer-bottom">
            <span>© 2026 NiyamSetu X. Demonstration only.</span>
            <span>Fictional data · Not an official FSSAI service · Does not grant licences, approvals or registrations.</span>
          </div>
        </div>
      </footer>
    </section>
  );
}

/* ---------------------------------- Page ---------------------------------- */
export function Landing() {
  return (
    <div className="lp">
      <LandingNav />
      <main id="lp-main">
        <HeroSection />
        <ProblemSection />
        <TransformationSection />
        <PlatformIntro />
        <CapabilitiesSection />
        <HowItWorks />
        <ProductShowcase />
        <TrustSection />
        <FinalCta />
      </main>
    </div>
  );
}
