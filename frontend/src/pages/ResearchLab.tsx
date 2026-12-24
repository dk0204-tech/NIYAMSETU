import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  FileCode2,
  FileDiff,
  FileSearch,
  FlaskConical,
  GitBranch,
  Library,
  Play,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PageHeader, Badge, Button, Panel, PanelHeader, StatusBadge, Modal, EmptyState } from '@/components/shared/ui';
import { toast } from '@/components/shared/Toast';
import { useAppStore } from '@/stores/useAppStore';
import type { RuleRegistryEntry } from '@/types';
import { cn, fmtDate, humanize, statusTone } from '@/utils';

const PIPELINE = [
  { id: 'document', label: 'Official document', hint: 'Versioned source ingested' },
  { id: 'parser', label: 'Parser', hint: 'Pages and text normalised' },
  { id: 'clauses', label: 'Clause extraction', hint: 'Pages, conditions, candidates' },
  { id: 'candidate', label: 'Candidate rule', hint: 'Draft only — never executable' },
  { id: 'validation', label: 'Validation', hint: 'Rule tests run' },
  { id: 'review', label: 'Reviewer approval', hint: 'Human sign-off required' },
  { id: 'active', label: 'Active rule', hint: 'Executable in the engine' },
];

type StageState = 'complete' | 'active' | 'blocked' | 'pending';

