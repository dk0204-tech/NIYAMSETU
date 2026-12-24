import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileDown,
  FileText,
  FolderOpen,
  ListChecks,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { PageHeader, Badge, Button, Panel, PanelHeader, StatusBadge, Modal, EmptyState } from '@/components/shared/ui';
import { EvidenceDrawer } from '@/components/shared/EvidenceDrawer';
import { toast } from '@/components/shared/Toast';
import { useAppStore } from '@/stores/useAppStore';
import { useDecision } from '@/hooks/useDecision';
import { formatCrore, formatState } from '@/services/regulatory/engine';
import { buildReportHtml, downloadHtml, printHtml, type ReportKind } from '@/services/document/report';
import type { Requirement } from '@/types';
import { cn, fmtDate, humanize } from '@/utils';

type FieldState = 'confirmed' | 'pending' | 'missing' | 'unconfirmed';

function FieldChip({ state }: { state: FieldState }) {
  const map: Record<FieldState, 'ok' | 'warn' | 'danger' | 'accent'> = {
    confirmed: 'ok',
    pending: 'warn',
    missing: 'danger',
    unconfirmed: 'accent',
  };
  const label: Record<FieldState, string> = {
    confirmed: 'Confirmed',
    pending: 'Pending',
    missing: 'Missing',
    unconfirmed: 'Extracted, unconfirmed',
  };
  return <Badge tone={map[state]}>{label[state]}</Badge>;
}

