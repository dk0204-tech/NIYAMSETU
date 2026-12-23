import type {
  BusinessProfile,
  Decision,
  DocCategory,
  DocumentItem,
  Evidence,
  Pathway,
  Requirement,
  RuleEvaluation,
  TraceStep,
} from '@/types';
import { RULESET_VERSION, SOURCE_MAP } from './sources';

export const PATHWAY_LABEL: Record<Pathway, string> = {
  registration: 'Registration',
  state: 'State Licence',
  central: 'Central Licence',
  undetermined: 'Not determined',
};

export const FORM_FOR: Record<Pathway, Decision['form']> = {
  registration: 'Form A',
  state: 'Form B',
  central: 'Form B',
  undetermined: 'Not determined',
};

export function formatCrore(v: number): string {
  if (v >= 1) return `₹${v.toFixed(v % 1 === 0 ? 1 : 2)} crore`;
  return `₹${Math.round(v * 100)} lakh`;
}

function fnv(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function docFor(docs: DocumentItem[], category: DocCategory): DocumentItem | undefined {
  return docs.find((d) => d.category === category);
}

function docUsable(d?: DocumentItem): 'ok' | 'issue' | 'missing' {
  if (!d) return 'missing';
  if (d.checks.consistency === 'fail' || d.checks.legibility === 'fail' || d.state === 'needs_review') {
    return 'issue';
  }
  return 'ok';
}

function rule(
  ruleId: string,
  title: string,
  version: string,
  status: RuleEvaluation['status'],
  conditions: RuleEvaluation['conditions'],
  factsUsed: string[],
  outcome: string,
  sourceId: string,
  clause: string,
): RuleEvaluation {
  return { ruleId, title, version, status, conditions, factsUsed, outcome, sourceId, clause };
}

/**
 * Deterministic FSSAI general-manufacturing ruleset (demo).
 *
 * Precedence is fixed: candidate band from turnover, escalated by special
 * categories (milling ≥ State, proprietary / non-specified / import = Central).
 * An LLM is never part of this determination.
 */
export function evaluateRegulatory(
  profile: BusinessProfile,
  docs: DocumentItem[],
  caseId: string,
  options: { simulation?: boolean; evaluatedAt?: string } = {},
): Decision {
  const evaluatedAt = options.evaluatedAt ?? new Date().toISOString();
  const t = profile.turnoverCrore;
  const unresolvedIngredient = profile.ingredients.find((i) => i.classification === 'unresolved');
  const nonSpecifiedIngredient = profile.ingredients.find((i) => i.classification === 'non_specified');
  const classificationResolved =
    profile.classificationConfirmed && !unresolvedIngredient && !!profile.productCategory;

  const isGeneral =
    !profile.proprietaryFood &&
    !profile.nonSpecifiedIngredients &&
    !profile.importing &&
    !nonSpecifiedIngredient &&
    !profile.milling;

  // --- Rule evaluations -----------------------------------------------------
  const rules: RuleEvaluation[] = [];
  let band: Pathway = t <= 1.5 ? 'registration' : t <= 50 ? 'state' : 'central';

  rules.push(
    rule(
      'R-FSSAI-001',
      'General manufacturing — Registration threshold',
      '2.1.0',
      isGeneral && t <= 1.5 ? 'triggered' : 'not_triggered',
      [
        { label: 'General manufacturing category (no special condition)', met: isGeneral },
        { label: `Annual turnover ${formatCrore(t)} ≤ ₹1.5 crore`, met: t <= 1.5 },
      ],
      ['activity', 'turnoverCrore', 'proprietaryFood', 'nonSpecifiedIngredients', 'importing', 'milling'],
      isGeneral && t <= 1.5 ? 'Eligible for Registration (Form A)' : 'Registration band not applicable',
      'src-amendment-2023',
      'cl. 1',
    ),
  );

  rules.push(
    rule(
      'R-FSSAI-002',
      'General manufacturing — State licence band',
      '2.1.0',
      isGeneral && t > 1.5 && t <= 50 ? 'triggered' : 'not_triggered',
      [
        { label: 'General manufacturing category', met: isGeneral },
        { label: `Annual turnover ${formatCrore(t)} > ₹1.5 crore`, met: t > 1.5 },
        { label: `Annual turnover ${formatCrore(t)} ≤ ₹50 crore`, met: t <= 50 },
      ],
      ['activity', 'turnoverCrore'],
      isGeneral && t > 1.5 && t <= 50 ? 'Requires State Licence (Form B)' : 'State band not applicable',
      'src-amendment-2023',
      'cl. 1',
    ),
  );

  rules.push(
    rule(
      'R-FSSAI-003',
      'General manufacturing — Central licence band',
      '2.1.0',
      isGeneral && t > 50 ? 'triggered' : 'not_triggered',
      [
        { label: 'General manufacturing category', met: isGeneral },
        { label: `Annual turnover ${formatCrore(t)} > ₹50 crore`, met: t > 50 },
      ],
      ['activity', 'turnoverCrore'],
      isGeneral && t > 50 ? 'Requires Central Licence (Form B)' : 'Central turnover band not applicable',
      'src-amendment-2023',
      'cl. 1',
    ),
  );

  rules.push(
    rule(
      'R-FSSAI-010',
      'Proprietary food — Central licence',
      '1.1.0',
      profile.proprietaryFood ? 'triggered' : 'not_triggered',
      [{ label: 'Product declared as proprietary food', met: profile.proprietaryFood }],
      ['proprietaryFood'],
      profile.proprietaryFood ? 'Central Licence required irrespective of turnover' : 'Not a proprietary food product',
      'src-proprietary',
      'cl. 1.4',
    ),
  );

  const hasNonSpecified = profile.nonSpecifiedIngredients || !!nonSpecifiedIngredient;
  rules.push(
    rule(
      'R-FSSAI-011',
      'Non-specified ingredient — Central licence and product approval',
      '1.2.0',
      hasNonSpecified ? 'triggered' : 'not_triggered',
      [
        { label: 'Non-specified ingredient present', met: hasNonSpecified },
        { label: 'Separate product approval evidenced', met: profile.hasProductApproval },
      ],
      ['ingredients', 'nonSpecifiedIngredients', 'hasProductApproval'],
      hasNonSpecified
        ? profile.hasProductApproval
          ? 'Central Licence required; product approval evidenced'
          : 'Central Licence required; product approval is an UNMET prerequisite'
        : 'No non-specified ingredient',
      'src-product-approval',
      'cl. 3.1',
    ),
  );

  rules.push(
    rule(
      'R-FSSAI-012',
      'Import activity — Central licence',
      '2.1.0',
      profile.importing ? 'triggered' : 'not_triggered',
      [{ label: 'Business imports food into India', met: profile.importing }],
      ['importing'],
      profile.importing ? 'Central Licence required irrespective of turnover' : 'No import activity',
      'src-licensing',
      'cl. 4.2',
    ),
  );

  rules.push(
    rule(
      'R-FSSAI-013',
      'Grain / cereal / pulse milling — minimum State licence',
      '2.1.0',
      profile.milling ? 'triggered' : 'not_triggered',
      [
        { label: 'Grain / cereal / pulse milling activity', met: profile.milling },
        { label: `Annual turnover ${formatCrore(t)} below State band`, met: t <= 1.5 },
      ],
      ['milling', 'turnoverCrore'],
      profile.milling
        ? t <= 1.5
          ? 'Registration excluded; minimum State Licence applies to milling'
          : 'Milling unit retains State band or higher'
        : 'No milling activity',
      'src-licensing',
      'cl. 4.2',
    ),
  );

  rules.push(
    rule(
      'R-FSSAI-014',
      'Multiple premises — separate licence per premises',
      '1.0.0',
      profile.premisesCount > 1 ? 'triggered' : 'not_triggered',
      [{ label: `Operating premises = ${profile.premisesCount} (> 1)`, met: profile.premisesCount > 1 }],
      ['premisesCount', 'operatingStates'],
      profile.premisesCount > 1
        ? `A separate licence is required for each of the ${profile.premisesCount} premises; the pathway itself is unchanged`
        : 'Single premises; no multi-premises requirement',
      'src-licensing',
      'cl. 4.4',
    ),
  );

  const multiPremiseUnresolved = profile.premisesCount > 1 && profile.operatingStates.length < profile.premisesCount;
  rules.push(
    rule(
      'R-FSSAI-020',
      'Unresolved product classification — hold final determination',
      '1.0.0',
      !classificationResolved ? 'unresolved' : 'not_triggered',
      [
        { label: 'Product classification confirmed', met: profile.classificationConfirmed },
        { label: 'No ingredient with unresolved classification', met: !unresolvedIngredient },
      ],
      ['classificationConfirmed', 'productCategory', 'ingredients'],
      !classificationResolved
        ? `Classification is unresolved${unresolvedIngredient ? ` due to ingredient "${unresolvedIngredient.name}"` : ''}; final pathway is held pending owner clarification`
        : 'Classification resolved; no hold on determination',
      'src-licensing',
      'cl. 4.2',
    ),
  );

  rules.push(
    rule(
      'R-FSSAI-021',
      'Export activity — export consignment conditions',
      '1.0.0',
      profile.exporting ? 'triggered' : 'not_triggered',
      [{ label: 'Business exports food', met: profile.exporting }],
      ['exporting'],
      profile.exporting
        ? 'Export consignments are subject to separate export conditions; domestic licence still applies'
        : 'No export activity',
      'src-licensing',
      'cl. 4.2',
    ),
  );

  // --- Pathway precedence ---------------------------------------------------
  let pathway: Pathway = band;
  if (profile.milling && pathway === 'registration') pathway = 'state';
  if (profile.proprietaryFood || hasNonSpecified || profile.importing) pathway = 'central';

  // --- Requirements ---------------------------------------------------------
  const req = (
    id: string,
    name: string,
    description: string,
    applicability: Requirement['applicability'],
    status: Requirement['status'],
    clause: string,
    docCategory?: DocCategory,
    sourceId = 'src-licensing',
    actionLabel?: string,
  ): Requirement => ({ id, name, description, applicability, status, sourceId, clause, docCategory, actionLabel });

  const docReq = (
    id: string,
    name: string,
    description: string,
    category: DocCategory,
    applicable: boolean,
    clause: string,
    actionLabel: string,
  ): Requirement => {
    if (!applicable) {
      return req(id, name, description, 'not_applicable', 'not_applicable', clause, category);
    }
    const check = docUsable(docFor(docs, category));
    const status: Requirement['status'] =
      check === 'ok' ? 'met' : check === 'missing' ? 'missing' : 'unresolved';
    return req(id, name, description, 'applicable', status, clause, category, 'src-licensing', actionLabel);
  };

  const layoutApplicable = pathway !== 'registration' || profile.capacityKgPerDay > 100;
  const licencePath = pathway !== 'registration';

  const requirements: Requirement[] = [
    req(
      'REQ-APP',
      `${FORM_FOR[pathway]} application (mock preparation)`,
      `Structured draft of ${FORM_FOR[pathway]} populated from the business twin. No submission is made by NiyamSetu X.`,
      'applicable',
      'pending',
      'cl. 4.1',
      'form',
      'src-licensing',
      'Open application preparation',
    ),
    docReq(
      'REQ-ID',
      'Identity proof of authorised signatory',
      'PAN and identity proof of the person authorised to sign the application.',
      'identity',
      true,
      'cl. 4.5',
      'Upload or replace identity proof',
    ),
    docReq(
      'REQ-PREM',
      'Proof of possession of premises (address must match)',
      'Registered lease deed, ownership proof or utility bill showing the declared premises address.',
      'premises',
      true,
      'cl. 4.5',
      'Resolve premises proof',
    ),
    req(
      'REQ-PRODUCT',
      'Product list and category declaration',
      'List of packaged snack products with the declared food category. Must be consistent with the confirmed classification.',
      classificationResolved ? 'applicable' : 'applicable',
      !classificationResolved
        ? 'unresolved'
        : docUsable(docFor(docs, 'product_list')) === 'ok'
          ? 'met'
          : 'missing',
      'cl. 4.1',
      'product_list',
      'src-licensing',
      'Confirm classification',
    ),
    docReq(
      'REQ-LAYOUT',
      'Layout plan of the processing unit',
      'Plan showing processing area, storage, washing and sanitary facilities and raw-material flow.',
      'layout_plan',
      layoutApplicable,
      'cl. 4.4',
      'Upload processing-unit layout',
    ),
    docReq(
      'REQ-MACH',
      'Machinery and equipment list with capacity',
      'List of each processing unit (fryer, mixer, packaging line) with rated capacity.',
      'machinery',
      layoutApplicable,
      'cl. 4.4',
      'Upload machinery and equipment details',
    ),
    docReq(
      'REQ-WATER',
      'Water quality test report',
      'Recent potable water test report for the processing unit.',
      'water_test',
      profile.activity.toLowerCase().includes('manufactur'),
      'cl. 4.4',
      'Upload water test report',
    ),
    docReq(
      'REQ-GST',
      'GST registration certificate',
      'GST certificate matching the legal name and registered address.',
      'gst',
      true,
      'cl. 4.5',
      'Upload GST certificate',
    ),
    req(
      'REQ-DIRECTORS',
      'List of directors / partners with address and ID',
      'Required for a licence application by a private limited company.',
      licencePath ? 'applicable' : 'conditional',
      licencePath ? 'pending' : 'not_applicable',
      'cl. 4.5',
      undefined,
      'src-licensing',
      'Complete in application preparation',
    ),
    req(
      'REQ-FSMS',
      'Food safety management plan',
      'Hygiene and food safety plan for the processing unit, required for a licence.',
      licencePath ? 'applicable' : 'conditional',
      licencePath ? 'pending' : 'not_applicable',
      'cl. 4.4',
      undefined,
      'src-licensing',
      'Complete in application preparation',
    ),
  ];

  // Conditional / special-category requirements
  const approvalApplicable = hasNonSpecified;
  const approvalMet = profile.hasProductApproval || docUsable(docFor(docs, 'product_approval')) === 'ok';
  requirements.push(
    req(
      'REQ-APPROVAL',
      'Separate product approval for non-specified food',
      'Prior approval of the Authority for the product containing the non-specified ingredient. This is a prerequisite, not a document upload.',
      approvalApplicable ? 'applicable' : 'not_applicable',
      approvalApplicable ? (approvalMet ? 'met' : 'unmet') : 'not_applicable',
      'cl. 4.3',
      'product_approval',
      'src-product-approval',
      'Record product approval',
    ),
  );

  requirements.push(
    req(
      'REQ-PROP',
      'Proprietary food formulation declaration',
      'Declaration of proprietary product formulation required with a Central Licence application.',
      profile.proprietaryFood ? 'applicable' : 'not_applicable',
      profile.proprietaryFood ? 'pending' : 'not_applicable',
      'cl. 1.4',
      undefined,
      'src-proprietary',
      'Complete in application preparation',
    ),
  );

  requirements.push(
    req(
      'REQ-MULTI',
      'Separate application for each additional premises',
      'Each operating premises needs its own licence. Declare the address of every premises before evaluation is final.',
      profile.premisesCount > 1 ? 'applicable' : 'not_applicable',
      profile.premisesCount > 1 ? (multiPremiseUnresolved ? 'unresolved' : 'pending') : 'not_applicable',
      'cl. 4.4',
      undefined,
      'src-licensing',
      'Declare premises in business twin',
    ),
  );

  requirements.push(
    req(
      'REQ-IMPORT',
      'Import licence and IEC particulars',
      'Importer-exporter code and import licence details for imported food.',
      profile.importing ? 'applicable' : 'not_applicable',
      profile.importing ? 'pending' : 'not_applicable',
      'cl. 4.2',
      undefined,
      'src-licensing',
      'Complete in application preparation',
    ),
  );

  requirements.push(
    req(
      'REQ-EXPORT',
      'Export consignment conditions declaration',
      'Export conditions apply to consignments; the domestic licence still applies.',
      profile.exporting ? 'conditional' : 'not_applicable',
      profile.exporting ? 'pending' : 'not_applicable',
      'cl. 4.2',
      undefined,
      'src-licensing',
      'Record export conditions',
    ),
  );

  requirements.push(
    req(
      'REQ-MILLING',
      'Milling unit declaration (grain / cereal / pulse)',
      'Milling units require a minimum State Licence and a declaration of milling capacity.',
      profile.milling ? 'conditional' : 'not_applicable',
      profile.milling ? 'pending' : 'not_applicable',
      'cl. 4.2',
      undefined,
      'src-licensing',
      'Complete in application preparation',
    ),
  );

  // --- Summary collections --------------------------------------------------
  const missingDocs = requirements
    .filter((r) => r.applicability === 'applicable' && r.status === 'missing')
    .map((r) => r.name);

  const unmet = requirements
    .filter((r) => r.applicability === 'applicable' && r.status === 'unmet')
    .map((r) => r.name);

  const unresolved: string[] = [];
  if (!profile.classificationConfirmed) {
    unresolved.push('Product classification has not been confirmed by the business owner.');
  }
  if (unresolvedIngredient) {
    unresolved.push(
      `Ingredient "${unresolvedIngredient.name}" has no confirmed classification in the approved standards. Clarification is required before the final pathway is issued.`,
    );
  }
  requirements
    .filter((r) => r.status === 'unresolved')
    .forEach((r) => {
      const msg = `Requirement "${r.name}" has a document conflict or an unresolved condition.`;
      if (!unresolved.includes(msg)) unresolved.push(msg);
    });
  if (profile.premisesCount > 1 && multiPremiseUnresolved) {
    unresolved.push(
      `Operating states declared (${profile.operatingStates.length || 0}) do not cover all ${profile.premisesCount} premises.`,
    );
  }
  if (profile.exporting) {
    unresolved.push('Export obligations are conditional and are not resolved by this domestic pathway.');
  }

  const pendingRequired = requirements.filter((r) => r.applicability === 'applicable' && r.status === 'pending').length;
  const openRequirementCount = missingDocs.length + unmet.length + pendingRequired;
  const hasBlockingUncertainty = unresolved.length > 0;
  const decisionStatus: Decision['status'] = hasBlockingUncertainty
    ? 'needs_clarification'
    : openRequirementCount > 0
      ? 'conditional'
      : 'determined';

  // --- Evidence -------------------------------------------------------------
  const evidenceSourceIds = Array.from(new Set(rules.filter((r) => r.status !== 'not_triggered').map((r) => r.sourceId)));
  if (evidenceSourceIds.length === 0) evidenceSourceIds.push('src-amendment-2023');
  const evidence: Evidence[] = evidenceSourceIds
    .map((sid) => SOURCE_MAP[sid])
    .filter(Boolean)
    .flatMap((s) => {
      const ruleClauses = rules
        .filter((r) => r.status !== 'not_triggered' && r.sourceId === s.id)
        .map((r) => r.clause);
      const clauses = s.clauses.filter((c) => ruleClauses.some((rc) => rc.includes(c.id)) || ruleClauses.length === 0);
      return (clauses.length ? clauses : s.clauses.slice(0, 1)).map<Evidence>((c) => ({
        sourceId: s.id,
        title: s.title,
        authority: s.authority,
        publishedAt: s.publishedAt,
        effectiveAt: s.effectiveAt,
        version: s.version,
        clause: `cl. ${c.id} · ${c.heading}`,
        page: c.page,
        extract: c.text,
        status: s.status === 'superseded' ? 'superseded' : 'active',
      }));
    });

  // --- Decision trace -------------------------------------------------------
  const triggered = rules.filter((r) => r.status === 'triggered');
  const trace: TraceStep[] = [
    {
      id: 'trace-facts',
      kind: 'fact',
      title: 'Business facts',
      summary: `${profile.entityType} · ${profile.state} · turnover ${formatCrore(profile.turnoverCrore)} · ${profile.premisesCount} premises · ${profile.capacityKgPerDay} kg/day`,
      status: 'complete',
      details: [
        `Legal name: ${profile.legalName}`,
        `Activity: ${profile.activity}`,
        `Product category: ${profile.productCategory || 'Not classified'}`,
        `Importing: ${profile.importing ? 'Yes' : 'No'} · Exporting: ${profile.exporting ? 'Yes' : 'No'}`,
        `Proprietary food: ${profile.proprietaryFood ? 'Yes' : 'No'} · Non-specified ingredient: ${hasNonSpecified ? 'Yes' : 'No'}`,
        `Milling: ${profile.milling ? 'Yes' : 'No'} · Product approval: ${profile.hasProductApproval ? 'Yes' : 'No'}`,
      ],
    },
    {
      id: 'trace-classification',
      kind: 'classification',
      title: 'Classification',
      summary: classificationResolved
        ? `${profile.productCategory} — classification confirmed by owner`
        : 'Classification unresolved — clarification pending',
      status: classificationResolved ? 'complete' : 'unresolved',
      details: [
        `Declared category: ${profile.productCategory || '—'}`,
        `Standardised product: ${profile.productClassification}`,
        `Ingredients: ${profile.ingredients.map((i) => `${i.name} (${i.classification.replace('_', ' ')})`).join(', ') || 'None declared'}`,
        `Classification confirmed by owner: ${profile.classificationConfirmed ? 'Yes' : 'No'}`,
      ],
    },
    {
      id: 'trace-rules',
      kind: 'rule',
      title: 'Rule evaluation',
      summary: `${rules.filter((r) => r.status === 'triggered').length} rules triggered · ${rules.filter((r) => r.status === 'unresolved').length} unresolved · ruleset ${RULESET_VERSION}`,
      status: hasBlockingUncertainty ? 'unresolved' : 'complete',
      details: rules.map((r) => `${r.ruleId} · ${r.title} → ${r.status.replace('_', ' ')}`),
    },
    {
      id: 'trace-evidence',
      kind: 'evidence',
      title: 'Evidence',
      summary: `${evidence.length} supporting extracts from ${evidenceSourceIds.length} official source${evidenceSourceIds.length === 1 ? '' : 's'}`,
      status: 'complete',
      details: evidence.map((e) => `${e.sourceId} v${e.version} · ${e.clause} · ${e.page}`),
    },
    {
      id: 'trace-outcome',
      kind: 'outcome',
      title: 'Outcome',
      summary: `Candidate pathway: ${PATHWAY_LABEL[pathway]} · ${FORM_FOR[pathway]} · ${decisionStatus.replace('_', ' ')}`,
      status: hasBlockingUncertainty ? 'blocked' : openRequirementCount ? 'active' : 'complete',
      details: [
        `Candidate pathway: ${PATHWAY_LABEL[pathway]}`,
        `Application form: ${FORM_FOR[pathway]}`,
        missingDocs.length ? `Missing documents: ${missingDocs.join('; ')}` : 'No missing documents detected',
        unmet.length ? `Unmet prerequisites: ${unmet.join('; ')}` : 'No unmet prerequisites',
        unresolved.length ? `Unresolved: ${unresolved.join(' ')}` : 'No unresolved conditions',
      ],
    },
  ];

  const basis = [
    caseId,
    RULESET_VERSION,
    profile.legalName,
    profile.turnoverCrore,
    profile.capacityKgPerDay,
    profile.premisesCount,
    profile.classificationConfirmed,
    profile.proprietaryFood,
    profile.nonSpecifiedIngredients,
    profile.hasProductApproval,
    profile.importing,
    profile.exporting,
    profile.milling,
    unresolvedIngredient?.name ?? '',
    docs.map((d) => `${d.id}:${d.state}:${d.checks.consistency}`).sort().join('|'),
  ].join('::');

  const decisionId = `${options.simulation ? 'SIM' : 'DEC'}-${fnv(basis)}`;

  const summary =
    decisionStatus === 'needs_clarification'
      ? `Candidate pathway is ${PATHWAY_LABEL[pathway]}, but the final determination is held: ${unresolved[0]}`
      : decisionStatus === 'conditional'
        ? `Candidate pathway is ${PATHWAY_LABEL[pathway]} (${FORM_FOR[pathway]}). ${openRequirementCount} requirement(s) remain open.`
        : `Candidate pathway is ${PATHWAY_LABEL[pathway]} (${FORM_FOR[pathway]}). All tracked requirements are met.`;

  return {
    decisionId,
    caseId,
    evaluatedAt,
    rulesetVersion: RULESET_VERSION,
    pathway,
    pathwayLabel: PATHWAY_LABEL[pathway],
    form: FORM_FOR[pathway],
    status: decisionStatus,
    summary,
    rules,
    requirements,
    missingDocs,
    unmet,
    unresolved,
    trace,
    evidence,
    simulation: options.simulation,
  };
}
