import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Building2,
  Check,
  FileSearch,
  GitBranch,
  History,
  PencilLine,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PageHeader, Badge, Button, Panel, PanelHeader, StatusBadge, Modal, KV, EmptyState } from '@/components/shared/ui';
import { toast } from '@/components/shared/Toast';
import { useAppStore } from '@/stores/useAppStore';
import { useDecision } from '@/hooks/useDecision';
import { formatCrore, formatState, evaluateRegulatory, PATHWAY_LABEL } from '@/services/regulatory/engine';
import type { BusinessProfile, FactProvenance } from '@/types';
import { cn, fmtDate, humanize, statusTone } from '@/utils';
const TwinOrbit = lazy(() => import('@/components/shared/TwinOrbit').then((m) => ({ default: m.TwinOrbit })));
const AeroShards = lazy(() => import('@/components/shared/AeroShards').then((m) => ({ default: m.default }))) as unknown as ComponentType<Record<string, any>>;

const PROVENANCE_LABEL: Record<FactProvenance, string> = {
  USER_CONFIRMED: 'User confirmed',
  DOCUMENT_EXTRACTED: 'Document extracted',
  AI_INFERRED: 'AI inferred',
  SYSTEM_CALCULATED: 'System calculated',
  UNKNOWN: 'Unknown',
  CONFLICTED: 'Conflicted',
};

const PROVENANCE_TONE: Record<FactProvenance, 'ok' | 'accent' | 'warn' | 'neutral'> = {
  USER_CONFIRMED: 'ok',
  DOCUMENT_EXTRACTED: 'accent',
  AI_INFERRED: 'warn',
  SYSTEM_CALCULATED: 'neutral',
  UNKNOWN: 'warn',
  CONFLICTED: 'warn',
};

const FACT_ROWS: { key: keyof BusinessProfile; label: string }[] = [
  { key: 'legalName', label: 'Legal name' },
  { key: 'entityType', label: 'Entity type' },
  { key: 'state', label: 'State' },
  { key: 'district', label: 'District' },
  { key: 'municipality', label: 'Municipality' },
  { key: 'address', label: 'Premises address' },
  { key: 'activity', label: 'Business activity' },
  { key: 'turnoverCrore', label: 'Annual turnover' },
  { key: 'premisesCount', label: 'Operating premises' },
  { key: 'premisesOwnership', label: 'Premises ownership' },
  { key: 'reportedWorkers', label: 'Reported workers' },
  { key: 'verifiedLegalEmployeeCount', label: 'Verified legal employee count' },
  { key: 'employeeCountStatus', label: 'Employee count status' },
  { key: 'workforceIncludesOwner', label: 'Workforce includes owner' },
  { key: 'hasTraineesOrContractors', label: 'Has trainees or contractors' },
  { key: 'commencementDate', label: 'Commencement date' },
  { key: 'isManufacturingWorkshop', label: 'Manufacturing workshop' },
  { key: 'investmentCrore', label: 'Investment (crore)' },
  { key: 'gstRegistered', label: 'GST registered' },
  { key: 'udyamRegistered', label: 'Udyam registered' },
  { key: 'premisesProofAvailable', label: 'Premises proof available' },
  { key: 'interstateOperations', label: 'Interstate operations' },
];

function displayValue(key: keyof BusinessProfile, profile: BusinessProfile): string {
  const v = profile[key];
  if (key === 'turnoverCrore' || key === 'investmentCrore') return formatCrore(v as number | null);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (v === null) return '—';
  if (Array.isArray(v)) return v.join('; ');
  return String(v);
}

interface DraftState {
  legalName: string;
  entityType: string;
  state: string;
  district: string;
  municipality: string;
  address: string;
  turnoverCrore: string;
  premisesCount: string;
  premisesOwnership: string;
  reportedWorkers: string;
  verifiedLegalEmployeeCount: string;
  employeeCountStatus: string;
  workforceIncludesOwner: boolean;
  hasTraineesOrContractors: boolean;
  commencementDate: string;
  isManufacturingWorkshop: boolean;
  investmentCrore: string;
  gstRegistered: boolean;
  udyamRegistered: boolean;
  premisesProofAvailable: boolean;
  interstateOperations: boolean;
  profileVersion: number;
}