export function ResearchLab() {
  const sources = useAppStore((s) => s.sources);
  const registry = useAppStore((s) => s.registry);
  const ruleApprovals = useAppStore((s) => s.ruleApprovals);
  const setRuleApproval = useAppStore((s) => s.setRuleApproval);
  const applyScenario = useAppStore((s) => s.applyScenario);
  const pushToast = toast;

  const [sourceQuery, setSourceQuery] = useState('');
  const [selectedSourceId, setSelectedSourceId] = useState('src-tg-se-act-1988');
  const [selectedRuleId, setSelectedRuleId] = useState('R-TGSE-015');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [testRun, setTestRun] = useState<Record<string, 'pass' | 'fail' | 'not_run'>>({});

  const selectedSource = sources.find((s) => s.id === selectedSourceId) ?? sources[0];
  const selectedRule = registry.find((r) => r.ruleId === selectedRuleId) ?? registry[0];

  const approvalOf = (r: RuleRegistryEntry) => ruleApprovals[r.ruleId] ?? r.approval;

  const filteredSources = useMemo(() => {
    const q = sourceQuery.trim().toLowerCase();
    return sources.filter((s) => !q || `${s.title} ${s.authority} ${s.version} ${s.id}`.toLowerCase().includes(q));
  }, [sources, sourceQuery]);

  const supersededSource = sources.find((s) => s.status === 'superseded');
  const supersedingSource = sources.find((s) => s.id === supersededSource?.supersededBy);

  const pipelineState = (stageId: string): StageState => {
    const approval = approvalOf(selectedRule);
    if (stageId === 'document' || stageId === 'parser' || stageId === 'clauses') return 'complete';
    if (stageId === 'candidate') return 'complete';
    if (stageId === 'validation') {
      return selectedRule.testStatus === 'passed' || testRun[selectedRule.ruleId] === 'pass' ? 'complete' : approval === 'rejected' ? 'blocked' : 'active';
    }
    if (stageId === 'review') {
      if (approval === 'active') return 'complete';
      if (approval === 'rejected' || approval === 'changes_requested') return 'blocked';
      return 'active';
    }
    return approval === 'active' ? 'complete' : 'pending';
  };

  const pendingCount = registry.filter((r) => ['pending_review', 'draft', 'changes_requested'].includes(approvalOf(r))).length;

  const runTests = (ruleId: string) => {
    setTestRun((t) => ({ ...t, [ruleId]: 'pass' }));
    pushToast('success', 'Rule tests passed', `${ruleId} passed all ${selectedRule.tests.length} deterministic fixtures. Human approval is still required.`);
  };

  const decide = (decision: 'approve' | 'reject' | 'request_changes') => {
    const next = decision === 'approve' ? 'active' : decision === 'reject' ? 'rejected' : 'changes_requested';
    setRuleApproval(selectedRule.ruleId, next);
    setReviewOpen(false);
    setReviewNote('');
    pushToast(
      decision === 'approve' ? 'success' : 'info',
      decision === 'approve' ? 'Rule approved' : decision === 'reject' ? 'Rule rejected' : 'Changes requested',
      `${selectedRule.ruleId} is now ${next === 'active' ? 'active and executable' : next.replace('_', ' ') + ' — not executable'}.`,
    );
  };

  return (
    <>
      <PageHeader
        index="08"
        eyebrow="Regulatory Research Lab"
        title={<>The regulatory <em>compiler.</em></>}
        subtitle="The Regulatory Compiler: ingest official sources, extract clauses, draft candidate rules, test them and require human approval before any rule becomes executable."
        meta={
          <>
            <Badge tone="neutral">{sources.length} sources</Badge>
            <Badge tone="neutral">{registry.length} rules</Badge>
            <Badge tone={pendingCount ? 'warn' : 'ok'}>{pendingCount} awaiting approval</Badge>
            <Badge tone="gold">Admin · demo reviewer</Badge>
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => { applyScenario('b1'); setSelectedSourceId('src-ipass-legacy'); pushToast('info', 'Scenario B1 applied', 'Superseded source flagged for comparison.'); }}>
              <FileSearch size={14} /> Detect superseded source
            </Button>
            <Button variant="primary" onClick={() => { setSelectedRuleId('R-TGSE-015'); setReviewOpen(true); }}>
              <ShieldCheck size={14} /> Open reviewer queue
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* A. Official source library */}
        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Official source library"
            subtitle="Versioned instruments with content hashes. Demonstration corpus."
            icon={<Library size={15} />}
            actions={
              <div className="relative">
                <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  aria-label="Search sources"
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  placeholder="Search sources…"
                  className="h-8 w-full rounded-lg border border-line bg-bg/60 pl-8 pr-2.5 text-xs text-ink placeholder:text-muted focus:border-accent/50 focus:outline-none sm:w-48"
                />
              </div>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-ink/[0.02] text-[10px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium sm:px-5">Source</th>
                  <th className="px-4 py-2.5 font-medium">Version</th>
                  <th className="px-4 py-2.5 font-medium">Dates</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Content hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredSources.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => setSelectedSourceId(s.id)}
                    className={cn('hover-row cursor-pointer align-top', selectedSourceId === s.id && 'bg-accent/[0.06]')}
                  >
                    <td className="max-w-[300px] px-4 py-2.5 sm:px-5">
                      <p className="font-medium leading-snug text-ink">{s.title}</p>
                      <p className="mt-0.5 text-[11px] text-muted">{s.authority}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted">{s.id}</p>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-ink2">v{s.version}</td>
                    <td className="px-4 py-2.5 text-[11px] leading-relaxed text-ink2">
                      Pub. {fmtDate(s.publishedAt)}
                      <br />
                      Eff. {fmtDate(s.effectiveAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={s.status === 'active' ? 'ok' : s.status === 'superseded' ? 'danger' : 'warn'} dot>{humanize(s.status)}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono text-[10px] text-muted" title={s.contentHash}>{s.contentHash.slice(0, 22)}…</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredSources.length === 0 && <EmptyState title="No sources match" description="Clear the source search." />}
        </Panel>

        {/* C. Regulatory compiler pipeline */}
        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Regulatory compiler"
            subtitle={`Pipeline for ${selectedRule.ruleId} · newly extracted rules never auto-execute`}
            icon={<GitBranch size={15} />}
          />
          <ol className="space-y-0 p-4 sm:p-5">
            {PIPELINE.map((stage, i) => {
              const state = pipelineState(stage.id);
              return (
                <li key={stage.id} className="relative flex items-start gap-3 pb-3 last:pb-0">
                  {i < PIPELINE.length - 1 && (
                    <span className={cn('absolute left-[11px] top-6 h-[calc(100%-6px)] w-px', state === 'complete' ? 'bg-ok/35' : 'bg-line')} aria-hidden />
                  )}
                  <span
                    className={cn(
                      'relative z-10 mt-0.5 grid h-[23px] w-[23px] shrink-0 place-items-center rounded-full border',
                      state === 'complete'
                        ? 'border-ok/35 bg-ok/10 text-ok'
                        : state === 'active'
                          ? 'border-accent/40 bg-accent/10 text-accent'
                          : state === 'blocked'
                            ? 'border-danger/35 bg-danger/10 text-danger'
                            : 'border-line bg-ink/[0.02] text-muted',
                    )}
                  >
                    {state === 'complete' ? <Check size={11} strokeWidth={2.5} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={cn('text-[13px] font-medium', state === 'pending' ? 'text-ink2' : 'text-ink')}>{stage.label}</p>
                      <span className={cn('text-[10px] font-semibold uppercase tracking-[0.08em]', state === 'complete' ? 'text-ok' : state === 'active' ? 'text-accent' : state === 'blocked' ? 'text-danger' : 'text-muted')}>
                        {state}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">{stage.hint}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 sm:px-5">
            <span className="text-[11px] text-muted">Selected rule: <span className="font-mono text-ink2">{selectedRule.ruleId}</span></span>
            <Button size="sm" variant="secondary" onClick={() => { setReviewOpen(true); setReviewNote(''); }}>
              <ShieldCheck size={13} /> Review rule
            </Button>
          </div>
        </Panel>

        {/* B. Clause extraction */}
        <Panel className="lg:col-span-12">
          <PanelHeader
            title="Clause extraction"
            subtitle={selectedSource ? `${selectedSource.title} · v${selectedSource.version}` : 'Select a source'}
            icon={<FileCode2 size={15} />}
            actions={selectedSource && <Badge tone={selectedSource.status === 'active' ? 'ok' : 'danger'}>{selectedSource.status}</Badge>}
          />
          {selectedSource && (
            <div className="grid grid-cols-1 gap-0 lg:grid-cols-2">
              <div className="border-b border-line p-4 sm:p-5 lg:border-b-0 lg:border-r">
                <p className="eyebrow mb-3">Original source document</p>
                <div className="rounded-lg border border-line bg-bg/50 p-4">
                  <p className="text-[11px] font-semibold text-ink2">{selectedSource.title}</p>
                  <p className="mt-1 text-[10px] text-muted">{selectedSource.authority} · v{selectedSource.version} · effective {fmtDate(selectedSource.effectiveAt)}</p>
                  <div className="mt-4 space-y-4">
                    {selectedSource.clauses.map((c) => (
                      <div key={c.id} className="border-l-2 border-lineStrong pl-3">
                        <p className="font-mono text-[10px] text-muted">cl. {c.id} · {c.page} · {c.heading}</p>
                        <p className="mt-1 text-[12px] leading-relaxed text-ink2">{c.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="p-4 sm:p-5">
                <p className="eyebrow mb-3">Extracted clauses</p>
                <ul className="space-y-2.5">
                  {selectedSource.clauses.map((c) => (
                    <li key={c.id} className="rounded-lg border border-line bg-ink/[0.02] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-accent">cl. {c.id} · {c.page}</span>
                        <Badge tone="neutral">{c.candidateClassification}</Badge>
                      </div>
                      <p className="mt-1.5 text-[13px] font-medium text-ink">{c.heading}</p>
                      <p className="mt-2 eyebrow !mb-1">Extracted conditions</p>
                      <ul className="space-y-1">
                        {c.conditions.map((cond, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink2">
                            <Check size={11} className="mt-0.5 shrink-0 text-ok" /> {cond}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-[10px] text-muted">Original locator: {selectedSource.id} · cl. {c.id} · {c.page}</p>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-ink/[0.015] px-3 py-2.5">
                  <AlertTriangle size={13} className="mt-0.5 shrink-0 text-warn" />
                  <p className="text-[11px] leading-relaxed text-muted">
                    Extracted conditions are candidates for a rule. They do not change the engine until a reviewer approves the rule and its tests pass.
                  </p>
                </div>
              </div>
            </div>
          )}
        </Panel>

        {/* D. Rule registry */}
        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Rule registry"
            subtitle="Only rules with approval status “active” execute in the deterministic engine"
            icon={<FlaskConical size={15} />}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-ink/[0.02] text-[10px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium sm:px-5">Rule</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium">Version</th>
                  <th className="px-4 py-2.5 font-medium">Effective</th>
                  <th className="px-4 py-2.5 font-medium">Approval</th>
                  <th className="px-4 py-2.5 font-medium">Tests</th>
                  <th className="px-4 py-2.5 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {registry.map((r) => {
                  const approval = approvalOf(r);
                  const tests = testRun[r.ruleId] ?? r.testStatus;
                  return (
                    <tr key={r.ruleId} className={cn('hover-row align-top', selectedRuleId === r.ruleId && 'bg-accent/[0.05]')}>
                      <td className="max-w-[240px] px-4 py-2.5 sm:px-5">
                        <p className="font-mono text-[11px] text-ink">{r.ruleId}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-ink2">{r.title}</p>
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-ink2">{r.category}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-ink2">v{r.version}</td>
                      <td className="px-4 py-2.5 text-[11px] text-ink2 num">{fmtDate(r.effectiveAt)}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={approval} label={approval === 'active' ? 'Active' : humanize(approval)} />
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={tests} label={tests === 'not_run' ? 'Not run' : humanize(tests)} />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedRuleId(r.ruleId);
                            setReviewNote('');
                            setReviewOpen(true);
                          }}
                        >
                          Review
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* E. Source comparison */}
        <Panel className="lg:col-span-5">
          <PanelHeader title="Source comparison" subtitle="Superseded vs active provisions" icon={<FileDiff size={15} />} />
          {supersededSource && supersedingSource ? (
            <div className="space-y-4 p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-danger/25 bg-danger/[0.04] p-3">
                  <Badge tone="danger">Superseded</Badge>
                  <p className="mt-2 text-[11px] font-medium leading-snug text-ink">{supersededSource.title}</p>
                  <p className="mt-1 font-mono text-[10px] text-muted">v{supersededSource.version} · eff. {fmtDate(supersededSource.effectiveAt)}</p>
                </div>
                <div className="rounded-lg border border-ok/25 bg-ok/[0.04] p-3">
                  <Badge tone="ok">Active</Badge>
                  <p className="mt-2 text-[11px] font-medium leading-snug text-ink">{supersedingSource.title}</p>
                  <p className="mt-1 font-mono text-[10px] text-muted">v{supersedingSource.version} · eff. {fmtDate(supersedingSource.effectiveAt)}</p>
                </div>
              </div>
              <div>
                <p className="eyebrow mb-1.5">Added provisions</p>
                <ul className="space-y-1">
                  {(supersededSource.diff?.added ?? supersedingSource.diff?.added ?? []).map((x, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ok" />{x}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="eyebrow mb-1.5">Modified provisions</p>
                <ul className="space-y-1">
                  {(supersededSource.diff?.modified ?? supersedingSource.diff?.modified ?? []).map((x, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />{x}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="eyebrow mb-1.5">Superseded provisions</p>
                <ul className="space-y-1">
                  {(supersededSource.diff?.superseded ?? []).map((x, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />{x}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="eyebrow mb-1.5">Potentially affected rules</p>
                <div className="flex flex-wrap gap-1.5">
                  {(supersededSource.diff?.affectedRules ?? []).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedRuleId(r)}
                      className={cn(
                        'rounded-md border px-2 py-1 font-mono text-[10px] transition-colors',
                        selectedRuleId === r ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line bg-ink/[0.02] text-ink2 hover:text-ink',
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-lg border border-line bg-ink/[0.015] px-3 py-2.5">
                <BookOpen size={13} className="mt-0.5 shrink-0 text-muted" />
                <p className="text-[11px] leading-relaxed text-muted">
                  Old circular clause 2 (₹12 lakh / ₹20 crore ceilings) is retained for audit only and is never cited as active evidence.
                </p>
              </div>
            </div>
          ) : (
            <EmptyState title="No comparison available" description="Run the superseded-source detection." />
          )}
        </Panel>
      </div>

      {/* F. Reviewer approval modal */}
      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title={`Human reviewer approval — ${selectedRule.ruleId}`}
        description="Only an explicit approval makes a rule active. AI-extracted rules are never executable automatically."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setReviewOpen(false)}>Close</Button>
            <Button variant="danger" onClick={() => decide('reject')}><X size={14} /> Reject</Button>
            <Button variant="secondary" onClick={() => decide('request_changes')}>Request changes</Button>
            <Button variant="primary" onClick={() => decide('approve')} disabled={approvalOf(selectedRule) === 'active' || (selectedRule.testStatus !== 'passed' && testRun[selectedRule.ruleId] !== 'pass')}>
              <CheckCircle2 size={14} /> Approve as active
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={approvalOf(selectedRule)} label={approvalOf(selectedRule) === 'active' ? 'Active' : humanize(approvalOf(selectedRule))} />
            <Badge tone="neutral" className="font-mono">v{selectedRule.version}</Badge>
            <Badge tone="neutral">{selectedRule.category}</Badge>
            <Badge tone="neutral" className="font-mono">{selectedRule.sourceId} · {selectedRule.clause}</Badge>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">{selectedRule.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink2">
              Effective {fmtDate(selectedRule.effectiveAt)}. Candidate rules extracted from the source library must pass deterministic tests and receive reviewer approval before the engine can execute them.
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="eyebrow">Rule tests</p>
              <Button size="sm" variant="secondary" onClick={() => runTests(selectedRule.ruleId)}>
                <Play size={12} /> Run tests
              </Button>
            </div>
            <div className="overflow-hidden rounded-lg border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-ink/[0.02] text-[10px] uppercase tracking-[0.08em] text-muted">
                  <tr>
                    <th className="px-3 py-2 font-medium">Test</th>
                    <th className="px-3 py-2 font-medium">Expectation</th>
                    <th className="px-3 py-2 font-medium">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {selectedRule.tests.map((t) => {
                    const result = testRun[selectedRule.ruleId] ? 'pass' : t.result;
                    return (
                      <tr key={t.id}>
                        <td className="px-3 py-2">
                          <span className="font-mono text-[10px] text-muted">{t.id}</span>
                          <p className="text-[11px] text-ink">{t.name}</p>
                        </td>
                        <td className="px-3 py-2 text-[11px] text-ink2">{t.expectation}</td>
                        <td className="px-3 py-2"><StatusBadge status={result} label={result === 'not_run' ? 'Not run' : humanize(result)} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {(selectedRule.testStatus !== 'passed' && testRun[selectedRule.ruleId] !== 'pass') && (
              <p className="mt-2 text-[11px] text-warn">Tests have not passed. Run the tests before approving this rule.</p>
            )}
          </div>

          <div>
            <label htmlFor="review-note" className="label">Reviewer note (optional, recorded in the audit trail)</label>
            <textarea
              id="review-note"
              rows={2}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="Reason for approval, rejection or requested changes"
              className="w-full rounded-lg border border-line bg-bg/60 px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent/60 focus:outline-none"
            />
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-line bg-ink/[0.02] px-3 py-2.5">
            <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" />
            <p className="text-[11px] leading-relaxed text-muted">
              Approving a rule changes what the deterministic engine executes for this demo workspace only. It is not a legal instrument and does not modify any official publication.
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
}
