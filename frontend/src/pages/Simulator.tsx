import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Beaker,
  Check,
  GitCompareArrows,
  Minus,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PageHeader, Badge, Button, Panel, PanelHeader, StatusBadge } from '@/components/shared/ui';
import { toast } from '@/components/shared/Toast';
import { PathwayAtlas } from '@/components/shared/PathwayAtlas';
import { useAppStore } from '@/stores/useAppStore';
import { useDecision } from '@/hooks/useDecision';
import { evaluateRegulatory, formatCrore, PATHWAY_LABEL } from '@/services/regulatory/engine';
import type { BusinessProfile, Ingredient, Pathway } from '@/types';
import { cn, humanize } from '@/utils';

type ClassificationChoice = 'general' | 'proprietary' | 'nonspecified' | 'unresolved' | 'milling';

function classificationOf(p: BusinessProfile): ClassificationChoice {
  if (p.ingredients.some((i) => i.classification === 'unresolved') || !p.classificationConfirmed) return 'unresolved';
  if (p.proprietaryFood) return 'proprietary';
  if (p.nonSpecifiedIngredients || p.ingredients.some((i) => i.classification === 'non_specified')) return 'nonspecified';
  if (p.milling) return 'milling';
  return 'general';
}

interface SimDraft {
  turnover: string;
  capacity: string;
  premises: string;
  state: string;
  classification: ClassificationChoice;
  hasProductApproval: boolean;
  importing: boolean;
  exporting: boolean;
  extraIngredient: string;
  extraIngredientClass: 'standardised' | 'non_specified' | 'unresolved' | 'proprietary' | 'none';
}

function toDraft(p: BusinessProfile): SimDraft {
  return {
    turnover: String(p.turnoverCrore),
    capacity: String(p.capacityKgPerDay),
    premises: String(p.premisesCount),
    state: p.state,
    classification: classificationOf(p),
    hasProductApproval: p.hasProductApproval,
    importing: p.importing,
    exporting: p.exporting,
    extraIngredient: '',
    extraIngredientClass: 'none',
  };
}

const SIGNAL_LABELS: Record<number, string> = {
  '1.5': 'Registration ceiling ₹1.5 cr',
  '50': 'State ceiling ₹50 cr',
};

