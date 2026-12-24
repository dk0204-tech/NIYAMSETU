import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  CheckCircle2,
  Database,
  FileCheck2,
  FileCode2,
  FileText,
  Fingerprint,
  GitCompareArrows,
  Scale,
  ShieldQuestion,
  Sparkles,
} from 'lucide-react';
import { Reveal } from './Reveal';

/* ---------------------------------- Voice --------------------------------- */
const VOICE_SAMPLES = {
  te: {
    tab: 'Telugu + English',
    tag: 'te-IN · code-mixed',
    text: '“Nenu Hyderabad lo snacks manufacture chesthunna. Annual turnover one crore twenty lakhs.”',
    facts: ['Manufacturing', 'Telangana', '₹1.20 crore'],
  },
  hi: {
    tab: 'Hindi + English',
    tag: 'hi-IN · code-mixed',
    text: '“Hum Telangana mein namkeen banate hain. Saal ka turnover ek crore bees lakh hai.”',
    facts: ['Food manufacturing', 'Telangana', '₹1.20 crore'],
  },
  en: {
    tab: 'English',
    tag: 'en-IN',
    text: '“We manufacture packaged namkeen in Telangana. Annual turnover is one crore twenty lakh rupees.”',
    facts: ['Packaged namkeen', 'Telangana', '₹1.20 crore'],
  },
} as const;

const WAVE_BARS = [26, 44, 70, 42, 88, 56, 36, 64, 92, 58, 38, 76, 48, 86, 58, 34, 68, 94, 52, 40, 78, 60, 32, 82, 48, 66, 90, 44, 36, 74, 56, 84, 42, 60, 30];

