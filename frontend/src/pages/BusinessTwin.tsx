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
import { formatCrore, evaluateRegulatory, PATHWAY_LABEL } from '@/services/regulatory/engine';
import type { BusinessProfile, FactProvenance, IngredientClass } from '@/types';
import { cn, fmtDate, humanize, statusTone } from '@/utils';
const TwinOrbit = lazy(() => import('@/components/shared/TwinOrbit').then((m) => ({ default: m.TwinOrbit })));
const AeroShards = lazy(() => import('@/components/shared/AeroShards').then((m) => ({ default: m.default }))) as unknown as ComponentType<Record<string, any>>;

const PROVENANCE_LABEL: Record<FactProvenance, string> = {
  owner_confirmed: 'Owner confirmed',
  document_extracted: 'Document extract',
  inferred: 'Inferred',
  system: 'System',
};

const PROVENANCE_TONE: Record<FactProvenance, 'ok' | 'accent' | 'warn' | 'neutral'> = {
  owner_confirmed: 'ok',
  document_extracted: 'accent',
  inferred: 'warn',
  system: 'neutral',
};

const FACT_ROWS: { key: keyof BusinessProfile; label: string }[] = [
  { key: 'legalName', label: 'Legal name' },
  { key: 'entityType', label: 'Entity type' },
  { key: 'state', label: 'State' },
  { key: 'address', label: 'Premises address' },
  { key: 'activity', label: 'Business activity' },
  { key: 'turnoverCrore', label: 'Annual turnover' },
  { key: 'capacityKgPerDay', label: 'Production capacity' },
  { key: 'premisesCount', label: 'Operating premises' },
  { key: 'productCategory', label: 'Product classification' },
  { key: 'classificationConfirmed', label: 'Classification confirmed' },
  { key: 'ingredients', label: 'Ingredients' },
  { key: 'importing', label: 'Importing' },
  { key: 'exporting', label: 'Exporting' },
  { key: 'proprietaryFood', label: 'Proprietary food' },
  { key: 'nonSpecifiedIngredients', label: 'Non-specified ingredients' },
  { key: 'hasProductApproval', label: 'Product approval on record' },
  { key: 'milling', label: 'Milling operation' },
];

function displayValue(key: keyof BusinessProfile, profile: BusinessProfile): string {
  const v = profile[key];
  if (key === 'turnoverCrore') return formatCrore(v as number);
  if (key === 'capacityKgPerDay') return `${v} kg/day`;
  if (key === 'ingredients') return (v as BusinessProfile['ingredients']).map((i) => `${i.name} (${i.classification.replace('_', ' ')})`).join('; ');
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.join('; ');
  return String(v);
}

interface DraftState {
  legalName: string;
  entityType: string;
  state: string;
  address: string;
  turnoverCrore: string;
  capacityKgPerDay: string;
  premisesCount: string;
  productCategory: string;
  operatingStates: string;
  products: string;
  importing: boolean;
  exporting: boolean;
  proprietaryFood: boolean;
  nonSpecifiedIngredients: boolean;
  hasProductApproval: boolean;
  milling: boolean;
  classificationConfirmed: boolean;
}

