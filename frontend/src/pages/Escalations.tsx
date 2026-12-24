import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  LifeBuoy,
  MessageSquarePlus,
  RotateCcw,
  Search,
  ShieldAlert,
  Undo2,
} from 'lucide-react';
import { PageHeader, Badge, Button, Panel, PanelHeader, StatusBadge, EmptyState } from '@/components/shared/ui';
import { EvidenceDrawer } from '@/components/shared/EvidenceDrawer';
import { toast } from '@/components/shared/Toast';
import { useAppStore } from '@/stores/useAppStore';
import { useDecision } from '@/hooks/useDecision';
import { formatCrore } from '@/services/regulatory/engine';
import { buildReportHtml, downloadHtml } from '@/services/document/report';
import type { Escalation, EscalationStatus, Evidence } from '@/types';
import { cn, fmtDate, humanize, timeAgo } from '@/utils';

const STATUS_FILTERS: { id: 'all' | EscalationStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'under_review', label: 'Under review' },
  { id: 'returned', label: 'Returned' },
  { id: 'resolved', label: 'Resolved' },
];

export function Escalations() {
  const escalations = useAppStore((s) => s.escalations);
  const updateEscalation = useAppStore((s) => s.updateEscalation);
  const profile = useAppStore((s) => s.profile);
  const decision = useDecision();
  const caseId = useAppStore((s) => s.caseId);
  const businessId = useAppStore((s) => s.businessId);
  const documents = useAppStore((s) => s.documents);
  const versions = useAppStore((s) => s.versions);
  const twinVersion = useAppStore((s) => s.twinVersion);
  const audit = useAppStore((s) => s.audit);
  const sources = useAppStore((s) => s.sources);

  const [filter, setFilter] = useState<'all' | EscalationStatus>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return escalations.filter((e) => {
      if (filter !== 'all' && e.status !== filter) return false;
      if (q && !`${e.id} ${e.businessName} ${e.issueCategory} ${e.ruleId} ${e.conflict}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [escalations, filter, query]);

  const selected: Escalation | null = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const openCount = escalations.filter((e) => e.status === 'open' || e.status === 'under_review').length;

  const evidenceForSelected = useMemo<Evidence[]>(() => {
    if (!selected) return decision.evidence;
    const rule = decision.rules.find((r) => r.ruleId === selected.ruleId) ?? decision.rules.find((r) => r.ruleId === 'R-TGSE-014');
    const source = sources.find((s) => s.id === (rule?.sourceId ?? 'src-tg-se-act-1988'));
    const clause = source?.clauses.find((c) => rule?.clause.includes(c.id)) ?? source?.clauses[0];
    const ev: Evidence[] = clause && source
      ? [
          {
            sourceId: source.id,
            title: source.title,
            authority: source.authority,
            publishedAt: source.publishedAt,
            effectiveAt: source.effectiveAt,
            version: source.version,
            clause: `cl. ${clause.id} · ${clause.heading}`,
            page: clause.page,
            extract: clause.text,
            status: source.status === 'superseded' ? 'superseded' : 'active',
          },
        ]
      : [];
    return [...ev, ...decision.evidence.filter((e) => !ev.some((x) => x.sourceId === e.sourceId && x.clause === e.clause))];
  }, [selected, decision, sources]);

  const addNote = () => {
    if (!selected) return;
    if (note.trim().length < 3) {
      setNoteError('Write a note with at least 3 characters.');
      return;
    }
    updateEscalation(selected.id, {}, { author: 'Regulatory reviewer (demo)', text: note.trim() });
    setNote('');
    setNoteError('');
    toast('success', 'Clarification note added', selected.id);
  };

  const changeStatus = (esc: Escalation, status: EscalationStatus, message: string) => {
    updateEscalation(esc.id, { status });
    toast(status === 'resolved' ? 'success' : 'info', `Escalation ${esc.id}`, message);
  };

  const downloadEscalation = (esc: Escalation) => {
    const { title, html } = buildReportHtml('escalation', {
      caseId,
      businessId,
      profile,
      decision,
      documents,
      twinVersion,
      versions,
      audit,
      escalation: esc,
      generatedAt: new Date().toISOString(),
    });
    downloadHtml(`${esc.id.toLowerCase()}-escalation-request.html`, html);
    toast('success', 'Escalation request generated', `${title} downloaded locally. Not dispatched.`);
  };

  return (
    <>
      <PageHeader
        index="09"
        eyebrow="Escalation Centre"
        title={<>When rules need a <em>human.</em></>}
        subtitle="Human intervention workspace for unresolved classifications, unmet prerequisites and conflicting evidence. No authorised government channel is connected, so nothing is sent to FSSAI."
        meta={
          <>
            <Badge tone={openCount ? 'danger' : 'ok'} dot>{openCount} open</Badge>
            <Badge tone="neutral">{escalations.length} total</Badge>
            <Badge tone="gold">Internal human review only</Badge>
          </>
        }
        actions={
          <Link to="/app/regulatory">
            <Button variant="primary"><ShieldAlert size={14} /> Create from decision</Button>
          </Link>
        }
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-warn/25 bg-warn/[0.05] px-4 py-3">
        <ShieldAlert size={15} className="mt-0.5 shrink-0 text-warn" />
        <p className="text-xs leading-relaxed text-ink2">
          <span className="font-medium text-ink">Not a government channel.</span> Escalations are recorded inside this demonstration workspace for a human reviewer. They are not transmitted to FSSAI or any authority, and no status here implies an official outcome.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* List */}
        <Panel className="lg:col-span-4">
          <PanelHeader title="Escalation queue" subtitle={`${filtered.length} shown`} icon={<LifeBuoy size={15} />} />
          <div className="space-y-2 border-b border-line p-3">
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                aria-label="Search escalations"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search case, issue, rule…"
                className="h-8 w-full rounded-lg border border-line bg-bg/60 pl-8 pr-2.5 text-xs text-ink placeholder:text-muted focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    'rounded-md border px-2 py-1 text-[10px] font-medium transition-colors',
                    filter === f.id ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line bg-ink/[0.02] text-ink2 hover:text-ink',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<LifeBuoy size={16} />}
              title={escalations.length === 0 ? 'No escalations yet' : 'No escalations match'}
              description={escalations.length === 0 ? 'Create one from Regulatory Intelligence, or apply demo scenario S3, S4, S5 or B2.' : 'Clear the search or choose another status.'}
              action={
                escalations.length === 0 ? (
                  <Link to="/app/regulatory"><Button size="sm" variant="secondary">Open Regulatory Intelligence</Button></Link>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => { setQuery(''); setFilter('all'); }}>Clear filters</Button>
                )
              }
            />
          ) : (
            <ul className="scroll-thin max-h-[620px] divide-y divide-line overflow-y-auto">
              {filtered.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(e.id)}
                    aria-current={selected?.id === e.id}
                    className={cn('w-full px-4 py-3.5 text-left transition-colors', selected?.id === e.id ? 'bg-accent/[0.08]' : 'hover:bg-ink/[0.03]')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-muted">{e.id}</span>
                      <StatusBadge status={e.status} label={e.status === 'open' ? 'Open' : humanize(e.status)} />
                    </div>
                    <p className="mt-1.5 text-[13px] font-medium leading-snug text-ink">{e.issueCategory}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{e.businessName}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] text-ink2">{e.ruleId}</span>
                      {e.scenario && <Badge tone="neutral">Scenario {e.scenario}</Badge>}
                      <span className="ml-auto text-[10px] text-muted">{timeAgo(e.createdAt)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Detail */}
        <div className="lg:col-span-8">
          {!selected ? (
            <Panel>
              <EmptyState icon={<LifeBuoy size={18} />} title="Select an escalation" description="Choose a case from the queue, or create a new escalation from the decision workspace." className="py-20" />
            </Panel>
          ) : (
            <div className="space-y-4">
              <Panel>
                <PanelHeader
                  title={selected.issueCategory}
                  subtitle={`${selected.id} · case ${selected.caseId} · ${selected.businessName}`}
                  icon={<LifeBuoy size={15} />}
                  actions={
                    <>
                      <StatusBadge status={selected.status} label={selected.status === 'open' ? 'Open' : humanize(selected.status)} />
                      <Button size="sm" variant="secondary" onClick={() => downloadEscalation(selected)}>
                        <Download size={13} /> Request document
                      </Button>
                    </>
                  }
                />
                <div className="space-y-4 p-4 sm:p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      ['Issue category', selected.issueCategory],
                      ['Relevant rule', `${selected.ruleId} — ${decision.rules.find((r) => r.ruleId === selected.ruleId)?.title ?? 'Escalation review'}`],
                      ['Assigned to', selected.assignedTo ?? 'Unassigned — human reviewer queue (demo)'],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-lg border border-line bg-ink/[0.015] p-3">
                        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">{k}</p>
                        <p className="mt-1 text-xs font-medium leading-snug text-ink">{v}</p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-lg border border-warn/25 bg-warn/[0.04] p-3.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-warn">
                      <ShieldAlert size={12} /> Missing or conflicting information
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink">{selected.conflict}</p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <p className="eyebrow mb-2">Supporting evidence</p>
                      <ul className="space-y-1.5">
                        {selected.evidence.map((ev, i) => (
                          <li key={i} className="flex items-start gap-2 text-[11px] leading-relaxed text-ink2">
                            <FileText size={12} className="mt-0.5 shrink-0 text-muted" /> {ev}
                          </li>
                        ))}
                      </ul>
                      <Button size="sm" variant="ghost" className="mt-2.5" onClick={() => setEvidenceOpen(true)}>
                        <BookOpen size={13} /> Inspect source material
                      </Button>
                    </div>
                    <div>
                      <p className="eyebrow mb-2">Requested clarification</p>
                      <p className="rounded-lg border border-line bg-ink/[0.015] px-3 py-2.5 text-[12px] leading-relaxed text-ink2">{selected.requestedClarification}</p>
                      <p className="mt-2 text-[10px] text-muted">Dispatched to authority: No — internal review record only.</p>
                    </div>
                  </div>
                </div>
              </Panel>

              {/* Business snapshot + actions */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Panel>
                  <PanelHeader title="Business profile" subtitle={`Twin v${twinVersion} · inspect only`} icon={<Building2 size={15} />} actions={<Link to="/app/business-twin" className="text-xs text-accent hover:underline">Open twin</Link>} />
                  <dl className="divide-y divide-line px-4 sm:px-5">
                    {[
                      ['Legal name', profile.legalName],
                      ['Entity type', profile.entityType],
                      ['Premises address', profile.address],
                      ['Turnover', formatCrore(profile.turnoverCrore)],
                      ['Employee count', `${profile.reportedWorkers ?? '—'} reported · ${profile.employeeCountStatus}`],
                      ['Pathway', decision.pathway],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-start justify-between gap-4 py-2.5">
                        <dt className="shrink-0 text-xs text-muted">{k}</dt>
                        <dd className="max-w-[64%] text-right text-xs font-medium leading-snug text-ink">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </Panel>

                <Panel>
                  <PanelHeader title="Reviewer actions" subtitle="Resolve, return for evidence, or add a note" icon={<CheckCircle2 size={15} />} />
                  <div className="space-y-3 p-4 sm:p-5">
                    <div>
                      <label htmlFor="esc-note" className="label">Clarification note</label>
                      <textarea
                        id="esc-note"
                        rows={3}
                        value={note}
                        onChange={(e) => { setNote(e.target.value); setNoteError(''); }}
                        placeholder="Record what you checked, what the owner confirmed, or what is still missing…"
                        className="w-full rounded-lg border border-line bg-bg/60 px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent/60 focus:outline-none"
                      />
                      {noteError && <p className="mt-1.5 text-xs text-danger">{noteError}</p>}
                      <Button size="sm" variant="secondary" className="mt-2" onClick={addNote}>
                        <MessageSquarePlus size={13} /> Add note
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2 border-t border-line pt-3.5">
                      {selected.status === 'open' && (
                        <Button size="sm" variant="secondary" onClick={() => changeStatus(selected, 'under_review', 'Marked under review.')}>
                          <Clock size={13} /> Start review
                        </Button>
                      )}
                      {(selected.status === 'open' || selected.status === 'under_review') && (
                        <>
                          <Button size="sm" variant="primary" onClick={() => changeStatus(selected, 'resolved', 'Marked resolved by the human reviewer (demo).')}>
                            <CheckCircle2 size={13} /> Resolve case
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => changeStatus(selected, 'returned', 'Returned to the owner for additional evidence.')}>
                            <Undo2 size={13} /> Return for evidence
                          </Button>
                        </>
                      )}
                      {(selected.status === 'resolved' || selected.status === 'returned') && (
                        <Button size="sm" variant="secondary" onClick={() => changeStatus(selected, 'under_review', 'Reopened for review.')}>
                          <RotateCcw size={13} /> Reopen
                        </Button>
                      )}
                    </div>
                    <p className="text-[10px] leading-relaxed text-muted">
                      Reviewer actions update this workspace only. They do not change the business twin or the applicable pathway automatically.
                    </p>
                  </div>
                </Panel>
              </div>

              {/* Notes timeline */}
              <Panel>
                <PanelHeader title="Review notes" subtitle={`${selected.notes.length} entries · case opened ${fmtDate(selected.createdAt, true)}`} icon={<Clock size={15} />} />
                {selected.notes.length === 0 ? (
                  <EmptyState icon={<ArrowLeft size={14} />} title="No notes yet" description="Add the first clarification note above." />
                ) : (
                  <ol className="divide-y divide-line">
                    {selected.notes.map((n) => (
                      <li key={n.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                        <span className={cn('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border', n.kind === 'status' ? 'border-warn/30 bg-warn/10 text-warn' : 'border-line bg-ink/[0.03] text-ink2')}>
                          {n.kind === 'status' ? <ArrowRight size={12} /> : <FileText size={12} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] text-muted">{n.author} · {fmtDate(n.at, true)}</p>
                          <p className="mt-0.5 text-[12px] leading-relaxed text-ink2">{n.text}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </Panel>
            </div>
          )}
        </div>
      </div>

      <EvidenceDrawer open={evidenceOpen} onClose={() => setEvidenceOpen(false)} evidence={evidenceForSelected} />
    </>
  );
}