export function Simulator() {
  const profile = useAppStore((s) => s.profile);
  const documents = useAppStore((s) => s.documents);
  const caseId = useAppStore((s) => s.caseId);
  const commitProfile = useAppStore((s) => s.commitProfile);
  const applyScenario = useAppStore((s) => s.applyScenario);
  const logActivity = useAppStore((s) => s.logActivity);
  const current = useDecision();

  const [draft, setDraft] = useState<SimDraft>(() => toDraft(profile));
  const [dirty, setDirty] = useState(false);

  const update = (patch: Partial<SimDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
  };

  const reset = () => {
    setDraft(toDraft(useAppStore.getState().profile));
    setDirty(false);
  };

  const loadScenario = (id: 's1' | 's2' | 's3' | 's4' | 's5') => {
    applyScenario(id);
    const p = useAppStore.getState().profile;
    setDraft(toDraft(p));
    setDirty(false);
    toast('info', `Scenario ${id.toUpperCase()} loaded`, 'The case was reset to the scenario baseline. Adjust controls to continue simulating.');
  };

  const simulatedProfile = useMemo<BusinessProfile>(() => {
    const turnover = Number(draft.turnover);
    const capacity = Number(draft.capacity);
    const premises = Number(draft.premises);
    const t = Number.isFinite(turnover) && turnover > 0 ? turnover : profile.turnoverCrore;
    const c = Number.isFinite(capacity) && capacity > 0 ? capacity : profile.capacityKgPerDay;
    const pr = Number.isFinite(premises) && premises >= 1 ? Math.round(premises) : profile.premisesCount;

    let ingredients: Ingredient[] = profile.ingredients.filter(
      (i) => !['Non-specified ingredient (simulated)', 'Unresolved ingredient (simulated)', 'Proprietary formulation (simulated)', 'Grain / pulse input (simulated)'].includes(i.name),
    );
    let proprietaryFood = false;
    let nonSpecifiedIngredients = false;
    let classificationConfirmed = true;
    let productCategory = 'General Manufacturing — Standardised Packaged Snacks';
    let productClassification = 'Standardised food (savoury snacks, category 14.2.1)';
    let milling = false;

    if (draft.classification === 'proprietary') {
      proprietaryFood = true;
      productCategory = 'Proprietary food (simulated)';
      productClassification = 'Proprietary food — Central Licence category';
      ingredients = [...ingredients, { name: 'Proprietary formulation (simulated)', classification: 'proprietary' }];
    } else if (draft.classification === 'nonspecified') {
      nonSpecifiedIngredients = true;
      productCategory = 'Non-specified food (simulated)';
      productClassification = 'Product containing a non-specified ingredient';
      ingredients = [...ingredients, { name: 'Non-specified ingredient (simulated)', classification: 'non_specified' }];
    } else if (draft.classification === 'unresolved') {
      classificationConfirmed = false;
      productCategory = 'Unresolved — requires clarification';
      productClassification = 'Unresolved — requires clarification';
      ingredients = [...ingredients, { name: 'Unresolved ingredient (simulated)', classification: 'unresolved' }];
    } else if (draft.classification === 'milling') {
      milling = true;
      productCategory = 'Grain / cereal / pulse milling (simulated)';
      productClassification = 'Milling unit — minimum State Licence';
      ingredients = [...ingredients, { name: 'Grain / pulse input (simulated)', classification: 'standardised' }];
    }

    if (draft.extraIngredient.trim() && draft.extraIngredientClass !== 'none') {
      ingredients = [...ingredients, { name: `${draft.extraIngredient.trim()} (simulated)`, classification: draft.extraIngredientClass }];
      if (draft.extraIngredientClass === 'unresolved') {
        classificationConfirmed = false;
        productCategory = 'Unresolved — requires clarification';
        productClassification = 'Unresolved — requires clarification';
      }
      if (draft.extraIngredientClass === 'non_specified') nonSpecifiedIngredients = true;
      if (draft.extraIngredientClass === 'proprietary') proprietaryFood = true;
    }

    const states = draft.state === profile.state ? profile.operatingStates : [draft.state];

    return {
      ...profile,
      turnoverCrore: t,
      capacityKgPerDay: Math.round(c),
      premisesCount: pr,
      state: draft.state,
      operatingStates: pr === 1 ? [draft.state] : Array.from(new Set([...states, ...profile.operatingStates])).slice(0, pr),
      address: draft.state === profile.state ? profile.address : profile.address.replace(profile.state, draft.state),
      classificationConfirmed,
      productCategory,
      productClassification,
      proprietaryFood,
      nonSpecifiedIngredients,
      hasProductApproval: draft.hasProductApproval,
      milling,
      importing: draft.importing,
      exporting: draft.exporting,
      ingredients,
    };
  }, [draft, profile]);

  const simulated = useMemo(
    () => evaluateRegulatory(simulatedProfile, documents, caseId, { simulation: true }),
    [simulatedProfile, documents, caseId],
  );

  const baselineTriggered = useMemo(() => new Set(current.rules.filter((r) => r.status === 'triggered').map((r) => r.ruleId)), [current]);
  const simulatedTriggered = useMemo(() => new Set(simulated.rules.filter((r) => r.status === 'triggered').map((r) => r.ruleId)), [simulated]);

  const newlyTriggered = simulated.rules.filter((r) => r.status === 'triggered' && !baselineTriggered.has(r.ruleId));
  const noLongerTriggered = current.rules.filter((r) => r.status === 'triggered' && !simulatedTriggered.has(r.ruleId));
  const newlyApplicable = simulated.requirements.filter((r) => {
    if (r.applicability === 'not_applicable' || r.status === 'met') return false;
    const before = current.requirements.find((b) => b.id === r.id);
    return !before || before.status === 'met' || before.applicability !== r.applicability;
  });
  const newDocRequirements = newlyApplicable.filter((r) => r.docCategory && r.docCategory !== 'form');
  const pathwayChanged = simulated.pathway !== current.pathway;

  const rows: { label: string; before: string; after: string; changed?: boolean }[] = [
    { label: 'Turnover', before: formatCrore(profile.turnoverCrore), after: formatCrore(simulatedProfile.turnoverCrore), changed: profile.turnoverCrore !== simulatedProfile.turnoverCrore },
    { label: 'Capacity', before: `${profile.capacityKgPerDay} kg/day`, after: `${simulatedProfile.capacityKgPerDay} kg/day`, changed: profile.capacityKgPerDay !== simulatedProfile.capacityKgPerDay },
    { label: 'Premises', before: `${profile.premisesCount} · ${profile.operatingStates.join(', ')}`, after: `${simulatedProfile.premisesCount} · ${simulatedProfile.operatingStates.join(', ')}`, changed: profile.premisesCount !== simulatedProfile.premisesCount || profile.state !== simulatedProfile.state },
    { label: 'Classification', before: profile.productClassification, after: simulatedProfile.productClassification, changed: profile.productClassification !== simulatedProfile.productClassification },
    { label: 'Candidate pathway', before: `${PATHWAY_LABEL[current.pathway]} (${current.form})`, after: `${PATHWAY_LABEL[simulated.pathway]} (${simulated.form})`, changed: pathwayChanged },
    { label: 'Evaluation status', before: humanize(current.status), after: humanize(simulated.status), changed: current.status !== simulated.status },
    { label: 'Decision ID', before: current.decisionId, after: simulated.decisionId, changed: current.decisionId !== simulated.decisionId },
    { label: 'Open requirements', before: String(current.requirements.filter((r) => r.applicability === 'applicable' && r.status !== 'met').length), after: String(simulated.requirements.filter((r) => r.applicability === 'applicable' && r.status !== 'met').length) },
  ];

  const commitSimulation = () => {
    commitProfile(
      {
        turnoverCrore: simulatedProfile.turnoverCrore,
        capacityKgPerDay: simulatedProfile.capacityKgPerDay,
        premisesCount: simulatedProfile.premisesCount,
        state: simulatedProfile.state,
        operatingStates: simulatedProfile.operatingStates,
        address: simulatedProfile.address,
        classificationConfirmed: simulatedProfile.classificationConfirmed,
        productCategory: simulatedProfile.productCategory,
        productClassification: simulatedProfile.productClassification,
        proprietaryFood: simulatedProfile.proprietaryFood,
        nonSpecifiedIngredients: simulatedProfile.nonSpecifiedIngredients,
        hasProductApproval: simulatedProfile.hasProductApproval,
        milling: simulatedProfile.milling,
        importing: simulatedProfile.importing,
        exporting: simulatedProfile.exporting,
        ingredients: simulatedProfile.ingredients,
      },
      'Simulated changes committed to the business twin',
    );
    setDirty(false);
    toast('success', 'Simulation committed', 'A new twin version was created and the decision was re-evaluated.');
  };

  return (
    <>
      <PageHeader
        index="07"
        eyebrow="Scenario Simulator"
        title={<>Every what-if, <em>fully explained.</em></>}
        subtitle="Change business facts and watch the deterministic ruleset re-run. Simulations are temporary until you commit them. One change does not always change the pathway."
        meta={
          <>
            <Badge tone="accent" dot>Simulation mode</Badge>
            <Badge tone="neutral" className="font-mono">{simulated.decisionId}</Badge>
            {dirty && <Badge tone="warn">Unsaved changes</Badge>}
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={reset}>
              <RotateCcw size={14} /> Reset simulation
            </Button>
            <Button variant="primary" onClick={commitSimulation} disabled={!dirty}>
              <Save size={14} /> Commit to twin
            </Button>
          </>
        }
      />

      <PathwayAtlas />

      {/* Scenario presets */}
      <Panel className="mb-4">
        <div className="flex flex-wrap items-center gap-2 p-3.5 sm:px-5">
          <span className="mr-1 text-xs font-medium text-ink2">Load demo scenario:</span>
          {[
            ['s1', 'S1 · Turnover ₹2 cr'],
            ['s2', 'S2 · Missing documents'],
            ['s3', 'S3 · Ambiguous classification'],
            ['s4', 'S4 · Unmet prerequisite'],
            ['s5', 'S5 · Conflicting addresses'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => loadScenario(id as 's1' | 's2' | 's3' | 's4' | 's5')}
              className="rounded-lg border border-line bg-ink/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-ink2 transition-colors hover:border-accent/35 hover:text-accent"
            >
              {label}
            </button>
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: current profile */}
        <Panel className="lg:col-span-3">
          <PanelHeader title="Current profile" subtitle={`Live twin v${useAppStore.getState().twinVersion}`} icon={<Beaker size={15} />} />
          <dl className="divide-y divide-line px-4 sm:px-5">
            {[
              ['State', profile.state],
              ['Turnover', formatCrore(profile.turnoverCrore)],
              ['Capacity', `${profile.capacityKgPerDay} kg/day`],
              ['Premises', String(profile.premisesCount)],
              ['Classification', profile.productClassification],
              ['Import / Export', `${profile.importing ? 'Yes' : 'No'} / ${profile.exporting ? 'Yes' : 'No'}`],
              ['Product approval', profile.hasProductApproval ? 'On record' : 'Not on record'],
              ['Ingredients', `${profile.ingredients.length} listed`],
            ].map(([k, v]) => (
              <div key={k} className="py-2.5">
                <dt className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">{k}</dt>
                <dd className="mt-0.5 text-xs font-medium leading-snug text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-line px-4 py-3 sm:px-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted">Current pathway</span>
              <Badge tone="accent">{PATHWAY_LABEL[current.pathway]}</Badge>
            </div>
          </div>
        </Panel>

        {/* Centre: controls */}
        <Panel className="lg:col-span-5">
          <PanelHeader title="Change controls" subtitle="Every control feeds the deterministic engine — no pre-scripted results" icon={<GitCompareArrows size={15} />} />
          <div className="space-y-5 p-4 sm:p-5">
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="sim-turnover" className="label mb-0">Annual turnover (₹ crore)</label>
                <span className="font-mono text-[11px] text-accent num">{formatCrore(Number(draft.turnover) || 0)}</span>
              </div>
              <input
                id="sim-turnover"
                type="range"
                min="0.1"
                max="60"
                step="0.1"
                value={Math.min(60, Number(draft.turnover) || 0.1)}
                onChange={(e) => update({ turnover: e.target.value })}
                className="mt-2 w-full accent-[#c8f065]"
              />
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-muted">
                <span>₹0.1 cr</span>
                <span className="rounded bg-ink/[0.04] px-1.5 py-0.5">₹1.5 cr</span>
                <span className="rounded bg-ink/[0.04] px-1.5 py-0.5">₹50 cr</span>
                <span>₹60 cr</span>
              </div>
              <input
                type="number"
                aria-label="Turnover value in crore"
                className="input mt-2 h-9 num"
                step="0.1"
                min="0.1"
                max="500"
                value={draft.turnover}
                onChange={(e) => update({ turnover: e.target.value })}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[1.2, 1.5, 2, 50, 50.1, 60].map((v) => (
                  <button key={v} type="button" onClick={() => update({ turnover: String(v) })} className="rounded-md border border-line bg-ink/[0.02] px-2 py-1 font-mono text-[10px] text-ink2 hover:border-accent/30 hover:text-accent">
                    ₹{v} cr
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="sim-capacity" className="label">Capacity (kg/day)</label>
                <input id="sim-capacity" type="number" min="10" step="10" className="input h-9 num" value={draft.capacity} onChange={(e) => update({ capacity: e.target.value })} />
              </div>
              <div>
                <label htmlFor="sim-premises" className="label">Premises count</label>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => update({ premises: String(Math.max(1, (Number(draft.premises) || 1) - 1)) })} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ink2 hover:text-ink" aria-label="Decrease premises">−</button>
                  <input id="sim-premises" type="number" min="1" max="20" className="input h-9 text-center num" value={draft.premises} onChange={(e) => update({ premises: e.target.value })} />
                  <button type="button" onClick={() => update({ premises: String(Math.min(20, (Number(draft.premises) || 1) + 1)) })} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ink2 hover:text-ink" aria-label="Increase premises">+</button>
                </div>
              </div>
              <div>
                <label htmlFor="sim-state" className="label">State of operation</label>
                <select id="sim-state" className="input h-9" value={draft.state} onChange={(e) => update({ state: e.target.value })}>
                  {['Telangana', 'Andhra Pradesh', 'Karnataka', 'Maharashtra', 'Tamil Nadu', 'Delhi', 'Gujarat', 'West Bengal'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sim-class" className="label">Product classification</label>
                <select id="sim-class" className="input h-9" value={draft.classification} onChange={(e) => update({ classification: e.target.value as ClassificationChoice })}>
                  <option value="general">General — standardised snacks</option>
                  <option value="proprietary">Proprietary food</option>
                  <option value="nonspecified">Non-specified ingredient</option>
                  <option value="unresolved">Unresolved classification</option>
                  <option value="milling">Grain / cereal / pulse milling</option>
                </select>
              </div>
            </div>

            <fieldset className="rounded-lg border border-line p-3.5">
              <legend className="px-1.5 text-xs font-medium text-ink2">Activities & approvals</legend>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {([
                  ['importing', 'Importing food into India'],
                  ['exporting', 'Exporting food'],
                  ['hasProductApproval', 'Product approval on record'],
                ] as const).map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2.5 text-xs text-ink2">
                    <input type="checkbox" checked={draft[key]} onChange={(e) => update({ [key]: e.target.checked })} className="h-4 w-4 rounded border-lineStrong bg-bg accent-[#c8f065]" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="rounded-lg border border-line p-3.5">
              <legend className="px-1.5 text-xs font-medium text-ink2">Add an ingredient (what-if)</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_170px]">
                <input className="input h-9" value={draft.extraIngredient} onChange={(e) => update({ extraIngredient: e.target.value })} placeholder="Ingredient name" aria-label="Extra ingredient name" maxLength={60} />
                <select className="input h-9" value={draft.extraIngredientClass} onChange={(e) => update({ extraIngredientClass: e.target.value as SimDraft['extraIngredientClass'] })} aria-label="Extra ingredient classification">
                  <option value="none">No extra ingredient</option>
                  <option value="standardised">Standardised</option>
                  <option value="non_specified">Non-specified</option>
                  <option value="unresolved">Unresolved</option>
                  <option value="proprietary">Proprietary</option>
                </select>
              </div>
              <p className="mt-1.5 text-[10px] text-muted">Not applied to the twin. Change a control, then read the simulated impact on the right.</p>
            </fieldset>
          </div>
        </Panel>

        {/* Right: simulated impact */}
        <div className="space-y-4 lg:col-span-4">
          <Panel className={cn('border-accent/25', pathwayChanged && 'border-gold/35')}>
            <PanelHeader
              title="Simulated regulatory impact"
              subtitle="Temporary result — not stored on the twin"
              icon={<Sparkles size={15} />}
              actions={<Badge tone="accent">Simulation</Badge>}
            />
            <div className="p-4 sm:p-5">
              <p className="eyebrow">Simulated candidate pathway</p>
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <p className={cn('display text-[40px] leading-[0.95]', pathwayChanged ? 'text-gold' : 'text-ink')}>{PATHWAY_LABEL[simulated.pathway]}</p>
                <Badge tone="accent">{simulated.form}</Badge>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink2">{simulated.summary}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusBadge status={simulated.status} label={simulated.status.replace('_', ' ')} />
                {pathwayChanged ? (
                  <Badge tone="gold" dot>Pathway changed: {PATHWAY_LABEL[current.pathway]} → {PATHWAY_LABEL[simulated.pathway]}</Badge>
                ) : (
                  <Badge tone="neutral">Pathway unchanged</Badge>
                )}
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <p className="eyebrow mb-1.5">Newly triggered rules</p>
                  {newlyTriggered.length === 0 ? (
                    <p className="flex items-center gap-1.5 text-[11px] text-muted"><Minus size={12} /> None</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {newlyTriggered.map((r) => (
                        <li key={r.ruleId} className="rounded-lg border border-gold/25 bg-gold/[0.05] px-2.5 py-2">
                          <p className="font-mono text-[10px] text-gold">{r.ruleId} · v{r.version}</p>
                          <p className="mt-0.5 text-[11px] font-medium leading-snug text-ink">{r.title}</p>
                          <p className="mt-0.5 text-[10px] leading-relaxed text-ink2">{r.outcome}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {noLongerTriggered.length > 0 && (
                  <div>
                    <p className="eyebrow mb-1.5">Rules no longer triggered</p>
                    <ul className="space-y-1">
                      {noLongerTriggered.map((r) => (
                        <li key={r.ruleId} className="flex items-center gap-1.5 text-[11px] text-ink2"><Check size={11} className="text-ok" /> {r.ruleId} — {r.title}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <p className="eyebrow mb-1.5">Newly applicable requirements</p>
                  {newlyApplicable.length === 0 ? (
                    <p className="flex items-center gap-1.5 text-[11px] text-muted"><Minus size={12} /> None</p>
                  ) : (
                    <ul className="space-y-1">
                      {newlyApplicable.slice(0, 5).map((r) => (
                        <li key={r.id} className="flex items-start justify-between gap-2 text-[11px] leading-relaxed text-ink2">
                          <span>{r.name}</span>
                          <StatusBadge status={r.status} className="!text-[9px]" />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="eyebrow mb-1.5">New document requirements</p>
                  {newDocRequirements.length === 0 ? (
                    <p className="flex items-center gap-1.5 text-[11px] text-muted"><Minus size={12} /> None</p>
                  ) : (
                    <ul className="space-y-1">
                      {newDocRequirements.map((r) => (
                        <li key={r.id} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink2">
                          <Upload size={11} className="mt-0.5 shrink-0 text-warn" /> {r.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="eyebrow mb-1.5">Unresolved conditions</p>
                  {simulated.unresolved.length === 0 ? (
                    <p className="flex items-center gap-1.5 text-[11px] text-muted"><Minus size={12} /> None</p>
                  ) : (
                    <ul className="space-y-1">
                      {simulated.unresolved.map((u, i) => (
                        <li key={i} className="text-[11px] leading-relaxed text-warn">{u}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3.5">
                <Link to="/app/regulatory">
                  <Button size="sm" variant="secondary">Open live decision <ArrowRight size={12} /></Button>
                </Link>
                <Button size="sm" variant="ghost" onClick={reset}>Reset</Button>
              </div>
            </div>
          </Panel>
        </div>

        {/* Before / after comparison */}
        <Panel className="lg:col-span-12">
          <PanelHeader
            title="Before / after comparison"
            subtitle="Simulation only. The left column is the live evaluated twin; the right column is the temporary result."
            icon={<GitCompareArrows size={15} />}
            actions={<Badge tone="accent">Sim ID {simulated.decisionId}</Badge>}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-ink/[0.02] text-[10px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium sm:px-5">Attribute</th>
                  <th className="px-4 py-2.5 font-medium">Before (current twin)</th>
                  <th className="px-4 py-2.5 font-medium">After (simulation)</th>
                  <th className="px-4 py-2.5 font-medium">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.label} className={cn('align-top', r.changed && 'bg-gold/[0.035]')}>
                    <td className="px-4 py-2.5 font-medium text-ink sm:px-5">{r.label}</td>
                    <td className="px-4 py-2.5 leading-relaxed text-ink2">{r.before}</td>
                    <td className={cn('px-4 py-2.5 leading-relaxed', r.changed ? 'font-medium text-ink' : 'text-ink2')}>{r.after}</td>
                    <td className="px-4 py-2.5">
                      {r.changed ? <Badge tone="gold">Changed</Badge> : <span className="text-[11px] text-muted">No change</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line px-4 py-3 sm:px-5">
            <p className="text-[11px] leading-relaxed text-muted">
              Decision IDs: {current.decisionId} → {simulated.decisionId}. The engine re-runs all rules on every change. Committing writes a new twin version; resetting discards the simulation. Ruleset {simulated.rulesetVersion}.
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}
