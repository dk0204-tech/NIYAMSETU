import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  CheckCircle2,
  FileText,
  Plus,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { Badge, Button, Panel, PanelHeader, StatusBadge, EmptyState, Modal } from '@/components/shared/ui';
import { toast } from '@/components/shared/Toast';
import { useAppStore } from '@/stores/useAppStore';
import { useDecision } from '@/hooks/useDecision';
import { formatCrore, formatState } from '@/services/regulatory/engine';
import { WorkflowProgress, buildStages } from '@/components/dashboard/WorkflowProgress';
import { GlyphField, PaintField } from '@/components/shared/Cinematic';
const TwinOrbit = lazy(() => import('@/components/shared/TwinOrbit').then((m) => ({ default: m.TwinOrbit })));
import { cn, timeAgo } from '@/utils';

const ACTIVITY_ICON: Record<string, typeof Activity> = {
  fact: Activity,
  rule: ShieldAlert,
  document: Upload,
  simulation: Activity,
  escalation: ShieldAlert,
  voice: AudioLines,
  report: FileText,
  system: CheckCircle2,
};

function BandLadder({ turnover }: { turnover: number }) {
  const bands = [
    { name: 'Registration', range: 'up to ₹1.5 cr', active: turnover <= 1.5 },
    { name: 'State Licence', range: '₹1.5 – ₹50 cr', active: turnover > 1.5 && turnover <= 50 },
    { name: 'Central Licence', range: 'above ₹50 cr', active: turnover > 50 },
  ];
  const pos =
    turnover <= 1.5
      ? (turnover / 1.5) * 33.3
      : turnover <= 50
        ? 33.3 + (Math.log(turnover / 1.5) / Math.log(50 / 1.5)) * 33.3
        : Math.min(97, 66.6 + (Math.log(turnover / 50) / Math.log(10)) * 20);
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="eyebrow">Turnover band</span>
        <span className="font-mono text-[11px] text-ink">{formatCrore(turnover)}</span>
      </div>
      <div className="relative mt-3 h-9">
        <div className="absolute inset-x-0 top-2 grid h-1.5 grid-cols-3 gap-1">
          {bands.map((b) => (
            <span key={b.name} className={cn('rounded-full', b.active ? 'bg-accent' : 'bg-ink/10')} />
          ))}
        </div>
        <motion.span
          initial={{ left: '0%', opacity: 0 }}
          animate={{ left: `${pos}%`, opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="absolute top-0 -ml-[5px] h-[22px] w-[10px] rounded-full border-2 border-bg bg-ink shadow-[0_0_0_1px_rgba(243,241,234,0.35)]"
          aria-hidden
        />
      </div>
      <div className="grid grid-cols-3 gap-1">
        {bands.map((b) => (
          <div key={b.name}>
            <p className={cn('text-[11px] font-medium leading-tight', b.active ? 'text-ink' : 'text-muted')}>{b.name}</p>
            <p className="mt-0.5 font-mono text-[9px] text-muted">{b.range}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Dashboard() {
  const navigate = useNavigate();
  const profile = useAppStore((s) => s.profile);
  const caseId = useAppStore((s) => s.caseId);
  const documents = useAppStore((s) => s.documents);
  const activity = useAppStore((s) => s.activity);
  const escalations = useAppStore((s) => s.escalations);
  const reportHistory = useAppStore((s) => s.reportHistory);
  const twinVersion = useAppStore((s) => s.twinVersion);
  const applyScenario = useAppStore((s) => s.applyScenario);
  const startNewCase = useAppStore((s) => s.startNewCase);
  const decision = useDecision();

  const [newCaseOpen, setNewCaseOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newState, setNewState] = useState('Telangana');
  const [err, setErr] = useState('');

  const openEscalations = escalations.filter((e) => e.status === 'open' || e.status === 'under_review').length;
  const applicable = decision.requirements.filter((r) => r.applicability === 'applicable');
  const metRequirements = applicable.filter((r) => r.status === 'met').length;
  const pendingRequirements = applicable.filter((r) => r.status === 'pending').length;
  const validatedDocs = documents.filter((d) => d.state === 'validated').length;
  const readiness = applicable.length ? Math.round((metRequirements / applicable.length) * 100) : 0;

  const stages = useMemo(
    () => buildStages(decision, documents, reportHistory.some((r) => r.kind === 'decision-pack')),
    [decision, documents, reportHistory],
  );

  const pendingActions = useMemo(() => {
    const items: { title: string; detail: string; to: string; cta: string; tone: 'warn' | 'danger' | 'accent' }[] = [];
    decision.requirements
      .filter((r) => r.applicability === 'applicable' && ['missing', 'unmet', 'unresolved', 'pending'].includes(r.status))
      .slice(0, 4)
      .forEach((r) => {
        const isPrep = ['REQ-APP', 'REQ-DIRECTORS', 'REQ-FSMS', 'REQ-PROP', 'REQ-IMPORT', 'REQ-EXPORT', 'REQ-MILLING'].includes(r.id);
        items.push({
          title: r.id === 'REQ-APPROVAL' ? 'Obtain separate product approval' : isPrep ? `Prepare: ${r.name}` : r.actionLabel ?? `Resolve ${r.name}`,
          detail: `${r.name} — ${r.status}`,
          to: ['REQ-APPROVAL', 'REQ-PRODUCT'].includes(r.id) ? '/app/regulatory' : isPrep ? '/app/readiness' : r.docCategory ? '/app/documents' : '/app/readiness',
          cta: r.id === 'REQ-APPROVAL' ? 'Open escalation' : isPrep ? 'Prepare' : r.docCategory ? 'Upload' : 'Resolve',
          tone: r.status === 'pending' ? 'accent' : r.status === 'missing' ? 'warn' : 'danger',
        });
      });
    if (openEscalations > 0) {
      items.unshift({
        title: 'Review open human escalation',
        detail: `${openEscalations} escalation${openEscalations > 1 ? 's' : ''} waiting for reviewer input`,
        to: '/app/escalations',
        cta: 'Open centre',
        tone: 'danger',
      });
    }
    if (items.length === 0) {
      items.push(
        { title: 'Generate the readiness decision pack', detail: 'All tracked requirements are met. Export the demonstration report.', to: '/app/readiness', cta: 'Generate', tone: 'accent' },
        { title: 'Run a what-if scenario', detail: 'Test turnover, capacity and classification changes against the ruleset.', to: '/app/simulator', cta: 'Simulate', tone: 'accent' },
      );
    }
    return items.slice(0, 5);
  }, [decision, openEscalations]);

  const submitNew = () => {
    if (newName.trim().length < 3) {
      setErr('Enter a business name with at least 3 characters.');
      return;
    }
    startNewCase(newName.trim(), newState);
    setNewCaseOpen(false);
    setNewName('');
    setErr('');
    toast('success', 'New case created', `${newName.trim()} · ${newState}`);
    navigate('/app/business-twin');
  };

  const pathwayLine = decision.pathway === 'not_determined' ? 'Not determined' : decision.pathwayLabel;

  return (
    <>
      {/* ------------------------------- Hero ------------------------------- */}
      <section className="relative isolate grid grid-cols-1 gap-x-10 gap-y-8 overflow-hidden rounded-card border border-line bg-bg px-5 py-7 sm:px-7 sm:py-9 lg:grid-cols-12 lg:px-9 lg:py-10">
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
          <PaintField
            color1="#86a648"
            color2="#1b4d4a"
            color3="#060809"
            contrast={4.2}
            lighting={0.34}
            swirl={0.3}
            speed={0.5}
            scale={1.15}
            detail={5}
            pixelSize={0}
            mouseInteraction
            mouseStrength={0.7}
            clickSwirl
            intro
            opacity={0.92}
          />
          <div className="absolute inset-0 bg-[linear-gradient(100deg,#08090a_0%,rgba(8,9,10,0.94)_30%,rgba(8,9,10,0.62)_60%,rgba(8,9,10,0.36)_100%)]" />
          <div className="absolute inset-0 bg-gradient-to-t from-bg via-transparent to-bg/40" />
          <div className="noise absolute inset-0 opacity-40" />
        </div>
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                <span className="text-accent">01</span>
                <span className="h-px w-5 bg-lineStrong" />
                Command centre
              </span>
              <Badge tone="gold" dot>Demo data</Badge>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{caseId}</span>
            </div>

            <h1 className="display mt-5 text-[44px] leading-[0.94] text-ink sm:text-[64px] lg:text-[72px]">
              Readiness, decided
              <br />
              by <em>rules.</em>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-ink2">
              {profile.legalName} is a {profile.activity.toLowerCase()} in {profile.state}. The deterministic ruleset{' '}
              <span className="font-mono text-xs text-ink">{decision.rulesetVersion}</span> last evaluated this case{' '}
              {timeAgo(decision.evaluatedAt)}.
            </p>
          </div>

          <div className="mt-8">
            <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
              <div>
                <p className="eyebrow">Candidate regulatory pathway</p>
                <p className="display mt-1.5 text-[40px] leading-none text-ink sm:text-[48px]">{pathwayLine}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pb-1.5">
                <Badge tone="accent">{decision.form}</Badge>
                <StatusBadge status={decision.status} label={decision.status.replace('_', ' ')} />
              </div>
            </div>
            <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-ink2">{decision.summary}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link to="/app/regulatory">
                <Button variant="primary" size="md">
                  Inspect decision trace <ArrowUpRight size={14} />
                </Button>
              </Link>
              <Link to="/app/readiness">
                <Button variant="secondary" size="md">
                  Readiness workspace <ArrowRight size={14} />
                </Button>
              </Link>
              <Button variant="ghost" size="md" onClick={() => setNewCaseOpen(true)}>
                <Plus size={14} /> New case
              </Button>
            </div>
          </div>
        </div>

        {/* Signature constellation */}
        <div className="lg:col-span-5">
          <div className="relative overflow-hidden rounded-card border border-lineStrong/60 bg-[radial-gradient(120%_100%_at_50%_0%,rgba(200,240,101,0.08),rgba(15,17,19,0.2)_45%,#0b0d0f_100%)]">
            <div className="pointer-events-none absolute inset-0 opacity-70" aria-hidden>
              <GlyphField
                colors={['#c8f065', '#f3f1ea', '#e7b45a', '#6fd6f7', '#46bfa6']}
                cellSize={14}
                depth={10}
                tilt={24}
                perspective={60}
                sway={0.45}
                density={0.07}
                speed={0.12}
                trails={0.25}
                glow={0.6}
                scramble={0.35}
                fade={0.85}
                aberration={0.45}
                mouseInteraction
                burstOnClick
                opacity={0.62}
              />
              <div className="absolute inset-0 bg-[radial-gradient(75%_70%_at_50%_50%,rgba(11,13,15,0.05),rgba(11,13,15,0.68)_100%)]" />
            </div>
            <div className="relative flex items-center justify-between px-5 pt-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">Live business twin</span>
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
                <span className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-accent" /> v{twinVersion} committed
              </span>
            </div>
            <div className="relative h-[330px] w-full sm:h-[360px]">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_50%,rgba(8,9,10,0.45),transparent_75%)]" aria-hidden />
              <Suspense fallback={<div className="h-full w-full" />}>
                <TwinOrbit tone={decision.status === 'determined' ? 'determined' : 'needs_clarification'} />
              </Suspense>
              <div className="pointer-events-none absolute inset-x-5 bottom-4 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                <span>Facts</span>
                <span>Documents</span>
                <span>Evidence</span>
                <span>Rules</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------- KPI strip ---------------------------- */}
      <section className="mt-9 grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line lg:grid-cols-4">
        {[
          { label: 'Annual turnover', value: formatCrore(profile.turnoverCrore), sub: 'Owner confirmed fact' },
          { label: 'Requirements met', value: `${metRequirements}/${applicable.length}`, sub: `${readiness}% of applicable requirements` },
          { label: 'Documents validated', value: `${validatedDocs}/${documents.length}`, sub: 'Authenticity not verified' },
          { label: 'Open escalations', value: String(openEscalations), sub: openEscalations ? 'Human review requested' : 'No human review pending' },
        ].map((k) => (
          <div key={k.label} className="bg-surface px-5 py-5 sm:px-6">
            <p className="eyebrow">{k.label}</p>
            <p className="stat-value mt-3 num">{k.value}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">{k.sub}</p>
          </div>
        ))}
      </section>

      {/* ------------------------- Decision anatomy ------------------------ */}
      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel className="overflow-hidden lg:col-span-5">
          <PanelHeader title="Decision anatomy" subtitle="Inputs the ruleset reads right now" />
          <div className="space-y-6 p-5">
            <div className="rounded-lg border border-line bg-ink/[0.02] px-3 py-2.5 text-[12px] text-ink2">
              <p className="eyebrow">Workforce threshold for partial exemption</p>
              <p className="mt-1 text-[13px] font-medium text-ink">{profile.verifiedLegalEmployeeCount ?? profile.reportedWorkers ?? '—'} of 10 employees · {decision.partialExemption ? 'Within partial exemption' : 'Above threshold'}</p>
            </div>
            <div className="rule" />
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              {[
                ['Entity type', profile.entityType ?? '—'],
                ['Jurisdiction', formatState(profile)],
                ['Reported workers', profile.reportedWorkers ?? '—'],
                ['Employee count status', profile.employeeCountStatus],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="eyebrow">{label}</p>
                  <p className="mt-1.5 text-[13px] font-medium leading-snug text-ink">{value}</p>
                </div>
              ))}
            </div>
            <div>
              <div className="flex items-center justify-between">
                <span className="eyebrow">Readiness score</span>
                <span className="font-mono text-[11px] text-ink">{readiness}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${readiness}%` }}
                  transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full bg-accent"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {decision.missingDocs.length > 0 && <Badge tone="warn">{decision.missingDocs.length} missing doc{decision.missingDocs.length > 1 ? 's' : ''}</Badge>}
              {decision.unmet.length > 0 && <Badge tone="danger">{decision.unmet.length} unmet prerequisite</Badge>}
              {decision.unresolved.length > 0 && <Badge tone="warn">{decision.unresolved.length} unresolved</Badge>}
              {pendingRequirements > 0 && <Badge tone="warn">{pendingRequirements} pending requirement</Badge>}
              {decision.missingDocs.length + decision.unmet.length + decision.unresolved.length + pendingRequirements === 0 && openEscalations === 0 && (
                <Badge tone="ok">No open items</Badge>
              )}
            </div>
          </div>
        </Panel>

        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Workflow progress"
            subtitle="Business information → Regulatory evaluation → Document verification → Mock application → Final readiness report"
            actions={<span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">Decision {decision.decisionId}</span>}
          />
          <div className="px-2 py-5 sm:px-5">
            <WorkflowProgress stages={stages} />
          </div>
          <div className="mx-5 mb-5 flex flex-col gap-3 rounded-xl border border-line bg-accent/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                <AudioLines size={15} />
              </span>
              <div>
                <p className="text-[13px] font-medium text-ink">Tell us about your business in your own language.</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">Telugu, Hindi, English, or a mix. Facts are saved only after you confirm them.</p>
              </div>
            </div>
            <Link to="/app/consultation" className="shrink-0">
              <Button variant="primary" size="sm">Start consultation <ArrowRight size={13} /></Button>
            </Link>
          </div>
        </Panel>
      </section>

      {/* --------------------- Actions + overview + feed -------------------- */}
      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-5">
          <PanelHeader title="Pending actions" subtitle="Derived from the live decision" icon={<CheckCircle2 size={13} />} />
          {pendingActions.length === 0 ? (
            <EmptyState title="Nothing pending" description="No open actions for this case." />
          ) : (
            <ul className="divide-y divide-line">
              {pendingActions.map((a, i) => (
                <li key={i} className="hover-row flex items-start gap-3 px-5 py-3.5">
                  <span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', a.tone === 'danger' ? 'bg-danger' : a.tone === 'warn' ? 'bg-warn' : 'bg-accent')} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium leading-snug text-ink">{a.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{a.detail}</p>
                  </div>
                  <Link to={a.to} className="shrink-0 self-center">
                    <Button size="sm" variant="ghost">{a.cta} <ArrowRight size={12} /></Button>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line px-5 py-3">
            <p className="text-[11px] text-muted">
              Re-evaluate anytime from <Link to="/app/regulatory" className="link">Regulatory Intelligence</Link>.
            </p>
          </div>
        </Panel>

        <Panel className="lg:col-span-3">
          <PanelHeader
            title="Business overview"
            subtitle={`Business twin v${twinVersion}`}
            actions={<Link to="/app/business-twin" className="text-xs text-accent hover:underline">Open twin</Link>}
          />
          <dl className="divide-y divide-line px-5">
            {[
              ['State', formatState(profile)],
              ['Operating premises', String(profile.premisesCount)],
              ['Premises ownership', profile.premisesOwnership],
              ['Pathway', decision.pathway],
            ].map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-3 py-3">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="max-w-[60%] text-right text-[12px] font-medium leading-snug text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-line px-5 py-3">
            <Link to="/app/business-twin" className="inline-flex items-center gap-1.5 text-xs text-ink2 hover:text-accent">
              Fact provenance & versions <ArrowUpRight size={12} />
            </Link>
          </div>
        </Panel>

        <Panel className="lg:col-span-4">
          <PanelHeader
            title="Recent activity"
            subtitle="Facts, rules, documents and escalations"
            icon={<Activity size={13} />}
            actions={<Link to="/app/settings" className="text-xs text-accent hover:underline">Audit</Link>}
          />
          <ul className="scroll-thin max-h-[320px] divide-y divide-line overflow-y-auto">
            {activity.slice(0, 8).map((e) => {
              const Icon = ACTIVITY_ICON[e.kind] ?? Activity;
              return (
                <li key={e.id} className="flex items-start gap-3 px-5 py-3">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line bg-ink/[0.02] text-ink2">
                    <Icon size={11} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium leading-snug text-ink">{e.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted">{e.detail}</p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-muted">{timeAgo(e.at)}</span>
                </li>
              );
            })}
          </ul>
        </Panel>
      </section>

      {/* -------------------------- Scenario strip ------------------------- */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">Reproduce demo scenarios</span>
          <span className="hidden h-px flex-1 bg-line sm:block" />
          <Link to="/app/simulator" className="text-xs text-accent hover:underline">Open simulator →</Link>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {(['s1', 's2', 's3', 's4', 's5'] as const).map((id, idx) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                applyScenario(id);
                toast('info', `Scenario S${idx + 1} applied`, 'Open Regulatory Intelligence to inspect the decision.');
                navigate('/app/regulatory');
              }}
              className="group flex items-start gap-3 rounded-xl border border-line bg-ink/[0.015] p-3.5 text-left transition-all hover:border-accent/30 hover:bg-accent/[0.04]"
            >
              <span className="font-mono text-[10px] font-medium text-accent">S{idx + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-medium leading-snug text-ink">{['Turnover ₹2 cr → State', 'Remove layout + machinery', 'Unresolved ingredient', 'Non-specified food', 'Conflicting premises'][idx]}</span>
                <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Run scenario</span>
              </span>
              <ArrowUpRight size={13} className="shrink-0 text-muted transition-colors group-hover:text-accent" />
            </button>
          ))}
        </div>
      </section>

      <Modal
        open={newCaseOpen}
        onClose={() => setNewCaseOpen(false)}
        title="New business / case"
        description="Creates a fresh demo case with its own business twin. Uploaded documents start empty."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setNewCaseOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={submitNew}><Plus size={14} /> Create case</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="dash-new-name" className="label">Business legal name</label>
            <input id="dash-new-name" className="input" value={newName} onChange={(e) => { setNewName(e.target.value); setErr(''); }} placeholder="e.g. Satvika Snacks Pvt. Ltd." />
            {err && <p className="mt-1.5 text-xs text-danger">{err}</p>}
          </div>
          <div>
            <label htmlFor="dash-new-state" className="label">State of operation</label>
            <select id="dash-new-state" className="input" value={newState} onChange={(e) => setNewState(e.target.value)}>
              {['Telangana', 'Andhra Pradesh', 'Karnataka', 'Maharashtra', 'Tamil Nadu', 'Delhi'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </Modal>
    </>
  );
}
