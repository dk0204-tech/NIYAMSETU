import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  FileText,
  Minus,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { PageHeader, Badge, Button, Panel, PanelHeader, StatusBadge, Modal, EmptyState } from '@/components/shared/ui';
import { EvidenceDrawer } from '@/components/shared/EvidenceDrawer';
import { GlyphField } from '@/components/shared/Cinematic';
import { toast } from '@/components/shared/Toast';
import { useAppStore } from '@/stores/useAppStore';
import { useDecision } from '@/hooks/useDecision';
import { formatCrore } from '@/services/regulatory/engine';
import type { Evidence, Requirement, RuleEvaluation, TraceStep } from '@/types';
import { cn, fmtDate, humanize, statusTone } from '@/utils';

const TRACE_ICON: Record<TraceStep['kind'], typeof Scale> = {
  fact: FileText,
  classification: Sparkles,
  rule: Scale,
  evidence: BookOpen,
  outcome: ShieldAlert,
};

function TraceList({ steps, onEvidence }: { steps: TraceStep[]; onEvidence: () => void }) {
  const [open, setOpen] = useState<Record<string, boolean>>({ 'trace-facts': true });
  return (
    <ol className="space-y-0">
      {steps.map((step, i) => {
        const isOpen = !!open[step.id];
        const Icon = TRACE_ICON[step.kind];
        return (
          <li key={step.id} className="relative pl-9">
            {i < steps.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-20px)] w-px bg-line" aria-hidden />}
            <span
              className={cn(
                'absolute left-0 top-2 grid h-[31px] w-[31px] place-items-center rounded-lg border',
                step.status === 'complete'
                  ? 'border-ok/30 bg-ok/10 text-ok'
                  : step.status === 'unresolved'
                    ? 'border-warn/35 bg-warn/10 text-warn'
                    : step.status === 'blocked'
                      ? 'border-danger/35 bg-danger/10 text-danger'
                      : 'border-accent/35 bg-accent/10 text-accent',
              )}
            >
              <Icon size={14} />
            </span>
            <div className="pb-3">
              <button
                type="button"
                onClick={() => setOpen((o) => ({ ...o, [step.id]: !o[step.id] }))}
                aria-expanded={isOpen}
                className="flex w-full items-start justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-ink/[0.03]"
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">Step {i + 1} · {humanize(step.kind)}</span>
                    {step.status !== 'complete' && <StatusBadge status={step.status} />}
                  </span>
                  <span className="mt-1 block text-[13px] font-medium leading-snug text-ink">{step.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-ink2">{step.summary}</span>
                </span>
                <ChevronDown size={15} className={cn('mt-1 shrink-0 text-muted transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="mx-2.5 mb-2 rounded-lg border border-line bg-bg/50 px-3 py-2.5">
                  <ul className="space-y-1.5">
                    {step.details.map((d, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-[12px] leading-relaxed text-ink2">
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-muted" aria-hidden />
                        <span className="min-w-0 break-words">{d}</span>
                      </li>
                    ))}
                  </ul>
                  {step.kind === 'evidence' && (
                    <button type="button" onClick={onEvidence} className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline">
                      Open evidence extracts <ArrowRight size={12} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function RuleRow({ rule, onSource }: { rule: RuleEvaluation; onSource: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="hover-row flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 text-left sm:px-5"
      >
        <span className="font-mono text-[11px] text-ink2">{rule.ruleId}</span>
        <span className="min-w-0 flex-1 text-[13px] font-medium text-ink">{rule.title}</span>
        <span className="font-mono text-[10px] text-muted">v{rule.version}</span>
        <StatusBadge status={rule.status} />
        <ChevronDown size={14} className={cn('shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="grid gap-4 border-t border-line bg-bg/30 px-4 py-3.5 sm:grid-cols-2 sm:px-5">
          <div>
            <p className="eyebrow mb-2">Applied conditions</p>
            <ul className="space-y-1.5">
              {rule.conditions.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-ink2">
                  {c.met === true ? (
                    <Check size={13} className="mt-0.5 shrink-0 text-ok" />
                  ) : c.met === false ? (
                    <X size={13} className="mt-0.5 shrink-0 text-muted" />
                  ) : (
                    <CircleHelp size={13} className="mt-0.5 shrink-0 text-warn" />
                  )}
                  <span className="min-w-0">{c.label}</span>
                </li>
              ))}
            </ul>
            <p className="eyebrow mb-1.5 mt-3.5">Facts used</p>
            <div className="flex flex-wrap gap-1.5">
              {rule.factsUsed.map((f) => (
                <Badge key={f} tone="neutral" className="font-mono">{f}</Badge>
              ))}
            </div>
          </div>
          <div>
            <p className="eyebrow mb-2">Outcome</p>
            <p className="text-xs leading-relaxed text-ink">{rule.outcome}</p>
            <p className="eyebrow mb-1.5 mt-3.5">Supporting source</p>
            <button type="button" onClick={onSource} className="flex w-full items-start gap-2.5 rounded-lg border border-line bg-ink/[0.02] px-3 py-2.5 text-left transition-colors hover:border-accent/30">
              <BookOpen size={14} className="mt-0.5 shrink-0 text-accent" />
              <span className="min-w-0">
                <span className="block font-mono text-[11px] text-ink">{rule.sourceId} · {rule.clause}</span>
                <span className="mt-0.5 block text-[11px] text-muted">Open the exact supporting extract</span>
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function RegulatoryIntelligence() {
  const navigate = useNavigate();
  const profile = useAppStore((s) => s.profile);
  const caseId = useAppStore((s) => s.caseId);
  const escalations = useAppStore((s) => s.escalations);
  const addEscalation = useAppStore((s) => s.addEscalation);
  const logAudit = useAppStore((s) => s.logAudit);
  const decision = useDecision();

  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [evidenceIndex, setEvidenceIndex] = useState(0);
  const [reqFilter, setReqFilter] = useState<'all' | 'applicable' | 'conditional' | 'not_applicable' | 'open'>('all');
  const [reqQuery, setReqQuery] = useState('');
  const [escOpen, setEscOpen] = useState(false);
  const [escCategory, setEscCategory] = useState('Unresolved regulatory condition');
  const [escRule, setEscRule] = useState('R-FSSAI-020');
  const [escText, setEscText] = useState('');
  const [escClarify, setEscClarify] = useState('');
  const [escError, setEscError] = useState('');

  const triggeredRules = decision.rules.filter((r) => r.status === 'triggered');
  const unresolvedRules = decision.rules.filter((r) => r.status === 'unresolved');

  const openEvidence = (index: number) => {
    setEvidenceIndex(index);
    setEvidenceOpen(true);
  };

  const filteredRequirements = useMemo(() => {
    return decision.requirements.filter((r) => {
      const q = reqQuery.trim().toLowerCase();
      if (q && !`${r.name} ${r.description} ${r.status}`.toLowerCase().includes(q)) return false;
      if (reqFilter === 'all') return true;
      if (reqFilter === 'open') return ['missing', 'unmet', 'unresolved', 'pending'].includes(r.status) && r.applicability !== 'not_applicable';
      return r.applicability === reqFilter;
    });
  }, [decision.requirements, reqFilter, reqQuery]);

  const reqCounts = useMemo(() => {
    const c = { applicable: 0, conditional: 0, not_applicable: 0, open: 0 };
    decision.requirements.forEach((r: Requirement) => {
      c[r.applicability] += 1;
      if (['missing', 'unmet', 'unresolved', 'pending'].includes(r.status) && r.applicability !== 'not_applicable') c.open += 1;
    });
    return c;
  }, [decision.requirements]);

  const reEvaluate = () => {
    logAudit('EVALUATE', `Manual re-evaluation · ${decision.decisionId} · ruleset ${decision.rulesetVersion}`, 'Owner');
    toast('success', 'Evaluation complete', `Candidate pathway: ${decision.pathwayLabel} (${decision.form}) · ${decision.decisionId}`);
  };

  const openEscalationModal = () => {
    const firstUnresolved = decision.unresolved[0];
    setEscText(firstUnresolved ?? decision.summary);
    setEscClarify(
      firstUnresolved
        ? 'Please confirm the missing fact or resolve the conflict so the pathway can be finalised.'
        : 'Provide additional information for this case.',
    );
    setEscRule(unresolvedRules[0]?.ruleId ?? triggeredRules[0]?.ruleId ?? 'R-FSSAI-020');
    setEscCategory(decision.unmet.length ? 'Unmet prerequisite' : decision.unresolved.length ? 'Unresolved regulatory condition' : 'Human verification requested');
    setEscError('');
    setEscOpen(true);
  };

  const submitEscalation = () => {
    if (escText.trim().length < 12) {
      setEscError('Describe the conflict or missing information in at least 12 characters.');
      return;
    }
    if (escClarify.trim().length < 8) {
      setEscError('Add the clarification you are requesting.');
      return;
    }
    const id = addEscalation({
      issueCategory: escCategory,
      ruleId: escRule,
      conflict: escText.trim(),
      evidence: [
        `Decision ${decision.decisionId} (ruleset ${decision.rulesetVersion})`,
        ...decision.evidence.slice(0, 2).map((e) => `${e.sourceId} v${e.version} · ${e.clause}`),
      ],
      requestedClarification: escClarify.trim(),
    });
    setEscOpen(false);
    toast('success', `Escalation ${id} created`, 'It is queued for a human reviewer. No government authority was contacted.');
    navigate('/app/escalations');
  };

  return (
    <>
      <PageHeader
        index="04"
        eyebrow="Regulatory Intelligence"
        title={<>The decision, <em>fully traced.</em></>}
        subtitle="An inspectable, evidence-backed candidate pathway. Every conclusion is linked to a versioned rule and an official source extract."
        meta={
          <>
            <Badge tone="neutral" className="font-mono">{decision.decisionId}</Badge>
            <Badge tone="neutral" className="font-mono">{decision.rulesetVersion}</Badge>
            <StatusBadge status={decision.status} label={decision.status.replace('_', ' ')} />
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => openEvidence(0)}>
              <BookOpen size={14} /> Evidence ({decision.evidence.length})
            </Button>
            <Button variant="primary" onClick={reEvaluate}>
              <RefreshCw size={14} /> Re-evaluate
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* A. Candidate pathway */}
        <Panel className="relative overflow-hidden lg:col-span-5">
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <GlyphField
              colors={['#c8f065', '#f3f1ea', '#e7b45a', '#46bfa6']}
              cellSize={15}
              depth={10}
              tilt={22}
              perspective={60}
              sway={0.4}
              density={0.075}
              speed={0.12}
              trails={0.3}
              glow={0.55}
              scramble={0.3}
              fade={0.9}
              aberration={0.5}
              mouseInteraction
              burstOnClick
              opacity={0.6}
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,13,15,0.4)_0%,rgba(11,13,15,0.78)_42%,rgba(15,17,19,0.97)_100%)]" />
          </div>
          <div className="relative">
          <PanelHeader title="Candidate pathway" subtitle="Deterministic outcome from confirmed facts" icon={<Scale size={15} />} />
          <div className="p-4 sm:p-5">
            <p className="eyebrow">Recommended candidate pathway</p>
            <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-1.5">
              <p className="display text-[42px] leading-[0.95] text-ink">{decision.pathwayLabel}</p>
              <Badge tone="accent">{decision.form}</Badge>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-ink2">{decision.summary}</p>

            <dl className="mt-4 space-y-0 divide-y divide-line rounded-xl border border-line bg-ink/[0.02] px-3.5">
              {[
                ['Applicable business category', profile.productCategory || 'Not classified'],
                ['Evaluation status', humanize(decision.status)],
                ['Triggered rules', `${triggeredRules.length} of ${decision.rules.length} · ${decision.rulesetVersion}`],
                ['Turnover band applied', formatCrore(profile.turnoverCrore)],
                ['Last evaluated', fmtDate(decision.evaluatedAt, true)],
              ].map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-4 py-2.5">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="max-w-[58%] text-right text-xs font-medium leading-snug text-ink">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-4">
              <p className="eyebrow mb-2">Applicable conditions</p>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={profile.classificationConfirmed ? 'ok' : 'warn'}>Classification {profile.classificationConfirmed ? 'confirmed' : 'unresolved'}</Badge>
                <Badge tone={profile.capacityKgPerDay > 100 ? 'warn' : 'neutral'}>Capacity {profile.capacityKgPerDay} kg/day</Badge>
                <Badge tone={profile.premisesCount > 1 ? 'warn' : 'neutral'}>{profile.premisesCount} premises</Badge>
                <Badge tone={profile.proprietaryFood ? 'warn' : 'neutral'}>Proprietary: {profile.proprietaryFood ? 'Yes' : 'No'}</Badge>
                <Badge tone={profile.importing ? 'warn' : 'neutral'}>Import: {profile.importing ? 'Yes' : 'No'}</Badge>
                <Badge tone={profile.exporting ? 'warn' : 'neutral'}>Export: {profile.exporting ? 'Yes' : 'No'}</Badge>
                <Badge tone={profile.milling ? 'warn' : 'neutral'}>Milling: {profile.milling ? 'Yes' : 'No'}</Badge>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/app/readiness">
                <Button variant="secondary" size="sm">Requirements & prep <ArrowRight size={13} /></Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={openEscalationModal}>
                <AlertTriangle size={13} /> Request human review
              </Button>
            </div>
          </div>
          </div>
        </Panel>

        {/* B. Decision trace */}
        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Decision trace"
            subtitle="Business fact → Classification → Rule evaluation → Evidence → Outcome. Expand any stage."
            icon={<Sparkles size={15} />}
            actions={<Button variant="ghost" size="sm" onClick={() => openEvidence(0)}>View extracts</Button>}
          />
          <div className="p-4 sm:p-5">
            <TraceList steps={decision.trace} onEvidence={() => openEvidence(0)} />
          </div>
        </Panel>

        {/* D. Requirement classification */}
        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Requirement classification"
            subtitle={`${decision.requirements.length} tracked requirements · ${reqCounts.open} open`}
            actions={
              <div className="relative">
                <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  aria-label="Filter requirements"
                  value={reqQuery}
                  onChange={(e) => setReqQuery(e.target.value)}
                  placeholder="Filter requirements…"
                  className="h-8 w-full rounded-lg border border-line bg-bg/60 pl-8 pr-2.5 text-xs text-ink placeholder:text-muted focus:border-accent/50 focus:outline-none sm:w-52"
                />
              </div>
            }
          />
          <div className="flex flex-wrap gap-1.5 border-b border-line px-4 py-2.5 sm:px-5">
            {([
              ['all', `All ${decision.requirements.length}`],
              ['applicable', `Applicable ${reqCounts.applicable}`],
              ['conditional', `Conditional ${reqCounts.conditional}`],
              ['not_applicable', `Not applicable ${reqCounts.not_applicable}`],
              ['open', `Open ${reqCounts.open}`],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setReqFilter(id)}
                className={cn(
                  'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                  reqFilter === id ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line bg-ink/[0.02] text-ink2 hover:text-ink',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {filteredRequirements.length === 0 ? (
            <EmptyState title="No requirements match this filter" description="Clear the search or choose another status." />
          ) : (
            <ul className="divide-y divide-line">
              {filteredRequirements.map((r) => (
                <li key={r.id} className="hover-row flex flex-wrap items-start gap-x-3 gap-y-1.5 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1 basis-[260px]">
                    <p className="text-[13px] font-medium leading-snug text-ink">{r.name}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{r.description}</p>
                    <p className="mt-1 font-mono text-[10px] text-muted">{r.sourceId} · {r.clause}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Badge tone={r.applicability === 'applicable' ? 'accent' : r.applicability === 'conditional' ? 'warn' : 'neutral'}>
                      {humanize(r.applicability)}
                    </Badge>
                    <StatusBadge status={r.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* C. Evidence panel */}
        <Panel className="lg:col-span-5">
          <PanelHeader title="Regulatory evidence" subtitle="Sources attached to triggered rules" icon={<BookOpen size={15} />} />
          <ul className="divide-y divide-line">
            {decision.evidence.map((e: Evidence, i) => (
              <li key={`${e.sourceId}-${e.clause}`}>
                <button
                  type="button"
                  onClick={() => openEvidence(i)}
                  className="hover-row flex w-full items-start gap-3 px-4 py-3.5 text-left sm:px-5"
                >
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-ink/[0.03] text-ink2">
                    <FileText size={13} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] text-muted">{e.sourceId} · v{e.version}</span>
                      <Badge tone={e.status === 'superseded' ? 'danger' : 'ok'}>{e.status}</Badge>
                    </span>
                    <span className="mt-1 block text-[12px] font-medium leading-snug text-ink">{e.clause}</span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{e.authority} · published {fmtDate(e.publishedAt)} · effective {fmtDate(e.effectiveAt)}</span>
                    <span className="mt-1.5 line-clamp-2 block text-[11px] italic leading-relaxed text-ink2">“{e.extract}”</span>
                    <span className="mt-1 block font-mono text-[10px] text-muted">Original locator: {e.page}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        {/* E. Rule execution details */}
        <Panel className="lg:col-span-12">
          <PanelHeader
            title="Rule execution details"
            subtitle={`All ${decision.rules.length} rules evaluated against ruleset ${decision.rulesetVersion}. Rules run deterministically; no LLM makes the statutory decision.`}
            icon={<Scale size={15} />}
          />
          <div>
            {decision.rules.map((r) => {
              const evIndex = decision.evidence.findIndex((e) => e.sourceId === r.sourceId);
              return <RuleRow key={r.ruleId} rule={r} onSource={() => openEvidence(evIndex >= 0 ? evIndex : 0)} />;
            })}
          </div>
        </Panel>

        {/* F. Uncertainty and escalation */}
        <Panel className={`lg:col-span-12 ${decision.unresolved.length || decision.unmet.length || decision.missingDocs.length ? 'border-warn/30 bg-[linear-gradient(140deg,rgba(240,177,74,0.05),transparent_45%)]' : ''}`}>
          <PanelHeader
            title="Uncertainty and escalation"
            subtitle="Conflicts, missing facts and unresolved regulatory classifications. No unsupported final conclusion is issued."
            icon={<AlertTriangle size={15} />}
            actions={
              <Button variant="secondary" size="sm" onClick={openEscalationModal}>
                <AlertTriangle size={13} /> Create escalation request
              </Button>
            }
          />
          <div className="grid gap-4 p-4 sm:grid-cols-3 sm:p-5">
            {[
              {
                title: 'Unresolved conditions',
                items: decision.unresolved,
                empty: 'No unresolved regulatory conditions.',
                tone: 'warn' as const,
              },
              {
                title: 'Unmet prerequisites',
                items: decision.unmet,
                empty: 'No unmet prerequisites.',
                tone: 'danger' as const,
              },
              {
                title: 'Missing information',
                items: decision.missingDocs,
                empty: 'No missing documents detected.',
                tone: 'warn' as const,
              },
            ].map((block) => (
              <div key={block.title} className="rounded-lg border border-line bg-ink/[0.015] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">{block.title}</p>
                  <Badge tone={block.items.length ? block.tone : 'ok'}>{block.items.length}</Badge>
                </div>
                {block.items.length === 0 ? (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted"><Minus size={12} /> {block.empty}</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {block.items.map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink2">
                        <span className={cn('mt-[6px] h-1 w-1 shrink-0 rounded-full', block.tone === 'danger' ? 'bg-danger' : 'bg-warn')} />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 sm:px-5">
            <p className="text-[11px] text-muted">
              {escalations.filter((e) => e.status === 'open' || e.status === 'under_review').length} open escalation(s) in this workspace. Requests are internal and never sent to a government authority.
            </p>
            <Link to="/app/escalations" className="text-xs text-accent hover:underline">Open Escalation Centre →</Link>
          </div>
        </Panel>
      </div>

      <EvidenceDrawer open={evidenceOpen} onClose={() => setEvidenceOpen(false)} evidence={decision.evidence} initialIndex={evidenceIndex} />

      <Modal
        open={escOpen}
        onClose={() => setEscOpen(false)}
        title="Create escalation request"
        description="For human review inside this workspace. No authorised government channel is connected, so nothing is dispatched to FSSAI."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEscOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={submitEscalation}><AlertTriangle size={14} /> Create escalation</Button>
          </>
        }
      >
        <div className="space-y-4">
          {escError && <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger" role="alert">{escError}</p>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="esc-cat" className="label">Issue category</label>
              <select id="esc-cat" className="input" value={escCategory} onChange={(e) => setEscCategory(e.target.value)}>
                {['Unresolved regulatory condition', 'Unmet prerequisite', 'Ambiguous product classification', 'Conflicting premises addresses', 'Cross-document legal-name inconsistency', 'Human verification requested'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="esc-rule" className="label">Relevant rule</label>
              <select id="esc-rule" className="input font-mono text-xs" value={escRule} onChange={(e) => setEscRule(e.target.value)}>
                {decision.rules.filter((r) => r.status !== 'not_triggered').map((r) => (
                  <option key={r.ruleId} value={r.ruleId}>{r.ruleId} — {r.title}</option>
                ))}
                <option value="R-FSSAI-020">R-FSSAI-020 — Unresolved classification</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="esc-text" className="label">Missing or conflicting information</label>
            <textarea id="esc-text" rows={3} className="w-full rounded-lg border border-line bg-bg/60 px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent/60 focus:outline-none" value={escText} onChange={(e) => setEscText(e.target.value)} />
          </div>
          <div>
            <label htmlFor="esc-clarify" className="label">Requested clarification</label>
            <textarea id="esc-clarify" rows={2} className="w-full rounded-lg border border-line bg-bg/60 px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent/60 focus:outline-none" value={escClarify} onChange={(e) => setEscClarify(e.target.value)} />
          </div>
          <p className="rounded-lg border border-line bg-ink/[0.02] px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            Case {caseId} · Decision {decision.decisionId} · Business twin facts and supporting extracts are attached automatically.
          </p>
        </div>
      </Modal>
    </>
  );
}