function toDraft(p: BusinessProfile): DraftState {
  return {
    legalName: p.legalName,
    entityType: p.entityType ?? '—',
    state: p.state ?? '—' ,
    district: p.district ?? '—',
    municipality: p.municipality ?? '—',
    address: p.address ?? '—',
    turnoverCrore: String(p.turnoverCrore ?? 0),
    premisesCount: String(p.premisesCount ?? 0),
    premisesOwnership: p.premisesOwnership ?? '—',
    reportedWorkers: p.reportedWorkers !== null ? String(p.reportedWorkers) : '—',
    verifiedLegalEmployeeCount: p.verifiedLegalEmployeeCount !== null ? String(p.verifiedLegalEmployeeCount) : '',
    employeeCountStatus: p.employeeCountStatus ?? 'NEEDS_CLARIFICATION',
    workforceIncludesOwner: p.workforceIncludesOwner ?? false,
    hasTraineesOrContractors: p.hasTraineesOrContractors ?? false,
    commencementDate: p.commencementDate ?? '—',
    isManufacturingWorkshop: p.isManufacturingWorkshop ?? false,
    investmentCrore: p.investmentCrore !== null ? String(p.investmentCrore) : '0',
    gstRegistered: p.gstRegistered ?? false,
    udyamRegistered: p.udyamRegistered ?? false,
    premisesProofAvailable: p.premisesProofAvailable ?? false,
    interstateOperations: p.interstateOperations ?? false,
    profileVersion: p.profileVersion ?? 1,
  };
}