function VoiceVisual() {
  const [lang, setLang] = useState<keyof typeof VOICE_SAMPLES>('te');
  const sample = VOICE_SAMPLES[lang];

  return (
    <div className="lp-visual lp-voice">
      <div className="lp-visual-head">
        <span className="lp-visual-tag"><span className="lp-dot" /> Voice intelligence</span>
        <div className="lp-voice-tabs" role="tablist" aria-label="Voice sample language">
          {(Object.keys(VOICE_SAMPLES) as (keyof typeof VOICE_SAMPLES)[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={lang === key}
              onClick={() => setLang(key)}
              className={lang === key ? 'is-active' : ''}
            >
              {VOICE_SAMPLES[key].tab}
            </button>
          ))}
        </div>
      </div>

      <div className="lp-voice-stage" aria-hidden="true">
        <div className="lp-voice-rings"><i /><i /><i /></div>
        <span className="lp-voice-mic"><AudioLines size={20} strokeWidth={1.6} /></span>
        <div className="lp-voice-wave">
          {WAVE_BARS.map((h, i) => (
            <span
              key={i}
              style={{ '--bar': `${h}%`, '--delay': `${(i % 9) * 0.09}s` } as CSSProperties}
            />
          ))}
        </div>
        <span className="lp-voice-time">00:14 <i /> listening</span>
      </div>

      <div className="lp-voice-transcript">
        <div className="lp-visual-row">
          <span className="lp-mini-label">Live transcript</span>
          <span className="lp-mini-tag">{sample.tag}</span>
        </div>
        <p className="lp-voice-quote">{sample.text}</p>
        <div className="lp-chip-row">
          <span className="lp-chip-label">Facts extracted</span>
          {sample.facts.map((fact) => (
            <span key={fact} className="lp-chip lp-chip--gold">{fact}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- Twin ---------------------------------- */
const TWIN_FACTS = [
  { id: 'turnover', label: 'Turnover', value: '₹1.20 crore', source: 'Owner-confirmed · Voice consultation', x: 16, y: 18 },
  { id: 'capacity', label: 'Capacity', value: '300 kg/day', source: 'Extracted · Machinery & equipment list', x: 84, y: 16 },
  { id: 'premises', label: 'Premises', value: '1 · Telangana', source: 'Extracted · Registered lease deed', x: 86, y: 52 },
  { id: 'ingredients', label: 'Ingredients', value: '4 standardised', source: 'Extracted · Product list declaration', x: 70, y: 82 },
  { id: 'product', label: 'Product', value: 'Savoury snacks', source: 'Inferred + confirmed by owner', x: 26, y: 84 },
  { id: 'classification', label: 'Classification', value: 'Confirmed', source: 'Owner confirmation, 18 Dec 2026', x: 14, y: 54 },
];

function TwinVisual() {
  const [activeId, setActiveId] = useState('turnover');
  const active = TWIN_FACTS.find((fact) => fact.id === activeId) ?? TWIN_FACTS[0];

  return (
    <div className="lp-visual lp-twin">
      <div className="lp-visual-head">
        <span className="lp-visual-tag"><Fingerprint size={12} strokeWidth={1.7} /> Business digital twin</span>
        <span className="lp-mini-tag">Twin v1 · 13 confirmed facts</span>
      </div>

      <div className="lp-twin-stage">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="lp-twin-lines" aria-hidden="true">
          {TWIN_FACTS.map((fact) => (
            <line
              key={fact.id}
              x1="50"
              y1="50"
              x2={fact.x}
              y2={fact.y}
              vectorEffect="non-scaling-stroke"
              className={fact.id === activeId ? 'is-active' : ''}
            />
          ))}
          <circle cx="50" cy="50" r="1.2" className="lp-twin-line-dot" vectorEffect="non-scaling-stroke" />
        </svg>

        <div className="lp-twin-hub">
          <span className="lp-twin-hub-ring" aria-hidden="true" />
          <span className="lp-twin-hub-mark" aria-hidden="true">AF</span>
          <strong>Annapurna Foods</strong>
          <small>Business twin</small>
        </div>

        {TWIN_FACTS.map((fact) => (
          <button
            key={fact.id}
            type="button"
            className={`lp-twin-node ${fact.id === activeId ? 'is-active' : ''}`}
            style={{ left: `${fact.x}%`, top: `${fact.y}%` } as CSSProperties}
            onClick={() => setActiveId(fact.id)}
            aria-pressed={fact.id === activeId}
          >
            <span>{fact.label}</span>
            <strong>{fact.value}</strong>
          </button>
        ))}
      </div>

      <div className="lp-twin-detail" aria-live="polite">
        <div>
          <p className="lp-mini-label">Selected fact</p>
          <p className="lp-twin-detail-title">{active.label} <span>— {active.value}</span></p>
        </div>
        <div className="lp-twin-detail-source">
          <Database size={13} strokeWidth={1.6} />
          <span>{active.source}</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Compiler -------------------------------- */
const COMPILER_CLAUSES = [
  {
    clause: 'Clause 4.2 · Licensing band',
    quote: 'The annual turnover of the business determines the applicable licensing band.',
    ruleId: 'R-FSSAI-001',
    rule: 'Licensing band',
    output: '₹1.5 crore or below → Registration (Form A)',
    state: 'Active · seeded rule',
  },
  {
    clause: 'Clause 7.1 · Classification gate',
    quote: 'The product category must be confirmed before the candidate pathway can be finalised.',
    ruleId: 'R-FSSAI-004',
    rule: 'Classification gate',
    output: 'Unresolved classification → clarification requested',
    state: 'Active · seeded rule',
  },
  {
    clause: 'Clause 9.4 · Product approval',
    quote: 'A non-specified food product requires separate product approval before the pathway is complete.',
    ruleId: 'R-FSSAI-020',
    rule: 'Product approval prerequisite',
    output: 'Approval missing → conditional · unmet prerequisite',
    state: 'Active · human approved',
  },
];

function CompilerVisual() {
  const [active, setActive] = useState(0);
  const current = COMPILER_CLAUSES[active];

  return (
    <div className="lp-visual lp-compiler">
      <div className="lp-visual-head">
        <span className="lp-visual-tag"><FileCode2 size={12} strokeWidth={1.7} /> Regulatory compiler</span>
        <span className="lp-mini-tag">Illustrative demo corpus</span>
      </div>

      <div className="lp-compiler-body">
        <div className="lp-compiler-source">
          <div className="lp-compiler-paper-head">
            <span>Source extract</span>
            <span>v2.1.0</span>
          </div>
          {COMPILER_CLAUSES.map((item, i) => (
            <button
              key={item.ruleId}
              type="button"
              onClick={() => setActive(i)}
              className={`lp-compiler-clause ${i === active ? 'is-active' : ''}`}
              aria-pressed={i === active}
            >
              <span>{item.clause}</span>
              <p>“{item.quote}”</p>
            </button>
          ))}
        </div>

        <div className="lp-compiler-flow" aria-hidden="true">
          <span className="lp-compiler-flow-line" />
          <span className="lp-compiler-flow-icon"><ArrowRight size={14} /></span>
          <span className="lp-compiler-flow-label">compile</span>
        </div>

        <div className="lp-compiler-rules">
          <div className="lp-compiler-rules-head">
            <span>Compiled rules</span>
            <span>fssai-general-demo@2.1.0</span>
          </div>
          {COMPILER_CLAUSES.map((item, i) => (
            <button
              key={item.ruleId}
              type="button"
              onClick={() => setActive(i)}
              className={`lp-compiler-rule ${i === active ? 'is-active' : ''}`}
              aria-pressed={i === active}
            >
              <div className="lp-compiler-rule-top">
                <span className="lp-mono">{item.ruleId}</span>
                <span className="lp-state-dot"><i /> {item.state}</span>
              </div>
              <strong>{item.rule}</strong>
              <span className="lp-compiler-rule-output">{item.output}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="lp-compiler-foot">
        <span><Sparkles size={12} /> Clause selected: <strong>{current.clause}</strong></span>
        <span>→ tested rule</span>
      </div>
    </div>
  );
}

/* ---------------------------------- Proof --------------------------------- */
const PROOF_STEPS = [
  {
    key: 'Fact',
    icon: Database,
    label: '01 / Fact',
    title: 'Annual turnover',
    value: '₹1.20 crore',
    meta: 'Owner-confirmed · Voice consultation, 18 Dec 2026',
  },
  {
    key: 'Rule',
    icon: Scale,
    label: '02 / Rule',
    title: 'Licensing band',
    value: 'R-FSSAI-001 triggered',
    meta: 'Ruleset fssai-general-demo@2.1.0 · deterministic',
  },
  {
    key: 'Evidence',
    icon: FileCheck2,
    label: '03 / Evidence',
    title: '7 documents validated',
    value: '13 confirmed facts linked',
    meta: 'Consistency checked · authenticity not independently verified',
  },
  {
    key: 'Decision',
    icon: CheckCircle2,
    label: '04 / Decision',
    title: 'Registration · Form A',
    value: 'Conditional — 1 requirement open',
    meta: 'Decision trace stored with ruleset and evidence',
  },
];

function ProofVisual() {
  const [active, setActive] = useState(0);
  const current = PROOF_STEPS[active];

  return (
    <div className="lp-visual lp-proof">
      <div className="lp-visual-head">
        <span className="lp-visual-tag"><Scale size={12} strokeWidth={1.7} /> Proof-carrying decision</span>
        <span className="lp-mini-tag">Traceable by construction</span>
      </div>

      <div className="lp-proof-chain" role="tablist" aria-label="Decision trace steps">
        <span className="lp-proof-chain-line" aria-hidden="true" />
        {PROOF_STEPS.map((step, i) => {
          const Icon = step.icon;
          return (
            <button
              key={step.key}
              type="button"
              role="tab"
              aria-selected={i === active}
              className={`lp-proof-node ${i === active ? 'is-active' : ''} ${i < active ? 'is-done' : ''}`}
              onClick={() => setActive(i)}
            >
              <span className="lp-proof-node-icon"><Icon size={17} strokeWidth={1.6} /></span>
              <span className="lp-proof-node-label">{step.label}</span>
              <strong>{step.key}</strong>
            </button>
          );
        })}
      </div>

      <div className="lp-proof-detail" aria-live="polite">
        <div className="lp-proof-detail-main">
          <p className="lp-mini-label">{current.label}</p>
          <h4>{current.title}</h4>
          <p className="lp-proof-value">{current.value}</p>
        </div>
        <div className="lp-proof-detail-meta">
          <span className="lp-proof-stamp"><Check size={12} strokeWidth={2} /> attached to conclusion</span>
          <p>{current.meta}</p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Documents -------------------------------- */
function DocVisual() {
  return (
    <div className="lp-visual lp-doc">
      <div className="lp-visual-head">
        <span className="lp-visual-tag"><FileText size={12} strokeWidth={1.7} /> Document intelligence</span>
        <span className="lp-mini-tag">Synthetic preview</span>
      </div>

      <div className="lp-doc-body">
        <div className="lp-doc-paper" aria-label="Synthetic demonstration document with extracted fields">
          <div className="lp-doc-paper-top">
            <div>
              <span className="lp-doc-overline">Demo document · page 1</span>
              <strong>GST Registration Certificate</strong>
            </div>
            <span className="lp-doc-demo-stamp">Demo</span>
          </div>

          <div className="lp-doc-field">
            <span>Legal name</span>
            <strong>Annapurna Snacks Pvt Ltd</strong>
            <em><AlertTriangle size={11} /> Mismatch against twin</em>
          </div>
          <div className="lp-doc-field is-match">
            <span>GSTIN</span>
            <strong>36AAECA1234F1Z5 (demo)</strong>
            <em><Check size={11} /> Match</em>
          </div>
          <div className="lp-doc-field is-match">
            <span>Registered address</span>
            <strong>Demo Industrial Premises, Telangana.</strong>
            <em><Check size={11} /> Match</em>
          </div>
          <div className="lp-doc-lines" aria-hidden="true"><i /><i /><i /></div>
          <div className="lp-doc-paper-foot">
            <span>Demo record — not a government certificate</span>
            <span>gst_registration_certificate.pdf</span>
          </div>
        </div>

        <div className="lp-doc-checks">
          <div className="lp-doc-checks-head">
            <span>Validation checks</span>
            <span className="lp-state-dot is-warn"><i /> needs review</span>
          </div>
          {[
            ['Presence', 'pass'],
            ['Legibility', 'pass'],
            ['Completeness', 'pass'],
            ['Relevance', 'pass'],
            ['Consistency', 'review'],
            ['Authenticity', 'not verified'],
          ].map(([label, state]) => (
            <div key={label} className={`lp-doc-check ${state === 'review' ? 'is-review' : state === 'not verified' ? 'is-unverified' : ''}`}>
              <span className="lp-doc-check-state">
                {state === 'pass' ? <Check size={12} /> : state === 'review' ? <AlertTriangle size={12} /> : <ShieldQuestion size={12} />}
              </span>
              <span>{label}</span>
              <em>{state === 'not verified' ? 'not verified' : state}</em>
            </div>
          ))}
          <div className="lp-doc-checks-note">
            <span className="lp-mini-label">Extracted fields</span>
            <p>Name, identifier and address are compared with the confirmed business twin.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Simulator ------------------------------- */
const SCENARIO_STATES = {
  baseline: {
    tab: 'Baseline · ₹1.20 cr',
    turnover: '₹1.20 crore',
    pathway: 'Registration',
    form: 'Form A',
    band: 0,
    note: 'Turnover sits within the registration band for this demo ruleset.',
    changes: ['7 of 8 requirements met', '1 pending requirement'],
  },
  s1: {
    tab: 'Scenario S1 · ₹2.00 cr',
    turnover: '₹2.00 crore',
    pathway: 'State Licence',
    form: 'Form B',
    band: 1,
    note: 'Turnover above ₹1.5 crore moves the candidate pathway to a State Licence.',
    changes: ['Layout plan required', 'Machinery list required'],
  },
} as const;

function ScenarioVisual() {
  const [state, setState] = useState<keyof typeof SCENARIO_STATES>('baseline');
  const current = SCENARIO_STATES[state];

  return (
    <div className="lp-visual lp-sim">
      <div className="lp-visual-head">
        <span className="lp-visual-tag"><GitCompareArrows size={12} strokeWidth={1.7} /> Scenario simulation</span>
        <span className="lp-mini-tag">Temporary · not saved to twin</span>
      </div>

      <div className="lp-sim-tabs" role="tablist" aria-label="Simulation state">
        {(Object.keys(SCENARIO_STATES) as (keyof typeof SCENARIO_STATES)[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={state === key}
            onClick={() => setState(key)}
            className={state === key ? 'is-active' : ''}
          >
            {SCENARIO_STATES[key].tab}
          </button>
        ))}
      </div>

      <div className="lp-sim-main" aria-live="polite">
        <div className="lp-sim-turnover">
          <span className="lp-mini-label">Annual turnover</span>
          <strong>{current.turnover}</strong>
        </div>
        <div className="lp-sim-pathway">
          <span className="lp-mini-label">Candidate pathway</span>
          <h4>{current.pathway}</h4>
          <span className="lp-chip lp-chip--gold">{current.form}</span>
        </div>
      </div>

      <div className="lp-sim-bands" aria-hidden="true">
        {['Registration', 'State Licence', 'Central Licence'].map((label, i) => (
          <div key={label} className={`lp-sim-band ${i === current.band ? 'is-active' : ''}`}>
            <span className="lp-sim-band-bar" />
            <span className="lp-sim-band-label">{label}</span>
            <span className="lp-sim-band-range">{i === 0 ? 'up to ₹1.5 cr' : i === 1 ? '₹1.5 – ₹50 cr' : 'above ₹50 cr'}</span>
          </div>
        ))}
      </div>

      <div className="lp-sim-foot">
        <p>{current.note}</p>
        <div className="lp-chip-row">
          {current.changes.map((change) => (
            <span key={change} className="lp-chip">{change}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Section --------------------------------- */
const CAPABILITIES: {
  index: string;
  eyebrow: string;
  title: string;
  copy: string;
  route: string;
  routeLabel: string;
  layout: 'split' | 'reverse' | 'wide';
  visual: ReactNode;
}[] = [
  {
    index: '4.1',
    eyebrow: 'Voice Intelligence',
    title: 'Speak naturally. It understands.',
    copy: 'Speak naturally. NiyamSetu understands your business, even through Indian-language and code-mixed conversations.',
    route: '/app/consultation',
    routeLabel: 'Open Voice Consultation',
    layout: 'split',
    visual: <VoiceVisual />,
  },
  {
    index: '4.2',
    eyebrow: 'Business Digital Twin',
    title: 'One living model of the business.',
    copy: 'A structured model of your business that evolves with every confirmed fact.',
    route: '/app/business-twin',
    routeLabel: 'Open Business Twin',
    layout: 'reverse',
    visual: <TwinVisual />,
  },
  {
    index: '4.3',
    eyebrow: 'Regulatory Compiler',
    title: 'From dense text to testable rules.',
    copy: 'Transform complex regulatory material into versioned, traceable and testable requirements.',
    route: '/app/research-lab',
    routeLabel: 'Open Research Lab',
    layout: 'split',
    visual: <CompilerVisual />,
  },
  {
    index: '4.4',
    eyebrow: 'Proof-Carrying Decisions',
    title: 'Every conclusion shows its evidence.',
    copy: 'Every important conclusion comes with the evidence behind it.',
    route: '/app/regulatory',
    routeLabel: 'Open Regulatory Intelligence',
    layout: 'wide',
    visual: <ProofVisual />,
  },
  {
    index: '4.5',
    eyebrow: 'Document Intelligence',
    title: 'Know what is present, missing and at risk.',
    copy: 'Understand what is present, what is missing and what needs attention.',
    route: '/app/documents',
    routeLabel: 'Open Document Intelligence',
    layout: 'reverse',
    visual: <DocVisual />,
  },
  {
    index: '4.6',
    eyebrow: 'Scenario Simulation',
    title: 'Test the change before it becomes a fact.',
    copy: 'Understand how changes in your business can affect regulatory requirements.',
    route: '/app/simulator',
    routeLabel: 'Open Scenario Simulator',
    layout: 'split',
    visual: <ScenarioVisual />,
  },
];

export function CapabilitiesSection() {
  return (
    <section id="capabilities" className="lp-section lp-capabilities" aria-labelledby="capabilities-title">
      <div className="lp-container">
        <Reveal className="lp-section-head lp-cap-head">
          <p className="lp-kicker">
            <span>04</span>
            <i />
            Capabilities
          </p>
          <div className="lp-cap-head-grid">
            <h2 id="capabilities-title" className="lp-h2">
              One intelligent system. <em>Every critical decision connected.</em>
            </h2>
            <p className="lp-lead">
              Six capabilities. One traceable thread from what you say, to what the rules require, to what you can prove.
            </p>
          </div>
        </Reveal>

        <div className="lp-cap-list">
          {CAPABILITIES.map((cap, i) => (
            <article key={cap.index} className={`lp-cap lp-cap--${cap.layout}`}>
              <Reveal className="lp-cap-visual" y={34}>
                {cap.visual}
              </Reveal>
              <Reveal className="lp-cap-copy" delay={0.08}>
                <div className="lp-cap-meta">
                  <span className="lp-cap-number">{cap.index}</span>
                  <span className="lp-cap-eyebrow">{cap.eyebrow}</span>
                </div>
                <h3>{cap.title}</h3>
                <p>{cap.copy}</p>
                <Link to={cap.route} className="lp-text-link">
                  {cap.routeLabel} <ArrowUpRight size={15} strokeWidth={1.7} />
                </Link>
              </Reveal>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
