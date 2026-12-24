import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Files,
  Fingerprint,
  MessageCircle,
  Scale,
  type LucideIcon,
} from 'lucide-react';
import { Reveal } from './Reveal';

const STEPS: { title: string; copy: string; icon: LucideIcon; tags: string[] }[] = [
  {
    title: 'Tell us about your business.',
    copy: 'Speak or type in Telugu, Hindi, English, or a mix. Facts are extracted from the conversation and shown to you for confirmation before they are saved.',
    icon: MessageCircle,
    tags: ['Telugu, Hindi, English or a mix', 'Facts confirmed by you'],
  },
  {
    title: 'Build your business profile.',
    copy: 'Every confirmed fact becomes a versioned part of the business twin, with provenance attached to the field it came from.',
    icon: Fingerprint,
    tags: ['Versioned twin', 'Provenance on every fact'],
  },
  {
    title: 'Determine the regulatory pathway.',
    copy: 'A deterministic ruleset reads the confirmed model and returns a candidate pathway with a traceable reason for every triggered condition.',
    icon: Scale,
    tags: ['Deterministic ruleset', 'Full decision trace'],
  },
  {
    title: 'Verify requirements and documents.',
    copy: 'Documents are extracted, compared with the twin and checked for presence, consistency, gaps and conflicts.',
    icon: Files,
    tags: ['Presence and consistency checks', 'Gaps and conflicts flagged'],
  },
  {
    title: 'Prepare your readiness decision pack.',
    copy: 'Open items, evidence, versions and the decision trail are collected in one readiness pack you can review and export for this demo case.',
    icon: ClipboardCheck,
    tags: ['Evidence attached', 'Demo report export'],
  },
];

/**
 * Section 05 — the end-to-end workflow. A hairline route fills as the visitor
 * moves through the five connected steps.
 */
export function HowItWorks() {
  const flowRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: flowRef, offset: ['start 72%', 'end 58%'] });
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section id="how-it-works" className="lp-section lp-how" aria-labelledby="how-title">
      <div className="lp-container">
        <Reveal className="lp-how-head">
          <div>
            <p className="lp-kicker">
              <span>05</span>
              <i />
              How it works
            </p>
            <h2 id="how-title" className="lp-h2">
              A complicated journey. <em>One connected experience.</em>
            </h2>
          </div>
          <p className="lp-lead">
            From a first sentence to a readiness decision pack, every step builds on the same confirmed model and the same versioned rules.
          </p>
        </Reveal>

        <div className="lp-how-flow" ref={flowRef}>
          <div className="lp-how-rail" aria-hidden="true">
            <motion.span style={{ scaleY: reduce ? 1 : fill }} />
          </div>

          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <Reveal key={step.title} className="lp-how-step" delay={i * 0.04} amount={0.25}>
                <div className="lp-how-index">
                  <span>0{i + 1}</span>
                  <i aria-hidden="true" />
                </div>
                <div className="lp-how-icon" aria-hidden="true">
                  <Icon size={19} strokeWidth={1.5} />
                </div>
                <div className="lp-how-copy">
                  <h3>{step.title}</h3>
                  <p>{step.copy}</p>
                  <div className="lp-chip-row">
                    {step.tags.map((tag) => (
                      <span key={tag} className="lp-chip">{tag}</span>
                    ))}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal className="lp-how-end" y={20}>
          <span className="lp-how-end-icon" aria-hidden="true"><CheckCircle2 size={20} strokeWidth={1.5} /></span>
          <div>
            <p className="lp-mini-label">Output</p>
            <h3>A readiness decision pack</h3>
            <p>One clear record of the candidate pathway, the open items, the evidence and the ruleset that produced it.</p>
          </div>
          <Link to="/app" className="lp-text-link">
            See the workspace <ArrowUpRight size={15} strokeWidth={1.7} />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