function toDraft(p: BusinessProfile): DraftState {
  return {
    legalName: p.legalName,
    entityType: p.entityType,
    state: p.state,
    address: p.address,
    turnoverCrore: String(p.turnoverCrore),
    capacityKgPerDay: String(p.capacityKgPerDay),
    premisesCount: String(p.premisesCount),
    productCategory: p.productCategory,
    operatingStates: p.operatingStates.join(', '),
    products: p.products.join('; '),
    importing: p.importing,
    exporting: p.exporting,
    proprietaryFood: p.proprietaryFood,
    nonSpecifiedIngredients: p.nonSpecifiedIngredients,
    hasProductApproval: p.hasProductApproval,
    milling: p.milling,
    classificationConfirmed: p.classificationConfirmed,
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
  const [ingOpen, setIngOpen] = useState(false);
  const [ingName, setIngName] = useState('');
  const [ingClass, setIngClass] = useState<IngredientClass>('standardised');
  const [ingError, setIngError] = useState('');
  const [webgpu, setWebgpu] = useState(false);
  const [shardsFailed, setShardsFailed] = useState(false);

  useEffect(() => {
    setWebgpu(typeof navigator !== 'undefined' && 'gpu' in navigator);
  }, []);

  const lastUpdated = versions[versions.length - 1]?.at ?? new Date().toISOString();

  const draftPatch = useMemo<Partial<BusinessProfile>>(() => {
    const turnover = Number(draft.turnoverCrore);
    const capacity = Number(draft.capacityKgPerDay);
    const premises = Number(draft.premisesCount);
    return {
      legalName: draft.legalName.trim(),
      entityType: draft.entityType,
      state: draft.state,
      address: draft.address.trim(),
      turnoverCrore: Number.isFinite(turnover) ? turnover : profile.turnoverCrore,
      capacityKgPerDay: Number.isFinite(capacity) ? Math.round(capacity) : profile.capacityKgPerDay,
      premisesCount: Number.isFinite(premises) ? Math.max(1, Math.round(premises)) : profile.premisesCount,
      productCategory: draft.productCategory,
      operatingStates: draft.operatingStates.split(',').map((s) => s.trim()).filter(Boolean),
      products: draft.products.split(';').map((s) => s.trim()).filter(Boolean),
      importing: draft.importing,
      exporting: draft.exporting,
      proprietaryFood: draft.proprietaryFood,
      nonSpecifiedIngredients: draft.nonSpecifiedIngredients,
      hasProductApproval: draft.hasProductApproval,
      milling: draft.milling,
      classificationConfirmed: draft.classificationConfirmed,
    };
  }, [draft, profile]);

  const validateDraft = (): string | null => {
    if (draft.legalName.trim().length < 3) return 'Legal name must be at least 3 characters.';
    if (draft.address.trim().length < 6) return 'Enter a premises address of at least 6 characters.';
    if (!draft.productCategory.trim()) return 'Product classification cannot be empty.';
    const t = Number(draft.turnoverCrore);
    if (!Number.isFinite(t) || t <= 0) return 'Turnover must be a number greater than 0.';
    if (t > 5000) return 'Turnover above ₹5,000 crore is outside this demo ruleset.';
    const c = Number(draft.capacityKgPerDay);
    if (!Number.isFinite(c) || c <= 0) return 'Production capacity must be greater than 0 kg/day.';
    const p = Number(draft.premisesCount);
    if (!Number.isFinite(p) || p < 1 || p > 50) return 'Premises count must be between 1 and 50.';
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
    commitProfile(draftPatch, `Owner update: ${changedKeys.map((k) => humanize(String(k))).join(', ')}`);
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

  const addIngredient = () => {
    const name = ingName.trim();
    if (name.length < 2) {
      setIngError('Enter an ingredient name.');
      return;
    }
    if (profile.ingredients.some((i) => i.name.toLowerCase() === name.toLowerCase())) {
      setIngError('This ingredient is already listed.');
      return;
    }
    const nextClassification = ingClass === 'unresolved' ? false : profile.classificationConfirmed;
    commitProfile(
      {
        ingredients: [...profile.ingredients, { name, classification: ingClass }],
        nonSpecifiedIngredients: ingClass === 'non_specified' ? true : profile.nonSpecifiedIngredients,
        classificationConfirmed: nextClassification,
        productCategory: ingClass === 'unresolved' ? 'Unresolved — requires clarification' : profile.productCategory,
        productClassification: ingClass === 'unresolved' ? 'Unresolved — requires clarification' : profile.productClassification,
      },
      `Ingredient added: ${name} (${ingClass.replace('_', ' ')})`,
    );
    setIngOpen(false);
    setIngName('');
    setIngClass('standardised');
    setIngError('');
    toast('success', 'Ingredient added', ingClass === 'unresolved' ? 'Classification is unresolved; clarification requested.' : 'Business twin updated.');
  };

  const removeIngredient = (name: string) => {
    commitProfile({ ingredients: profile.ingredients.filter((i) => i.name !== name) }, `Ingredient removed: ${name}`);
    toast('info', 'Ingredient removed', name);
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
              ['Unresolved', String(profile.ingredients.filter((i) => i.classification === 'unresolved').length)],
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
                <TwinOrbit tone={decision.status} compact />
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
              <KV label="State of operation" value={profile.operatingStates.join(', ') || profile.state} />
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
                ['Manufacturing capacity', `${profile.capacityKgPerDay} kg/day`],
                ['Operating premises', String(profile.premisesCount)],
                ['Operating states', profile.operatingStates.join(', ') || profile.state],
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

          {/* C. Product intelligence */}
          <Panel>
            <PanelHeader
              title="Product intelligence"
              subtitle="Products, food categories and ingredient classification"
              actions={
                <Button size="sm" variant="secondary" onClick={() => { setIngOpen(true); setIngError(''); }}>
                  <Plus size={13} /> Add ingredient
                </Button>
              }
            />
            <div className="space-y-4 p-4 sm:p-5">
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <KV label="Products" value={profile.products.join('; ')} />
                <KV label="Food category" value={profile.productCategory} />
                <KV label="Product classification" value={profile.productClassification} />
                <div>
                  <dt className="text-2xs font-medium uppercase tracking-[0.08em] text-muted">Classification verification</dt>
                  <dd className="mt-1.5 flex flex-wrap items-center gap-2">
                    <StatusBadge status={profile.classificationConfirmed ? 'confirmed' : 'unresolved'} label={profile.classificationConfirmed ? 'Confirmed by owner' : 'Unresolved — clarification needed'} />
                    <span className="text-[11px] text-muted">{profile.ingredients.length} ingredients</span>
                  </dd>
                </div>
              </dl>
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead className="bg-ink/[0.02] text-[10px] uppercase tracking-[0.08em] text-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">Ingredient</th>
                      <th className="px-3 py-2 font-medium">Classification</th>
                      <th className="px-3 py-2 font-medium">Note</th>
                      <th className="px-3 py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {profile.ingredients.map((ing) => (
                      <tr key={ing.name} className="hover-row">
                        <td className="px-3 py-2 font-medium text-ink">{ing.name}</td>
                        <td className="px-3 py-2">
                          <Badge tone={ing.classification === 'standardised' ? 'ok' : ing.classification === 'unresolved' ? 'warn' : 'danger'}>
                            {ing.classification.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-ink2">{ing.note ?? '—'}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeIngredient(ing.name)}
                            aria-label={`Remove ${ing.name}`}
                            className="inline-grid h-7 w-7 place-items-center rounded-md text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Panel>

          {/* D. Regulatory conditions */}
          <Panel>
            <PanelHeader title="Regulatory conditions" subtitle="Conditions that change the applicable pathway and requirements" icon={<BadgeCheck size={15} />} />
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-b-card bg-line sm:grid-cols-3">
              {[
                ['Importing', profile.importing],
                ['Exporting', profile.exporting],
                ['Proprietary food', profile.proprietaryFood],
                ['Non-specified ingredients', profile.nonSpecifiedIngredients],
                ['Product approval on record', profile.hasProductApproval],
                ['Grain / cereal / pulse milling', profile.milling],
              ].map(([label, value]) => (
                <div key={String(label)} className="bg-surface px-4 py-3.5 sm:px-5">
                  <p className="text-xs text-muted">{label}</p>
                  <p className={cn('mt-1 text-[13px] font-medium', value ? 'text-warn' : 'text-ink')}>{value ? 'Yes' : 'No'}</p>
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
                {['Private Limited Company', 'Public Limited Company', 'Limited Liability Partnership', 'Partnership Firm', 'Proprietorship'].map((t) => (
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
              <label htmlFor="tw-states" className="label">Operating states (comma separated)</label>
              <input id="tw-states" className="input" value={draft.operatingStates} onChange={(e) => setDraft({ ...draft, operatingStates: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-turnover" className="label">Annual turnover (₹ crore)</label>
              <input id="tw-turnover" className="input num" type="number" step="0.01" min="0.01" value={draft.turnoverCrore} onChange={(e) => setDraft({ ...draft, turnoverCrore: e.target.value })} />
              <p className="mt-1 text-[11px] text-muted">Current bank: {formatCrore(profile.turnoverCrore)} → {formatCrore(Number(draft.turnoverCrore) || 0)}</p>
            </div>
            <div>
              <label htmlFor="tw-capacity" className="label">Production capacity (kg/day)</label>
              <input id="tw-capacity" className="input num" type="number" step="10" min="1" value={draft.capacityKgPerDay} onChange={(e) => setDraft({ ...draft, capacityKgPerDay: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-premises" className="label">Number of premises</label>
              <input id="tw-premises" className="input num" type="number" min="1" max="50" value={draft.premisesCount} onChange={(e) => setDraft({ ...draft, premisesCount: e.target.value })} />
            </div>
            <div>
              <label htmlFor="tw-category" className="label">Product classification</label>
              <input id="tw-category" className="input" value={draft.productCategory} onChange={(e) => setDraft({ ...draft, productCategory: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="tw-products" className="label">Products (semicolon separated)</label>
              <input id="tw-products" className="input" value={draft.products} onChange={(e) => setDraft({ ...draft, products: e.target.value })} />
            </div>
          </div>

          <fieldset className="rounded-lg border border-line p-3.5">
            <legend className="px-1.5 text-xs font-medium text-ink2">Regulatory conditions</legend>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {([
                ['importing', 'Importing food into India'],
                ['exporting', 'Exporting food'],
                ['proprietaryFood', 'Proprietary food product'],
                ['nonSpecifiedIngredients', 'Contains non-specified ingredient'],
                ['hasProductApproval', 'Separate product approval on record'],
                ['milling', 'Grain / cereal / pulse milling'],
                ['classificationConfirmed', 'Product classification confirmed by owner'],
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

      {/* Add ingredient modal */}
      <Modal
        open={ingOpen}
        onClose={() => setIngOpen(false)}
        title="Add ingredient"
        description="Unresolved or non-specified classifications change the pathway. The rules engine will re-evaluate immediately."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setIngOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={addIngredient}><Plus size={14} /> Add ingredient</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="ing-name" className="label">Ingredient name</label>
            <input id="ing-name" className="input" value={ingName} onChange={(e) => { setIngName(e.target.value); setIngError(''); }} placeholder="e.g. Moringa leaf protein isolate" maxLength={80} />
            {ingError && <p className="mt-1.5 text-xs text-danger">{ingError}</p>}
          </div>
          <div>
            <label htmlFor="ing-class" className="label">Classification</label>
            <select id="ing-class" className="input" value={ingClass} onChange={(e) => setIngClass(e.target.value as IngredientClass)}>
              <option value="standardised">Standardised — listed in food products standards</option>
              <option value="non_specified">Non-specified — requires product approval</option>
              <option value="unresolved">Unresolved — needs clarification</option>
              <option value="proprietary">Proprietary formulation</option>
            </select>
          </div>
          {profile.ingredients.length === 0 && <EmptyState title="No ingredients yet" description="Add the first ingredient." />}
        </div>
      </Modal>
    </>
  );
}