export function Readiness() {
  const profile = useAppStore((s) => s.profile);
  const documents = useAppStore((s) => s.documents);
  const escalations = useAppStore((s) => s.escalations);
  const versions = useAppStore((s) => s.versions);
  const twinVersion = useAppStore((s) => s.twinVersion);
  const caseId = useAppStore((s) => s.caseId);
  const businessId = useAppStore((s) => s.businessId);
  const audit = useAppStore((s) => s.audit);
  const addReport = useAppStore((s) => s.addReport);
  const decision = useDecision();

  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [evidenceIndex, setEvidenceIndex] = useState(0);
  const [preview, setPreview] = useState<{ kind: ReportKind; title: string; html: string } | null>(null);
  const [escId, setEscId] = useState<string>('');

  const latestEscalation = escalations.find((e) => e.id === escId) ?? escalations[0];

  const requiredDocs = useMemo(
    () => decision.requirements.filter((r) => r.docCategory && r.applicability === 'applicable'),
    [decision.requirements],
  );
  const conditionalDocs = useMemo(
    () => decision.requirements.filter((r) => r.applicability === 'conditional' || (r.applicability === 'not_applicable' && r.docCategory)),
    [decision.requirements],
  );
  const unresolvedReqs = useMemo(
    () => decision.requirements.filter((r) => r.applicability === 'applicable' && ['unresolved', 'unmet'].includes(r.status)),
    [decision.requirements],
  );

  const openEvidence = (idx: number) => {
    setEvidenceIndex(idx);
    setEvidenceOpen(true);
  };

  const actionFor = (r: Requirement): { label: string; to: string } | null => {
    if (r.applicability === 'not_applicable') return null;
    if (r.status === 'met') return { label: 'View', to: '/app/documents' };
    if (r.id === 'REQ-APP' || r.id === 'REQ-DIRECTORS' || r.id === 'REQ-FSMS' || r.id === 'REQ-PROP' || r.id === 'REQ-IMPORT' || r.id === 'REQ-EXPORT' || r.id === 'REQ-MILLING') {
      return { label: 'Prepare', to: '#application' };
    }
    if (r.id === 'REQ-APPROVAL') return { label: 'Open escalation', to: '/app/escalations' };
    if (r.id === 'REQ-MULTI') return { label: 'Edit twin', to: '/app/business-twin' };
    if (r.id === 'REQ-PRODUCT') return { label: 'Confirm classification', to: '/app/business-twin' };
    return { label: r.actionLabel ?? 'Resolve', to: r.docCategory ? '/app/documents' : '/app/regulatory' };
  };

  const generate = (kind: ReportKind) => {
    if (kind === 'escalation' && !latestEscalation) {
      toast('error', 'No escalation available', 'Create an escalation request from Regulatory Intelligence first.');
      return;
    }
    const { title, html } = buildReportHtml(kind, {
      caseId,
      businessId,
      profile,
      decision,
      documents,
      twinVersion,
      versions,
      audit,
      escalation: kind === 'escalation' ? latestEscalation : undefined,
      generatedAt: new Date().toISOString(),
    });
    setPreview({ kind, title, html });
    addReport(kind, title);
    toast('success', 'Report generated locally', 'Preview opened. Download or print a copy. Nothing was filed.');
  };

  const appFields = useMemo<{ label: string; value: string; state: FieldState }[]>(() => {
    const licence = decision.form === 'Form B';
    const docState = (name: string): 'ok' | 'missing' | 'unresolved' => {
      if (decision.missingDocs.some((m) => m.toLowerCase().includes(name))) return 'missing';
      if (decision.unresolved.some((u) => u.toLowerCase().includes(name))) return 'unresolved';
      return 'ok';
    };
    const fields: { label: string; value: string; state: FieldState }[] = [
      { label: 'Legal name of applicant', value: profile.legalName, state: 'confirmed' },
      { label: 'Entity type', value: profile.entityType ?? '—', state: profile.entityType ? 'confirmed' : 'pending' },
      { label: 'Registration number', value: profile.registrationNumber ?? '—', state: profile.registrationNumber ? 'confirmed' : 'pending' },
      { label: 'Premises address', value: profile.address ?? '—', state: decision.requirements.find((r) => r.id === 'REQ-PREMISES')?.status === 'unresolved' ? 'pending' : 'confirmed' },
      { label: 'State / district / municipality', value: `${profile.state ?? '—'} / ${profile.district ?? '—'} / ${profile.municipality ?? '—'}`, state: profile.state ? 'confirmed' : 'pending' },
      { label: 'Authorised signatory', value: 'Lakshmi Devi · Owner', state: 'confirmed' },
      { label: 'Business activity', value: profile.activity, state: 'confirmed' },
      { label: 'Annual turnover', value: formatCrore(profile.turnoverCrore), state: 'confirmed' },
      { label: 'Reported workers', value: profile.reportedWorkers !== null ? String(profile.reportedWorkers) : '—', state: profile.reportedWorkers !== null ? 'confirmed' : 'pending' },
      { label: 'Verified legal employee count', value: profile.verifiedLegalEmployeeCount !== null ? String(profile.verifiedLegalEmployeeCount) : 'Not yet clarified', state: profile.verifiedLegalEmployeeCount !== null ? 'confirmed' : 'pending' },
      { label: 'Employee count status', value: profile.employeeCountStatus, state: profile.employeeCountStatus === 'CONFIRMED' ? 'confirmed' : 'pending' },
      { label: 'Commencement date', value: profile.commencementDate ?? '—', state: profile.commencementDate ? 'confirmed' : 'pending' },
      { label: 'Premises ownership', value: profile.premisesOwnership, state: 'confirmed' },
      { label: 'Number of premises', value: String(profile.premisesCount), state: profile.premisesCountConfirmed ? 'confirmed' : 'pending' },
      { label: 'Registration procedure', value: 'Self-registration on intimation', state: 'confirmed' },
      { label: 'Renewal status', value: decision.renewalStatus, state: 'confirmed' },
      { label: 'Municipal trade licence', value: decision.municipalTradeLicence, state: decision.municipalTradeLicence === 'CONDITIONAL_NEEDS_LOCAL_VERIFICATION' ? 'pending' : 'confirmed' },
    ];
    if (profile.premisesProofAvailable === false) {
      fields.push({ label: 'Premises proof', value: 'Not available — alternative proof required', state: 'missing' });
    }
    if (profile.gstRegistered) {
      fields.push({ label: 'GST registration', value: 'Registered · separate check', state: 'confirmed' });
    }
    if (profile.udyamRegistered) {
      fields.push({ label: 'Udyam registration', value: 'Registered · separate check', state: 'confirmed' });
    }
    return fields;
  }, [profile, decision]);

  return (
    <>
      <PageHeader
        index="06"
        eyebrow="Readiness Workspace"
        title={<>From gap to <em>ready.</em></>}
        subtitle="The single preparation area: review the snapshot, close requirement gaps, prepare the mock application and export demonstration reports."
        meta={
          <>
            <Badge tone="neutral">{profile.legalName}</Badge>
            <Badge tone="accent">{decision.pathwayLabel} · {decision.form}</Badge>
            <StatusBadge status={decision.status} label={decision.status.replace('_', ' ')} />
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => generate('mock-application')}>
              <FileDown size={14} /> Mock application
            </Button>
            <Button variant="primary" onClick={() => generate('decision-pack')}>
              <Download size={14} /> Generate report
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* A. Final business snapshot */}
        <Panel className="lg:col-span-4">
          <PanelHeader title="Final business snapshot" subtitle={`Twin v${twinVersion} · confirmed facts`} icon={<ClipboardCheck size={15} />} actions={<Link to="/app/business-twin" className="text-xs text-accent hover:underline">Edit</Link>} />
          <dl className="divide-y divide-line px-4 sm:px-5">
            {[
              ['Business type', profile.entityType ?? '—'],
              ['Activity', profile.activity],
              ['Turnover', formatCrore(profile.turnoverCrore)],
              ['Reported workers', profile.reportedWorkers !== null ? String(profile.reportedWorkers) : '—'],
              ['Premises', `${profile.premisesCount} · ${profile.premisesOwnership}`],
              ['Jurisdiction', formatState(profile)],
              ['Employee count status', profile.employeeCountStatus],
            ].map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-xs text-muted">{k}</dt>
                <dd className="max-w-[64%] text-right text-xs font-medium leading-snug text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-line px-4 py-3 sm:px-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted">Employee count status</span>
              <StatusBadge status={profile.employeeCountStatus === 'CONFIRMED' ? 'confirmed' : 'pending'} />
            </div>
          </div>
        </Panel>

        {/* B. Candidate pathway */}
        <Panel className="lg:col-span-4">
          <PanelHeader title="Candidate regulatory pathway" subtitle="Deterministic · evidence-backed" icon={<ShieldAlert size={15} />} />
          <div className="p-4 sm:p-5">
            <p className="eyebrow">Candidate pathway</p>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <p className="display text-[38px] leading-[0.95] text-ink">{decision.pathwayLabel}</p>
              <Badge tone="accent">{decision.form}</Badge>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-ink2">{decision.summary}</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ['Missing', decision.missingDocs.length, 'warn'],
                ['Unmet', decision.unmet.length, 'danger'],
                ['Unresolved', decision.unresolved.length, 'warn'],
              ].map(([label, count, tone]) => (
                <div key={String(label)} className="rounded-lg border border-line bg-ink/[0.015] px-2.5 py-2.5 text-center">
                  <p className={cn('display text-[26px] leading-none num', count === 0 ? 'text-ok' : tone === 'danger' ? 'text-danger' : 'text-warn')}>{count as number}</p>
                  <p className="mt-1 text-[10px] text-muted">{label}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/app/regulatory">
                <Button variant="secondary" size="sm">Decision trace <ArrowRight size={12} /></Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={() => openEvidence(0)}>
                <BookOpen size={13} /> Sources ({decision.evidence.length})
              </Button>
            </div>
            <p className="mt-3 font-mono text-[10px] text-muted">{decision.decisionId} · {decision.rulesetVersion}</p>
          </div>
        </Panel>

        {/* D. Document checklist groups */}
        <Panel className="lg:col-span-4">
          <PanelHeader title="Document checklist" subtitle="Organized by requirement state" icon={<FolderOpen size={15} />} />
          <div className="scroll-thin max-h-[360px] space-y-3.5 overflow-y-auto p-4 sm:p-5">
            {[
              { title: 'Required documents', items: requiredDocs.filter((r) => r.applicability === 'applicable'), tone: 'accent' as const },
              { title: 'Missing documents', items: requiredDocs.filter((r) => r.status === 'missing'), tone: 'warn' as const },
              { title: 'Conditional documents', items: conditionalDocs, tone: 'neutral' as const },
              { title: 'Verified information', items: decision.requirements.filter((r) => r.status === 'met'), tone: 'ok' as const },
              { title: 'Unresolved requirements', items: unresolvedReqs, tone: 'danger' as const },
            ].map((group) => (
              <div key={group.title}>
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-ink2">{group.title}</p>
                  <Badge tone={group.items.length ? group.tone : 'neutral'}>{group.items.length}</Badge>
                </div>
                {group.items.length === 0 ? (
                  <p className="text-[11px] text-muted">None.</p>
                ) : (
                  <ul className="space-y-1">
                    {group.items.map((r) => (
                      <li key={r.id} className="flex items-start justify-between gap-2 text-[11px] leading-relaxed text-ink2">
                        <span className="min-w-0">
                          {r.name}
                          {group.title === 'Conditional documents' && r.applicability === 'not_applicable' && <span className="text-muted"> — not applicable</span>}
                        </span>
                        {group.title !== 'Required documents' && group.title !== 'Conditional documents' && group.title !== 'Missing documents' && (
                          <StatusBadge status={r.status} className="!text-[9px]" />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </Panel>

        {/* C. Requirement checklist */}
        <Panel className="lg:col-span-8">
          <PanelHeader
            title="Requirement checklist"
            subtitle={`${decision.requirements.length} requirements evaluated · actioned directly from here`}
            icon={<ListChecks size={15} />}
          />
          <div className="scroll-thin max-h-[560px] overflow-y-auto">
            <ul className="divide-y divide-line">
              {decision.requirements.map((r) => {
                const action = actionFor(r);
                return (
                  <li key={r.id} className={cn('hover-row flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3.5 sm:px-5', r.applicability === 'not_applicable' && 'opacity-60')}>
                    <div className="min-w-0 flex-1 basis-[280px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[13px] font-medium leading-snug text-ink">{r.name}</p>
                        {r.applicability === 'conditional' && <Badge tone="warn">Conditional</Badge>}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{r.description}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <Badge tone={r.applicability === 'applicable' ? 'accent' : r.applicability === 'conditional' ? 'warn' : 'neutral'}>{humanize(r.applicability)}</Badge>
                        <StatusBadge status={r.status} />
                        <button type="button" onClick={() => openEvidence(Math.max(0, decision.evidence.findIndex((e) => e.sourceId === r.sourceId)))} className="inline-flex items-center gap-1 font-mono text-[10px] text-muted hover:text-accent">
                          <BookOpen size={11} /> {r.sourceId} · {r.clause}
                        </button>
                      </div>
                    </div>
                    {action && (
                      action.to.startsWith('#') ? (
                        <a href={action.to}>
                          <Button size="sm" variant={r.status === 'met' ? 'ghost' : 'secondary'}>{action.label}</Button>
                        </a>
                      ) : (
                        <Link to={action.to}>
                          <Button size="sm" variant={r.status === 'met' ? 'ghost' : 'secondary'}>{action.label} {r.status !== 'met' && <ArrowRight size={12} />}</Button>
                        </Link>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </Panel>

        {/* E. Application preparation */}
        <Panel className="lg:col-span-12" id="application">
          <PanelHeader
            title={`Application preparation — Mock ${decision.form}`}
            subtitle="Field-level readiness for the demonstration application. Status reflects confirmed facts, pending preparation and missing documents."
            icon={<FileText size={15} />}
            actions={<Badge tone="gold">Mock · not an FSSAI form</Badge>}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-ink/[0.02] text-[10px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium sm:px-5">Field</th>
                  <th className="px-4 py-2.5 font-medium">Value from twin / preparation</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {appFields.map((f) => (
                  <tr key={f.label} className="hover-row align-top">
                    <td className="px-4 py-2.5 font-medium text-ink sm:px-5">{f.label}</td>
                    <td className="max-w-[420px] px-4 py-2.5 leading-relaxed text-ink2">{f.value}</td>
                    <td className="px-4 py-2.5">
                      <FieldChip state={f.state} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 text-[11px] text-muted sm:px-5">
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-ok" /> Confirmed</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-warn" /> Pending</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-danger" /> Missing</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-accent" /> Extracted but unconfirmed</span>
            <span className="ml-auto">Form selection follows the candidate pathway: {decision.form}</span>
          </div>
        </Panel>

        {/* F. Generate reports */}
        <Panel className="lg:col-span-12">
          <PanelHeader title="Generate demonstration reports" subtitle="All files are generated locally in your browser. Nothing is submitted to FSSAI or any authority." icon={<Download size={15} />} />
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3 sm:p-5">
            {[
              { kind: 'decision-pack' as ReportKind, title: 'Readiness decision pack', desc: 'Snapshot, candidate pathway, rules, requirements, evidence extracts and audit trail.', icon: ClipboardCheck, tone: 'accent' },
              { kind: 'mock-application' as ReportKind, title: `Mock ${decision.form} application`, desc: `Structured ${decision.form} with confirmed, pending and missing fields, marked “Mock — not filed”.`, icon: FileText, tone: 'gold' },
              { kind: 'escalation' as ReportKind, title: 'Escalation request', desc: 'Human-review request with conflict, evidence, clarification and reviewer notes. Not dispatched.', icon: AlertTriangle, tone: 'warn' },
            ].map((r) => (
              <div key={r.kind} className="flex flex-col rounded-xl border border-line bg-ink/[0.015] p-4">
                <span className={cn('grid h-9 w-9 place-items-center rounded-lg border', r.tone === 'accent' ? 'border-accent/25 bg-accent/10 text-accent' : r.tone === 'gold' ? 'border-gold/25 bg-gold/10 text-gold' : 'border-warn/25 bg-warn/10 text-warn')}>
                  <r.icon size={16} />
                </span>
                <h3 className="mt-3 text-[13px] font-semibold text-ink">{r.title}</h3>
                <p className="mt-1 flex-1 text-[11px] leading-relaxed text-muted">{r.desc}</p>
                {r.kind === 'escalation' && escalations.length > 0 && (
                  <div className="mt-3">
                    <label htmlFor="esc-select" className="label !text-[10px]">Escalation to include</label>
                    <select id="esc-select" className="input h-8 !text-[11px]" value={escId || escalations[0].id} onChange={(e) => setEscId(e.target.value)}>
                      {escalations.map((e) => (
                        <option key={e.id} value={e.id}>{e.id} — {e.issueCategory}</option>
                      ))}
                    </select>
                  </div>
                )}
                <Button
                  variant={r.kind === 'decision-pack' ? 'primary' : 'secondary'}
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => generate(r.kind)}
                  disabled={r.kind === 'escalation' && escalations.length === 0}
                >
                  <Download size={13} /> {r.kind === 'escalation' && escalations.length === 0 ? 'Create an escalation first' : 'Generate'}
                </Button>
              </div>
            ))}
          </div>
          {escalations.length === 0 && (
            <div className="border-t border-line px-4 py-3 sm:px-5">
              <p className="text-[11px] text-muted">
                Escalation report disabled: no escalation exists yet. <Link to="/app/regulatory" className="link">Create one from Regulatory Intelligence.</Link>
              </p>
            </div>
          )}
        </Panel>
      </div>

      <EvidenceDrawer open={evidenceOpen} onClose={() => setEvidenceOpen(false)} evidence={decision.evidence} initialIndex={evidenceIndex} />

      <Modal
        open={!!preview}
        onClose={() => setPreview(null)}
        title={preview?.title ?? 'Report preview'}
        description="Generated locally for demonstration. Not filed with FSSAI. Shows a preview only — use Download or Print to keep a copy."
        size="xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPreview(null)}>Close</Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (!preview) return;
                const safe = preview.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
                downloadHtml(`${safe}.html`, preview.html);
                toast('success', 'Download started', `${safe}.html`);
              }}
            >
              <Download size={14} /> Download HTML
            </Button>
            <Button variant="primary" onClick={() => preview && printHtml(preview.html)}>
              <Printer size={14} /> Print / save as PDF
            </Button>
          </>
        }
      >
        {preview && (
          <iframe
            title={preview.title}
            srcDoc={preview.html}
            className="h-[62vh] w-full rounded-lg border border-line bg-white"
            sandbox=""
          />
        )}
      </Modal>
    </>
  );
}