export function BusinessTwin() {
  const navigate = useNavigate();
  const profile = useAppStore((s) => s.profile);
  const documents = useAppStore((s) => s.documents);
  const caseId = useAppStore((s) => s.caseId);
  const businessId = useAppStore((s) => s.businessId);
  const twinVersion = useAppStore((s) => s.twinVersion);
  const versions = useAppStore((s) => s.versions);
  const commitProfile = useAppStore((s) => s.commitProfile);
  const decision = useDecision();

  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState<DraftState>(() => toDraft(profile));
  const [draftError, setDraftError] = useState('');
  const [whatIf, setWhatIf] = useState<ReturnType<typeof evaluateRegulatory> | null>(null);
  const [webgpu, setWebgpu] = useState(false);
  const [shardsFailed, setShardsFailed] = useState(false);

  useEffect(() => {
    setWebgpu(typeof navigator !== 'undefined' && 'gpu' in navigator);
  }, []);

  const lastUpdated = versions[versions.length - 1]?.at ?? new Date().toISOString();

  const draftPatch = useMemo<Partial<BusinessProfile>>(() => {
    const turnover = Number(draft.turnoverCrore);
    const premises = Number(draft.premisesCount);
    const workers = Number(draft.reportedWorkers);
    const verified = draft.verifiedLegalEmployeeCount !== null ? Number(draft.verifiedLegalEmployeeCount) : null;
    const investment = draft.investmentCrore !== null ? Number(draft.investmentCrore) : null;
    return {
      legalName: draft.legalName.trim(),
      entityType: draft.entityType ?? profile.entityType,
      state: draft.state ?? profile.state,
      district: draft.district ?? profile.district,
      municipality: draft.municipality ?? profile.municipality,
      address: draft.address.trim(),
      turnoverCrore: Number.isFinite(turnover) ? turnover : profile.turnoverCrore,
      premisesCount: Number.isFinite(premises) ? Math.max(1, Math.round(premises)) : profile.premisesCount,
      premisesOwnership: (draft.premisesOwnership ?? profile.premisesOwnership) as BusinessProfile['premisesOwnership'],
      reportedWorkers: Number.isFinite(workers) ? workers : (Number.isFinite(profile.reportedWorkers) ? profile.reportedWorkers : null),
      verifiedLegalEmployeeCount: verified,
      employeeCountStatus: (draft.employeeCountStatus ?? profile.employeeCountStatus) as BusinessProfile['employeeCountStatus'],
      workforceIncludesOwner: draft.workforceIncludesOwner ?? profile.workforceIncludesOwner,
      hasTraineesOrContractors: draft.hasTraineesOrContractors ?? profile.hasTraineesOrContractors,
      commencementDate: draft.commencementDate ?? profile.commencementDate,
      isManufacturingWorkshop: draft.isManufacturingWorkshop ?? profile.isManufacturingWorkshop,
      investmentCrore: investment,
      gstRegistered: draft.gstRegistered ?? profile.gstRegistered,
      udyamRegistered: draft.udyamRegistered ?? profile.udyamRegistered,
      premisesProofAvailable: draft.premisesProofAvailable ?? profile.premisesProofAvailable,
      profileVersion: draft.profileVersion ?? profile.profileVersion,
      interstateOperations: draft.interstateOperations ?? profile.interstateOperations,
    };
  }, [draft, profile]);

  const validateDraft = (): string | null => {
    if (draft.legalName.trim().length < 3) return 'Legal name must be at least 3 characters.';
    if (draft.address.trim().length < 6) return 'Enter a premises address of at least 6 characters.';
      const t = Number(draft.turnoverCrore);
    if (!Number.isFinite(t) || t <= 0) return 'Turnover must be a number greater than 0.';
    if (t > 5000) return 'Turnover above ₹5,000 crore is outside this demo ruleset.';
    const r = Number(draft.reportedWorkers);
    if (!Number.isFinite(r) || r < 0 || r > 500) return 'Reported workers must be between 0 and 500.';
    const e = Number(draft.verifiedLegalEmployeeCount);
    if (e !== null && (!Number.isFinite(e) || e < 0)) return 'Verified legal employee count must be >= 0.';
    return null;
  };

  const openEdit = () => {
    setDraft(toDraft(profile));
    setDraftError('');
    setWhatIf(null);
    setEditOpen(true);
  };

  const handleSave = () => {
    const error = validateDraft();
    if (error) {
      setDraftError(error);
      return;
    }
    const changedKeys = (Object.keys(draftPatch) as (keyof BusinessProfile)[]).filter(
      (k) => JSON.stringify(draftPatch[k]) !== JSON.stringify(profile[k]),
    );
    if (changedKeys.length === 0) {
      setDraftError('No changes to save. Edit a field first.');
      return;
    }
    commitProfile(draftPatch, `Profile updated: ${changedKeys.map((k) => humanize(String(k))).join(', ')}`);
    setEditOpen(false);
    setWhatIf(null);
    toast('success', 'Business twin updated', `Saved as committed version v${twinVersion + 1}. Decision re-evaluated.`);
  };

  const handleWhatIf = () => {
    const error = validateDraft();
    if (error) {
      setDraftError(error);
      return;
    }
    const result = evaluateRegulatory({ ...profile, ...draftPatch }, documents, caseId, { simulation: true });
    setWhatIf(result);
    setDraftError('');
  };

  return (
    <>
      <PageHeader
        index="02"
        eyebrow="Business Digital Twin"
        title={<>{profile.legalName.replace(/,?\s*Pvt\.?\s*Ltd\.?$/i, '')} <em>twin.</em></>}
        subtitle="A structured, versioned model of the business. Every important fact carries its provenance, and every edit creates a new version."
        meta={
          <>
            <Badge tone="neutral" dot>Demo business</Badge>
            <span className="font-mono text-[11px] text-muted">{businessId}</span>
            <span className="font-mono text-[11px] text-muted">· {caseId}</span>
          </>
        }
        actions={
          <>
            <Link to="/app/simulator">
              <Button variant="secondary"><Sparkles size={14} /> Simulate changes</Button>
            </Link>
            <Button variant="primary" onClick={openEdit}><PencilLine size={14} /> Edit business profile</Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-1 overflow-hidden rounded-card border border-line bg-[radial-gradient(110%_130%_at_100%_0%,rgba(200,240,101,0.07),transparent_55%)] lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col justify-between gap-6 p-5 sm:p-6">
          <div>
            <p className="eyebrow">Living model · twin v{twinVersion}</p>
            <p className="display mt-2 text-[28px] leading-[1.05] text-ink sm:text-[34px]">
              One business. <em>Every fact, versioned.</em>
            </p>
            <p className="mt-3 max-w-lg text-xs leading-relaxed text-ink2">
              Facts, documents, evidence and rules stay linked. Change one fact and the constellation re-evaluates deterministically.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {[
              ['Confirmed facts', String(Object.values(profile.facts).filter((f) => f.confirmed).length)],
              ['Document extracts', String(documents.length)],
              ['Committed versions', String(versions.length)],
              ['Unresolved', String(decision.unresolved.length)],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{label}</p>
                <p className="display mt-1 text-[24px] leading-none text-ink">{value}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="relative hidden min-h-[260px] overflow-hidden border-l border-line bg-[radial-gradient(100%_120%_at_70%_20%,rgba(200,240,101,0.08),transparent_60%)] lg:block">
          <div className="absolute inset-0">
            <Suspense fallback={<div className="h-full w-full" />}>
              {webgpu && !shardsFailed ? (
                <AeroShards
                  shardColor="#c8f065"
                  accentColor="#e7b45a"
                  placement="full"
                  material="glass"
                  markers="plus"
                  count={1100}
                  shardSize={0.95}
                  depthOfField={0.75}
                  vignette={0.45}
                  glow={0.32}
                  mouseInteraction
                  mouseStrength={0.6}
                  parallax={0.5}
                  pulseOnClick
                  holdToGather
                  onError={() => setShardsFailed(true)}
                />
              ) : (
                <TwinOrbit tone={decision.status === 'determined' ? 'determined' : 'needs_clarification'} compact />
              )}
            </Suspense>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-bg/85 to-transparent" aria-hidden />
          <div className="pointer-events-none absolute inset-x-5 bottom-4 z-10 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-ink2">
            <span>Facts</span>
            <span>Documents</span>
            <span>Rules</span>
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Twin version', value: `v${twinVersion}`, sub: 'Committed updates' },
          { label: 'Last updated', value: fmtDate(lastUpdated), sub: fmtDate(lastUpdated, true).split(', ')[1] ?? '' },
          { label: 'Candidate pathway', value: PATHWAY_LABEL[decision.pathway], sub: `${decision.form} · ${decision.status.replace('_', ' ')}` },
          { label: 'Facts tracked', value: String(FACT_ROWS.length), sub: `${Object.values(profile.facts).filter((f) => f.confirmed).length} confirmed` },
        ].map((s) => (
          <Panel key={s.label} className="p-4">
            <p className="eyebrow">{s.label}</p>
            <p className="display mt-2 text-[28px] leading-none text-ink num">{s.value}</p>
            <p className="mt-1.5 text-[11px] text-muted">{s.sub}</p>
          </Panel>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {/* A. Business identity */}
          <Panel>
            <PanelHeader title="Business identity" subtitle="Legal entity, registration and location" icon={<Building2 size={15} />} />
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:grid-cols-2 sm:p-5">
              <KV label="Legal name" value={profile.legalName} />
              <KV label="Entity type" value={profile.entityType} />
              <KV label="Registration information" value={profile.registrationNumber} />
              <KV label="State of operation" value={formatState(profile)} />
              <div className="sm:col-span-2">
                <KV label="Registered premises address" value={profile.address} />
              </div>
              <div className="sm:col-span-2">
                <KV label="Business activity" value={profile.activity} />
              </div>
            </dl>
          </Panel>

          {/* B. Operations */}
          <Panel>
            <PanelHeader title="Operations" subtitle="Scale, capacity and physical footprint" icon={<GitBranch size={15} />} />
            <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-4 sm:p-5">
              {[
                ['Annual turnover', formatCrore(profile.turnoverCrore)],
                ['Reported workers', profile.reportedWorkers !== null ? String(profile.reportedWorkers) : '—'],
                ['Operating premises', String(profile.premisesCount)],
                ['Jurisdiction', formatState(profile)],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-2xs font-medium uppercase tracking-[0.08em] text-muted">{label}</p>
                  <p className="mt-1.5 text-[15px] font-semibold tracking-[-0.01em] text-ink num">{value}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-line px-4 py-3 sm:px-5">
              <p className="eyebrow mb-2">Production processes</p>
              <div className="flex flex-wrap gap-1.5">
                {['Receiving', 'Mixing', 'Frying', 'Seasoning', 'Packaging', 'Storage'].map((p) => (
                  <Badge key={p} tone="neutral">{p}</Badge>
                ))}
              </div>
            </div>
          </Panel>

          {/* C. Workforce & clarification facts */}
          <Panel>
            <PanelHeader title="Workforce & clarification facts" subtitle="Employee count and shop characteristics that drive the pathway" />
            <div className="space-y-4 p-4 sm:p-5">
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <KV label="Reported workers" value={profile.reportedWorkers !== null ? String(profile.reportedWorkers) : '—'} />
                <KV label="Verified legal employee count" value={profile.verifiedLegalEmployeeCount !== null ? String(profile.verifiedLegalEmployeeCount) : 'Not clarified'} />
                <KV label="Employee count status" value={profile.employeeCountStatus} />
                <KV label="Workforce includes owner" value={profile.workforceIncludesOwner === null ? '—' : profile.workforceIncludesOwner ? 'Yes' : 'No'} />
                <KV label="Has trainees or contractors" value={profile.hasTraineesOrContractors === null ? '—' : profile.hasTraineesOrContractors ? 'Yes' : 'No'} />
                <KV label="Manufacturing workshop" value={profile.isManufacturingWorkshop === null ? '—' : profile.isManufacturingWorkshop ? 'Yes' : 'No'} />
                <KV label="Commencement date" value={profile.commencementDate ?? '—'} />
                <KV label="Investment (crore)" value={formatCrore(profile.investmentCrore)} />
              </dl>
            </div>
          </Panel>

          {/* D. Regulatory conditions */}
          <Panel>
            <PanelHeader title="Regulatory conditions" subtitle="Conditions that change the applicable pathway and requirements" icon={<BadgeCheck size={15} />} />
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-b-card bg-line sm:grid-cols-3">
              {[
                ['Premises ownership', profile.premisesOwnership],
                ['Premises count', String(profile.premisesCount)],
                ['Premises proof available', profile.premisesProofAvailable ? 'Yes' : 'No'],
                ['GST registered', profile.gstRegistered === null ? '—' : profile.gstRegistered ? 'Yes' : 'No'],
                ['Udyam registered', profile.udyamRegistered === null ? '—' : profile.udyamRegistered ? 'Yes' : 'No'],
                ['Interstate operations', profile.interstateOperations === null ? '—' : profile.interstateOperations ? 'Yes' : 'No'],
              ].map(([label, value]) => (
                <div key={String(label)} className="bg-surface px-4 py-3.5 sm:px-5">
                  <p className="text-xs text-muted">{label}</p>
                  <p className="mt-1 text-[13px] font-medium text-ink">{value}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-line px-4 py-3 sm:px-5">
              <p className="text-[11px] leading-relaxed text-muted">
                Conditions are derived deterministically from confirmed facts. Any change is re-evaluated by ruleset {decision.rulesetVersion}; no rule is inferred by an LLM.
              </p>
            </div>
          </Panel>
        </div>

        {/* E. Version history */}
        <div className="space-y-4 lg:col-span-4">
          <Panel>
            <PanelHeader title="Version history" subtitle="Committed changes to the twin" icon={<History size={15} />} />
            <ol className="relative space-y-0 px-4 py-2 sm:px-5">
              {[...versions].reverse().map((v, idx) => (
                <li key={v.version} className="relative flex gap-3 py-3.5">
                  {idx < versions.length - 1 && <span className="absolute left-[11px] top-9 h-[calc(100%-18px)] w-px bg-line" aria-hidden />}
                  <span className="relative z-10 mt-0.5 grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                    <Check size={11} strokeWidth={2.4} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-semibold text-ink">Twin v{v.version}</p>
                      <Badge tone={v.mode === 'seed' ? 'neutral' : 'accent'}>{v.mode === 'seed' ? 'Seed' : 'Committed'}</Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">{fmtDate(v.at, true)}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink2">{v.summary}</p>
                    {v.changes.length > 0 && (
                      <ul className="mt-2 space-y-1 rounded-lg border border-line bg-bg/40 px-2.5 py-2">
                        {v.changes.map((c, i) => (
                          <li key={i} className="text-[11px] leading-relaxed text-ink2">
                            <span className="font-medium text-ink">{humanize(c.field)}:</span> {c.from} → {c.to}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel className="border-accent/20 bg-accent/[0.03] p-4">
            <p className="text-[13px] font-semibold text-ink">Committed update vs what-if</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink2">
              Saving an edit commits a new twin version and re-runs the rules. Running a what-if keeps the twin unchanged and shows a simulated outcome only.
            </p>
            <Link to="/app/simulator" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline">
              Open Scenario Simulator <Sparkles size={12} />
            </Link>
          </Panel>
        </div>
      </div>

      {/* Fact provenance */}
      <Panel className="mt-4">
        <PanelHeader
          title="Fact provenance"
          subtitle="Where each fact came from, whether the owner confirmed it, and its verification status"
          icon={<FileSearch size={15} />}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-ink/[0.02] text-[10px] uppercase tracking-[0.08em] text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium sm:px-5">Fact</th>
                <th className="px-4 py-2.5 font-medium">Current value</th>
                <th className="px-4 py-2.5 font-medium">Origin / source</th>
                <th className="px-4 py-2.5 font-medium">Provenance</th>
                <th className="px-4 py-2.5 font-medium">Owner confirmed</th>
                <th className="px-4 py-2.5 font-medium">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {FACT_ROWS.map((row) => {
                const meta = profile.facts[String(row.key)];
                return (
                  <tr key={String(row.key)} className="hover-row align-top">
                    <td className="px-4 py-2.5 font-medium text-ink sm:px-5">{row.label}</td>
                    <td className="max-w-[240px] px-4 py-2.5 leading-relaxed text-ink2">{displayValue(row.key, profile)}</td>
                    <td className="max-w-[220px] px-4 py-2.5 leading-relaxed text-muted">{meta?.source ?? 'Not recorded'}</td>
                    <td className="px-4 py-2.5">
                      {meta ? <Badge tone={PROVENANCE_TONE[meta.provenance]}>{PROVENANCE_LABEL[meta.provenance]}</Badge> : <span className="text-muted">—</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      {meta?.confirmed ? (
                        <span className="inline-flex items-center gap-1 text-ok"><Check size={12} /> Yes</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-warn"><X size={12} /> No</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {meta ? <Badge tone={statusTone(meta.verified)}>{humanize(meta.verified)}</Badge> : <span className="text-muted">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-4 py-3 sm:px-5">
          <p className="text-[11px] leading-relaxed text-muted">
            “Unverified” means no independent issuer check was performed. It does not mean the fact is false.
          </p>
        </div>
      </Panel>

      {/* Edit modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit business profile"
        description="Choose how to apply your changes: commit a new twin version, or run a temporary what-if simulation."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button variant="secondary" onClick={handleWhatIf}><Sparkles size={14} /> Run as what-if</Button>
            <Button variant="primary" onClick={handleSave}><Save size={14} /> Save committed update</Button>
          </>
        }
      >
        <div className="space-y-4">
          {draftError && (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger" role="alert">{draftError}</p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tw-name" className="label">Legal name</label>
              <input id="tw-name" className="input" value={draft.legalName} onChange={(e) => setDraft({ ...draft, legalName: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-entity" className="label">Entity type</label>
              <select id="tw-entity" className="input" value={draft.entityType} onChange={(e) => setDraft({ ...draft, entityType: e.target.value })}>
                {['Proprietorship', 'Partnership Firm', 'Private Limited Company', 'Public Limited Company', 'Limited Liability Partnership'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="tw-address" className="label">Premises address</label>
              <input id="tw-address" className="input" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-state" className="label">State</label>
              <input id="tw-state" className="input" value={draft.state} onChange={(e) => setDraft({ ...draft, state: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-district" className="label">District</label>
              <input id="tw-district" className="input" value={draft.district} onChange={(e) => setDraft({ ...draft, district: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-municipality" className="label">Municipality</label>
              <input id="tw-municipality" className="input" value={draft.municipality} onChange={(e) => setDraft({ ...draft, municipality: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-ownership" className="label">Premises ownership</label>
              <select id="tw-ownership" className="input" value={draft.premisesOwnership} onChange={(e) => setDraft({ ...draft, premisesOwnership: e.target.value })}>
                {['RENTED', 'OWNED', 'LEASED', 'SHARED', 'UNKNOWN'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tw-turnover" className="label">Annual turnover (₹ crore)</label>
              <input id="tw-turnover" className="input num" type="number" step="0.01" min="0.01" value={draft.turnoverCrore} onChange={(e) => setDraft({ ...draft, turnoverCrore: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-premises" className="label">Number of premises</label>
              <input id="tw-premises" className="input num" type="number" min="1" max="50" value={draft.premisesCount} onChange={(e) => setDraft({ ...draft, premisesCount: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-reported" className="label">Reported workers</label>
              <input id="tw-reported" className="input num" type="number" min="0" value={draft.reportedWorkers} onChange={(e) => setDraft({ ...draft, reportedWorkers: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-verified" className="label">Verified legal employee count</label>
              <input id="tw-verified" className="input num" type="number" min="0" value={draft.verifiedLegalEmployeeCount} onChange={(e) => setDraft({ ...draft, verifiedLegalEmployeeCount: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-status" className="label">Employee count status</label>
              <select id="tw-status" className="input" value={draft.employeeCountStatus} onChange={(e) => setDraft({ ...draft, employeeCountStatus: e.target.value })}>
                {['NEEDS_CLARIFICATION', 'CONFIRMED'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tw-commencement" className="label">Commencement date</label>
              <input id="tw-commencement" className="input" value={draft.commencementDate} onChange={(e) => setDraft({ ...draft, commencementDate: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-investment" className="label">Investment (crore)</label>
              <input id="tw-investment" className="input num" type="number" step="0.01" min="0" value={draft.investmentCrore} onChange={(e) => setDraft({ ...draft, investmentCrore: e.target.value })} />
            </div>
          </div>

          <fieldset className="rounded-lg border border-line p-3.5">
            <legend className="px-1.5 text-xs font-medium text-ink2">Workforce & premises flags</legend>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {([
                ['workforceIncludesOwner', 'Workforce includes owner'],
                ['hasTraineesOrContractors', 'Has trainees or contractors'],
                ['isManufacturingWorkshop', 'Manufacturing workshop'],
                ['gstRegistered', 'GST registered'],
                ['udyamRegistered', 'Udyam registered'],
                ['premisesProofAvailable', 'Premises proof available'],
                ['interstateOperations', 'Interstate operations'],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2.5 text-xs text-ink2">
                  <input
                    type="checkbox"
                    checked={draft[key]}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                    className="h-4 w-4 rounded border-lineStrong bg-bg accent-[#c8f065]"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {whatIf && (
            <div className="rounded-lg border border-accent/25 bg-accent/[0.05] p-3.5" role="status">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-accent">What-if simulation (not saved)</p>
                <Badge tone="accent">{whatIf.decisionId}</Badge>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <p className="text-ink2">
                  Current: <span className="font-medium text-ink">{PATHWAY_LABEL[decision.pathway]} ({decision.form})</span>
                </p>
                <p className="text-ink2">
                  Simulated: <span className="font-medium text-ink">{PATHWAY_LABEL[whatIf.pathway]} ({whatIf.form})</span>
                </p>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">{whatIf.summary}</p>
              <div className="mt-2.5 flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditOpen(false);
                    navigate('/app/simulator');
                  }}
                >
                  Open full simulator
                </Button>
                <span className="text-[11px] text-muted">Twin v{twinVersion} is unchanged.</span>
              </div>
            </div>
          )}
        </div>
      </Modal>

    </>
  );
}
