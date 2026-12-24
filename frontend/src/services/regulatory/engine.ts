import type {
  BusinessProfile,
  BusinessStatus,
  Decision,
  DecisionStatus,
  DocCategory,
  DocumentItem,
  Evidence,
  Pathway,
  ReadinessStatus,
  Requirement,
  RuleEvaluation,
  TraceStep,
} from '@/types';
import { RULESET_VERSION, SOURCE_MAP } from './sources';

/**
 * Deterministic Telangana Shops and Establishments rule engine (first journey).
 *
 * Facts and documents in, a decision out. No LLM takes part in the statutory
 * determination. The engine keeps three outputs separate:
 *   A. regulatory applicability (framework, exemption, retained provisions);
 *   B. readiness (information and documentation);
 *   C. submission preparation (a mock intimation only — never a filing).
 */

export const PATHWAY_LABEL: Record<Pathway, string> = {
  shops_establishments: 'Shops & Establishments',
  not_determined: 'Not yet determined',
  outside_rule_pack: 'Outside active rule pack',
};

export const FORM_FOR: Record<Pathway, string> = {
  shops_establishments: 'Self-registration on intimation',
  not_determined: 'Not determined',
  outside_rule_pack: 'Escalation required',
};

export const RETAINED_SECTIONS = [
  '3', '4', '5', '6', '9', '11', '12', '16', '17', '18', '19', '24', '30', '31', '37', '38', '47–56',
];
export const RETAINED_REGISTRATION_PROVISIONS = ['SECTION_3', 'SECTION_4', 'SECTION_5', 'SECTION_6'];
export const SELF_REGISTRATION_PROCESS = 'SELF_REGISTRATION_ON_INTIMATION';

export function formatCrore(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return 'Not yet known';
  if (v >= 1) return `₹${v.toFixed(v % 1 === 0 ? 1 : 2)} crore`;
  return `₹${Math.round(v * 100)} lakh`;
}

export function formatState(profile: BusinessProfile): string {
  if (!profile.state) return 'State not yet known';
  return profile.state;
}

export function isHeldStatus(status: DecisionStatus | BusinessStatus): boolean {
  return ['unresolved', 'blocked', 'human_review_required', 'HUMAN_REVIEW_REQUIRED', 'BLOCKED', 'UNRESOLVED'].includes(status);
}

const BUSINESS_STATUS: Record<DecisionStatus, BusinessStatus> = {
  information_collection: 'INFORMATION_COLLECTION',
  needs_confirmation: 'NEEDS_CONFIRMATION',
  ready_for_evaluation: 'READY_FOR_EVALUATION',
  determined: 'DETERMINED',
  blocked: 'BLOCKED',
  unresolved: 'UNRESOLVED',
  human_review_required: 'HUMAN_REVIEW_REQUIRED',
};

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
  if (d.checks.consistency === 'fail' || d.checks.legibility === 'fail' || d.state === 'needs_review') return 'issue';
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

/** Adaptive questions generated from the incomplete business profile. */
export function pendingQuestions(profile: BusinessProfile): string[] {
  const q: string[] = [];
  if (profile.premisesOwnership === 'UNKNOWN') q.push('Dukaan kiraye pe hai ya apni? — Is the shop premises rented or owned?');
  if (profile.reportedWorkers === null) q.push('Kitne log kaam karte hain? — How many people work at the shop?');
  if (profile.reportedWorkers !== null && profile.employeeCountStatus !== 'CONFIRMED') {
    if (profile.workforceIncludesOwner === null) {
      q.push(`Does the ${profile.reportedWorkers}-person count include you, the owner?`);
    }
    if (profile.hasTraineesOrContractors === null) {
      q.push('Are any of the workers trainees, contractors or part-time workers?');
    }
    if (profile.workforceIncludesOwner !== null && profile.hasTraineesOrContractors !== null) {
      q.push('Confirm the legally relevant employee count after the clarification above.');
    }
  }
  if (!profile.state) {
    q.push('Sirf Telangana mein kaam karte hain ya kisi aur state mein bhi? — Do you operate only in Telangana or in another state too?');
  } else if (profile.state === 'Telangana') {
    if (!profile.district) q.push('Which district is the shop in?');
    if (!profile.municipality) q.push('Which town or municipality is the shop in? (Needed to check any local trade licence.)');
  }
  if (profile.isManufacturingWorkshop === null) {
    q.push('Is this a standalone tailoring shop or a manufacturing workshop?');
  }
  if (!profile.turnoverCrore) q.push('What is the annual turnover? I will read the number back for confirmation.');
  if (!profile.premisesCountConfirmed) q.push('Is there only one establishment (shop), or more than one?');
  if (profile.interstateOperations === null) q.push('Does the business conduct interstate operations?');
  if (!profile.commencementDate) q.push('When did the establishment commence?');
  return q;
}

export function evaluateRegulatory(
  profile: BusinessProfile,
  docs: DocumentItem[],
  caseId: string,
  options: { simulation?: boolean; evaluatedAt?: string } = {},
): Decision {
  const evaluatedAt = options.evaluatedAt ?? new Date().toISOString();
  const state = profile.state;
  const inTelangana = state === 'Telangana';
  const stateKnown = !!state;
  const otherStates = (profile.operatingStates || []).filter((s) => s && s !== 'Telangana');
  const interstate = profile.interstateOperations === true;
  const multiState = inTelangana && (otherStates.length > 0 || interstate);
  const notTelangana = stateKnown && !inTelangana;

  const verifiedCount =
    profile.employeeCountStatus === 'CONFIRMED' ? profile.verifiedLegalEmployeeCount : null;
  const countKnown = verifiedCount !== null;
  const upToTen = countKnown && (verifiedCount as number) <= 10;
  const exemptionApplies = inTelangana && upToTen;
  const employeeAmbiguous =
    profile.hasTraineesOrContractors === true && profile.employeeCountStatus !== 'CONFIRMED';

  const premisesDoc = docFor(docs, 'premises');
  const premisesDocState = docUsable(premisesDoc);
  const idDoc = docFor(docs, 'identity');
  const idDocState = docUsable(idDoc);
  const employeeListDoc = docFor(docs, 'employee_list');
  const employeeListState = docUsable(employeeListDoc);
  const nameboardDoc = docFor(docs, 'nameboard');
  const photoDoc = docFor(docs, 'photo');
  const addressConflict = docs.some(
    (d) => d.checks.consistency === 'fail' || d.state === 'needs_review' || d.extracted.some((f) => f.status === 'mismatch'),
  );
  const conflictDoc = docs.find(
    (d) => d.checks.consistency === 'fail' || d.state === 'needs_review' || d.extracted.some((f) => f.status === 'mismatch'),
  );

  // --- Rules ---------------------------------------------------------------
  const rules: RuleEvaluation[] = [];

  rules.push(
    rule(
      'R-TGSE-001',
      'Jurisdiction — Telangana Shops and Establishments rule pack',
      '1.0.0',
      notTelangana ? 'not_triggered' : inTelangana ? 'triggered' : 'unresolved',
      [
        { label: 'State of operation is known', met: stateKnown },
        { label: 'Establishment is located in Telangana', met: inTelangana ? true : stateKnown ? false : 'unknown' },
        { label: 'Business operates only within Telangana', met: multiState || notTelangana ? false : inTelangana ? true : 'unknown' },
      ],
      ['state', 'operatingStates', 'interstateOperations'],
      notTelangana
        ? `State "${state}" is outside the active Telangana Journey. No state-specific rules are executed; human review is required.`
        : inTelangana
          ? 'Telangana Shops and Establishments Act, 1988 and applicable G.O.s apply to the Telangana establishment.'
          : 'Jurisdiction is not yet established. No legal pathway is determined until the state is confirmed.',
      'src-tg-se-act-1988',
      's. 3',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-002',
      'Establishment coverage — tailoring shop',
      '1.0.0',
      inTelangana && profile.isManufacturingWorkshop === false ? 'triggered' : inTelangana && profile.isManufacturingWorkshop === true ? 'unresolved' : 'not_triggered',
      [
        { label: 'Business activity is a tailoring shop', met: profile.businessClassification === 'TAILORING_SHOP' },
        { label: 'Standalone tailoring shop (not a manufacturing workshop)', met: profile.isManufacturingWorkshop === null ? 'unknown' : profile.isManufacturingWorkshop === false },
      ],
      ['businessClassification', 'businessActivity', 'isManufacturingWorkshop'],
      profile.isManufacturingWorkshop === true
        ? 'A manufacturing workshop may fall outside the tailoring-shop journey. Factory / OSHWC Code questions are outside the active rule pack and are escalated.'
        : profile.isManufacturingWorkshop === false
          ? 'A standalone tailoring shop is an establishment covered by the Telangana Shops and Establishments Act, 1988. Factory licensing is not part of this journey.'
          : 'Coverage is not yet confirmed. Ask whether this is a standalone tailoring shop or a manufacturing workshop.',
      'src-tg-se-act-1988',
      's. 3',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-003',
      'Employee count — verified legal count required',
      '1.0.0',
      !countKnown ? (employeeAmbiguous ? 'unresolved' : inTelangana ? 'unresolved' : 'not_triggered') : 'not_triggered',
      [
        { label: `Reported workforce count: ${profile.reportedWorkers ?? 'not provided'}`, met: profile.reportedWorkers !== null },
        { label: 'Reported count clarified under the statutory definition', met: countKnown },
        { label: 'Trainee / contractor treatment established', met: profile.hasTraineesOrContractors === null ? 'unknown' : profile.hasTraineesOrContractors === false ? true : countKnown },
      ],
      ['reportedWorkers', 'verifiedLegalEmployeeCount', 'workforceIncludesOwner', 'hasTraineesOrContractors', 'employeeCountStatus'],
      employeeAmbiguous
        ? 'The reported count includes a trainee, contractor or part-time worker. The legal treatment is not established from the available facts; the raw count is preserved and clarification is requested.'
        : countKnown
          ? `Employee count is confirmed at ${verifiedCount} under the clarified definition.`
          : `Reported count ${profile.reportedWorkers ?? 'not given'} is not yet confirmed as the legally relevant employee count. The raw count is preserved separately.`,
      'src-go-rt-383',
      'para 1',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-004',
      'Partial exemption — establishments employing up to ten employees',
      '1.0.0',
      !inTelangana || !countKnown ? 'unresolved' : upToTen ? 'triggered' : 'not_triggered',
      [
        { label: 'Establishment is in Telangana', met: inTelangana ? true : stateKnown ? false : 'unknown' },
        { label: 'Verified employee count is known', met: countKnown },
        { label: `Verified employee count ${countKnown ? verifiedCount : '—'} is up to ten`, met: countKnown ? upToTen : 'unknown' },
      ],
      ['verifiedLegalEmployeeCount', 'employeeCountStatus', 'state'],
      !inTelangana
        ? 'Exemption is not evaluated outside Telangana.'
        : !countKnown
          ? 'The up-to-ten-employee partial exemption cannot be evaluated until the employee count is clarified.'
          : upToTen
            ? `G.O.Rt.No.383 dated 23-09-2025 (Gazette 24-09-2025) grants a partial exemption for establishments employing up to ten employees. It is partial only: registration-related provisions remain applicable.`
            : `G.O.Rt.No.383 covers establishments employing up to ten employees. With ${verifiedCount} confirmed employees, this partial exemption does not apply and the applicable Act and notifications are evaluated for the establishment.`,
      'src-go-rt-383',
      'para 1–2',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-005',
      'Retained provisions — Sections 3 to 6 continue for exempt establishments',
      '1.0.0',
      exemptionApplies ? 'triggered' : 'not_triggered',
      [
        { label: 'Partial exemption applies (up to ten employees)', met: exemptionApplies },
        { label: 'Sections 3, 4, 5 and 6 remain applicable', met: exemptionApplies },
      ],
      ['verifiedLegalEmployeeCount', 'state'],
      exemptionApplies
        ? 'Sections 3, 4, 5, 6, 9, 11, 12, 16, 17, 18, 19, 24, 30, 31, 37, 38 and 47–56 continue to apply. Sections 3–6 cover registration, renewal, revocation/suspension and appeal. The owner is NOT completely exempt from the Shops and Establishments Act.'
        : 'The retained-provisions list under G.O.Rt.No.383 is not the operative basis for this establishment.',
      'src-go-rt-383',
      'para 2',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-006',
      'Registration — Section 3 applies to the tailoring establishment',
      '1.0.0',
      inTelangana && profile.isManufacturingWorkshop !== true ? 'triggered' : 'not_triggered',
      [
        { label: 'Establishment is a tailoring shop in Telangana', met: inTelangana },
        { label: 'Section 3 registration is retained / applicable', met: inTelangana },
      ],
      ['state', 'businessClassification', 'verifiedLegalEmployeeCount'],
      inTelangana
        ? 'Registration of the establishment under Section 3 is required. For up to ten employees, Section 3 remains applicable under G.O.Rt.No.383; for more than ten employees, Section 3 applies directly.'
        : 'Section 3 is not evaluated without a confirmed Telangana establishment.',
      'src-tg-se-act-1988',
      's. 3',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-007',
      'Current procedure — self-registration on intimation (G.O.Ms.No.8)',
      '1.0.0',
      inTelangana ? 'triggered' : 'not_triggered',
      [
        { label: 'G.O.Ms.No.8 dated 23-06-2026 (Gazette 25-06-2026) is the current procedural amendment', met: true },
        { label: 'Registration is self-registration on intimation through the online service', met: inTelangana },
      ],
      ['state'],
      inTelangana
        ? 'The current procedure is self-registration on intimation basis, to be issued instantly through the online service. The earlier one-day processing and deemed-registration timeline is not the current procedure. NiyamSetu does not submit the intimation or claim any approval.'
        : 'Procedure is evaluated only for a Telangana establishment.',
      'src-go-ms-8',
      'amendment clause',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-008',
      'Renewal — current obligation requires verification',
      '1.0.0',
      inTelangana ? 'unresolved' : 'not_triggered',
      [
        { label: 'Section 4 (renewal of registration) is retained / applicable', met: inTelangana },
        { label: 'Lifetime validity established from an operative provision', met: false },
      ],
      ['state'],
      'No lifetime validity or removal of renewal obligations is claimed from the G.O.Ms.No.8 recital. The current renewal requirement must be verified against the Act, rules and current notifications.',
      'src-tg-se-act-1988',
      's. 4',
    ),
  );

  const municipalityKnown = !!profile.municipality;
  rules.push(
    rule(
      'R-TGSE-009',
      'Municipal trade licence — conditional local verification',
      '1.0.0',
      inTelangana ? 'unresolved' : 'not_triggered',
      [
        { label: 'Exact town / municipality established', met: municipalityKnown },
        { label: 'Local trade licence requirement verified from the ULB', met: false },
      ],
      ['municipality', 'district', 'premisesOwnership', 'businessActivity'],
      !inTelangana
        ? 'Municipal check is not evaluated outside Telangana.'
        : municipalityKnown
          ? `Municipality "${profile.municipality}" is recorded, but no approved ULB trade-licence rule pack exists. The requirement stays conditional and needs local verification; no licence requirement is invented.`
          : 'Municipality is not yet known. A tailoring shop may need a municipal trade licence depending on the local authority. The check remains unresolved; it is separate from the Shops and Establishments pathway.',
      'src-tg-se-act-1988',
      'adjacent check',
    ),
  );

  const turnoverValue = profile.annualTurnoverValue ?? (profile.turnoverCrore !== null ? Math.round(profile.turnoverCrore * 10000000) : null);
  const belowGstThreshold = turnoverValue !== null && turnoverValue < 2000000;
  rules.push(
    rule(
      'R-TGSE-010',
      'GST adjacent check — general ₹20 lakh threshold',
      '1.0.0',
      turnoverValue === null ? 'unresolved' : 'triggered',
      [
        { label: 'Annual turnover is known', met: turnoverValue !== null },
        { label: `Aggregate turnover ${turnoverValue !== null ? formatCrore(turnoverValue / 10000000) : '—'} is below the general ₹20 lakh threshold`, met: belowGstThreshold },
        { label: 'All compulsory-registration and exemption conditions evaluated', met: false },
      ],
      ['annualTurnoverValue', 'turnoverCrore'],
      turnoverValue === null
        ? 'GST adjacent check is not completed because turnover is not confirmed.'
        : belowGstThreshold
          ? 'Based on the currently confirmed turnover alone, the general ₹20 lakh threshold is not crossed. Other compulsory-registration conditions have not yet been fully evaluated. This is not a final tax opinion and no GST journey is activated.'
          : 'Confirmed turnover crosses the general ₹20 lakh threshold. GST registration may be relevant; this is an adjacent check and no final tax determination is issued.',
      'src-gst-telangana',
      's. 22',
    ),
  );

  const investment = profile.investmentCrore;
  let udyam: Decision['udyamCheck'] = 'INVESTMENT_UNKNOWN';
  if (investment !== null) {
    const inv = investment;
    const turn = profile.turnoverCrore ?? 0;
    if (inv <= 2.5 && turn <= 10) udyam = 'MICRO';
    else if (inv <= 25 && turn <= 100) udyam = 'SMALL';
    else if (inv <= 125 && turn <= 500) udyam = 'MEDIUM';
    else udyam = 'NOT_DETERMINED';
  }
  rules.push(
    rule(
      'R-TGSE-011',
      'Udyam adjacent check — investment and turnover both required',
      '1.0.0',
      investment === null ? 'unresolved' : 'triggered',
      [
        { label: 'Verified investment information available', met: investment !== null },
        { label: 'Both investment and turnover limits evaluated', met: investment !== null },
      ],
      ['investmentCrore', 'turnoverCrore'],
      investment === null
        ? 'Turnover alone does not prove Micro classification. Verified investment information is required before a Udyam classification is presented. Udyam remains a separate, optional opportunity.'
        : `Udyam classification on recorded investment and turnover: ${udyam}. Udyam is separate from Shops and Establishments registration.`,
      'src-udyam',
      'U1',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-012',
      'Legacy checklist — stale source detected after G.O.Ms.No.8',
      '1.0.0',
      'triggered',
      [
        { label: 'Legacy service page describes a superseded registration timeline', met: true },
        { label: 'Legacy checklist items reconciled against the current online service', met: false },
      ],
      ['documents'],
      'The older TG-iPASS timeline (seven-day processing / deemed registration) is superseded by G.O.Ms.No.8. Legacy checklist items are not presented as verified current mandatory requirements until the current online service checklist is re-verified.',
      'src-ipass-legacy',
      'L1–L2',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-013',
      'Interstate or additional state — outside the Telangana-only pack',
      '1.0.0',
      multiState || notTelangana ? 'triggered' : 'not_triggered',
      [
        { label: 'Business operates only in Telangana', met: multiState || notTelangana ? false : stateKnown ? true : 'unknown' },
        { label: 'Interstate operations confirmed as absent', met: profile.interstateOperations === null ? 'unknown' : profile.interstateOperations === false },
      ],
      ['state', 'operatingStates', 'interstateOperations'],
      notTelangana
        ? `The business is in ${state}. The Telangana-only rule pack cannot be used; ask for that state's details and escalate. No rules are invented for other states.`
        : multiState
          ? `Additional jurisdiction recorded (${[...otherStates, ...(interstate ? ['interstate operations'] : [])].join(', ')}). The Telangana rule pack is not sufficient for the whole business. Ask for the other state's premises details and escalate; no rules are invented for other states.`
          : 'The business is confirmed to operate only within Telangana.',
      'src-tg-se-act-1988',
      's. 3',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-014',
      'Document conflict — preserve both values and escalate',
      '1.0.0',
      addressConflict ? 'unresolved' : 'not_triggered',
      [
        { label: 'All uploaded documents are internally consistent with the business profile', met: !addressConflict },
        { label: 'No conflicting premises or identity value', met: !addressConflict },
      ],
      ['address', 'legalName', 'documents'],
      addressConflict
        ? `Document "${conflictDoc?.name ?? 'uploaded document'}" contains a value that conflicts with another business record. Both values are preserved; no value is chosen automatically. Human clarification is required.`
        : 'No document conflict detected.',
      'src-tg-se-act-1988',
      's. 3',
    ),
  );

  const premisesRequirementUnmet =
    profile.premisesOwnership !== 'UNKNOWN' &&
    premisesDocState === 'missing' &&
    profile.premisesProofAvailable === false;
  rules.push(
    rule(
      'R-TGSE-016',
      'Documentary requirement — premises proof (conditional, reconciliation pending)',
      '1.0.0',
      premisesRequirementUnmet ? 'triggered' : 'not_triggered',
      [
        { label: 'Premises ownership is known', met: profile.premisesOwnership !== 'UNKNOWN' },
        { label: 'Written rental deed or ownership proof is available', met: profile.premisesProofAvailable },
        { label: 'Supporting record uploaded and consistent', met: premisesDocState === 'ok' },
      ],
      ['premisesOwnership', 'premisesProofAvailable', 'documents'],
      premisesRequirementUnmet
        ? 'The owner cannot supply premises proof. The requirement is UNMET, not merely missing; mock intimation preparation is blocked to prevent a false ready-to-draft status.'
        : profile.premisesOwnership === 'UNKNOWN'
          ? 'Premises ownership is not yet confirmed; the requirement stays conditional.'
          : premisesDocState === 'ok'
            ? 'Premises proof uploaded and consistent with the profile (authenticity not independently verified).'
            : 'Premises proof is not yet on record. The legacy checklist lists a rental deed or sale deed; its current status needs reconciliation after G.O.Ms.No.8.',
      'src-ipass-legacy',
      'L2',
    ),
  );

  rules.push(
    rule(
      'R-TGSE-015',
      'Facts completeness — information collection and confirmation',
      '1.0.0',
      'not_triggered',
      [
        { label: 'Jurisdiction (state) confirmed', met: stateKnown },
        { label: 'Premises ownership confirmed', met: profile.premisesOwnership !== 'UNKNOWN' },
        { label: 'Workforce reported and clarified', met: profile.reportedWorkers !== null && profile.employeeCountStatus === 'CONFIRMED' },
        { label: 'Turnover confirmed', met: turnoverValue !== null },
      ],
      ['state', 'premisesOwnership', 'reportedWorkers', 'employeeCountStatus', 'turnoverCrore'],
      'Core facts are collected adaptively. An inferred value never becomes confirmed without the owner; the pathway is not finalised while core facts are missing.',
      'src-tg-se-act-1988',
      's. 3',
    ),
  );

  // --- Requirement checklist ------------------------------------------------
  const req = (
    id: string,
    name: string,
    description: string,
    applicability: Requirement['applicability'],
    status: Requirement['status'],
    sourceId: string,
    clause: string,
    docCategory?: DocCategory,
    actionLabel?: string,
  ): Requirement => ({ id, name, description, applicability, status, sourceId, clause, docCategory, actionLabel });

  const requirements: Requirement[] = [];

  requirements.push(
    req(
      'REQ-COUNT',
      'Employee count clarified under the statutory definition',
      'The reported count and the legally relevant employee count are tracked separately. Ownership, trainee, contractor and part-time treatment must be clarified before the exemption is applied.',
      'applicable',
      countKnown ? 'verified' : profile.reportedWorkers !== null ? 'unresolved' : 'pending',
      'src-go-rt-383',
      'para 1',
      undefined,
      'Clarify employee count',
    ),
  );

  requirements.push(
    req(
      'REQ-LOCATION',
      'Establishment jurisdiction — state, district and municipality',
      'The state establishes the rule pack. The district and municipality establish whether any local trade licence check applies.',
      'applicable',
      inTelangana && profile.district && profile.municipality ? 'verified' : !stateKnown || (inTelangana && (!profile.district || !profile.municipality)) ? 'unresolved' : 'pending',
      'src-tg-se-act-1988',
      's. 3',
      undefined,
      'Confirm location',
    ),
  );

  const otherStateUnresolved = notTelangana || multiState;
  requirements.push(
    req(
      'REQ-OTHER-STATE',
      'Additional or other-state jurisdiction (outside the active rule pack)',
      'No approved rule pack exists for any state other than Telangana for this journey. Other-state requirements are not invented; the case is escalated for human review.',
      otherStateUnresolved ? 'applicable' : 'not_applicable',
      otherStateUnresolved ? 'unresolved' : 'not_applicable',
      'src-tg-se-act-1988',
      's. 3',
      undefined,
      'Escalate other state',
    ),
  );

  requirements.push(
    req(
      'REQ-PREMISES',
      'Premises proof — rental deed or ownership proof',
      'Legacy service information lists a rental deed or sale deed, and a premises address is required for registration particulars. This item is conditional and must be reconciled with the current online checklist after G.O.Ms.No.8. Uploading a file is not proof of authenticity.',
      profile.premisesOwnership === 'UNKNOWN' ? 'conditional' : 'applicable',
      profile.premisesOwnership === 'UNKNOWN'
        ? 'unresolved'
        : premisesDocState === 'ok'
          ? 'verified'
          : premisesDocState === 'issue'
            ? 'unresolved'
            : profile.premisesProofAvailable === false
              ? 'unmet'
              : 'missing',
      'src-ipass-legacy',
      'L2',
      'premises',
      profile.premisesProofAvailable === false ? 'Record inability to supply and escalate' : 'Upload rental deed or ownership proof',
    ),
  );

  requirements.push(
    req(
      'REQ-ADDRESS',
      'Premises address consistent with business records',
      'If the registered premises address differs from the rental agreement or another business document, both values are preserved and clarification is requested. No address is overwritten automatically.',
      addressConflict ? 'applicable' : 'conditional',
      addressConflict ? 'unresolved' : profile.address ? 'verified' : 'pending',
      'src-tg-se-act-1988',
      's. 3',
      undefined,
      addressConflict ? 'Open clarification' : 'Confirm premises address',
    ),
  );

  requirements.push(
    req(
      'REQ-EMPLOYEES',
      'Employee list with clarified count',
      'Supporting record listed in the legacy checklist. Update with the clarified legal employee count; confirm whether this item is prescribed on the current online service before submission.',
      inTelangana ? 'conditional' : 'not_applicable',
      !inTelangana
        ? 'not_applicable'
        : employeeListState === 'ok'
          ? 'verified'
          : employeeListState === 'issue'
            ? 'unresolved'
            : 'missing',
      'src-ipass-legacy',
      'L2',
      'employee_list',
      'Upload employee list',
    ),
  );

  requirements.push(
    req(
      'REQ-ID',
      'Employer identity proof',
      'Supporting record listed in the legacy checklist: identity proof of the employer. Parsing the file does not verify it with the issuing authority.',
      inTelangana ? 'applicable' : 'not_applicable',
      !inTelangana
        ? 'not_applicable'
        : idDocState === 'ok'
          ? 'verified'
          : idDocState === 'issue'
            ? 'unresolved'
            : 'missing',
      'src-ipass-legacy',
      'L2',
      'identity',
      'Upload employer ID proof',
    ),
  );

  requirements.push(
    req(
      'REQ-NAMEBOARD',
      'Telugu nameboard photograph',
      'Listed on the legacy service page. Whether this remains prescribed after G.O.Ms.No.8 has not been re-verified, so it is conditional and unresolved, not mandatory by default.',
      inTelangana ? 'conditional' : 'not_applicable',
      !inTelangana ? 'not_applicable' : nameboardDoc ? 'verified' : 'unresolved',
      'src-ipass-legacy',
      'L2',
      'nameboard',
      'Upload nameboard photo if available',
    ),
  );

  requirements.push(
    req(
      'REQ-PHOTO',
      'Prescribed identity photographs',
      'Listed on the legacy service page as two photographs. The current prescribed number is not re-verified after G.O.Ms.No.8; treat as conditional and unresolved.',
      inTelangana ? 'conditional' : 'not_applicable',
      !inTelangana ? 'not_applicable' : photoDoc ? 'verified' : 'unresolved',
      'src-ipass-legacy',
      'L2',
      'photo',
      'Upload photographs if available',
    ),
  );

  requirements.push(
    req(
      'REQ-APP',
      'Self-registration on intimation — mock intimation preparation',
      'Mock preparation of the online self-registration on intimation under G.O.Ms.No.8. This is a readiness aid. It is not filed with TG-iPASS and is not an approval.',
      inTelangana ? 'applicable' : 'conditional',
      inTelangana
        ? addressConflict
          ? 'unresolved'
          : countKnown && profile.premisesOwnership !== 'UNKNOWN'
            ? 'pending'
            : 'unresolved'
        : 'pending',
      'src-go-ms-8',
      'amendment clause',
      'form',
      'Open intimation preparation',
    ),
  );

  requirements.push(
    req(
      'REQ-RENEWAL',
      'Current renewal obligation — verify before relying on any exemption',
      'Section 4 (renewal) is retained for up to ten employees. G.O.Ms.No.8 amends procedural wording only. No lifetime validity is claimed; the current renewal period and any exemption must be verified.',
      inTelangana ? 'conditional' : 'not_applicable',
      inTelangana ? 'unresolved' : 'not_applicable',
      'src-tg-se-act-1988',
      's. 4',
      undefined,
      'Escalate renewal verification',
    ),
  );

  requirements.push(
    req(
      'REQ-MUNICIPAL',
      'Municipal trade licence applicability (separate local check)',
      municipalityKnown
        ? `The local authority (${profile.municipality}) must confirm whether a trade licence applies to this tailoring shop. No ULB rule pack is approved, so this remains conditional and unresolved.`
        : 'The exact town / municipality is required first. A tailoring shop may or may not need a municipal trade licence depending on the local authority. No requirement is invented.',
      inTelangana ? 'conditional' : 'not_applicable',
      inTelangana ? 'unresolved' : 'not_applicable',
      'src-tg-se-act-1988',
      'adjacent check',
      undefined,
      'Request local verification',
    ),
  );

  requirements.push(
    req(
      'REQ-GST',
      'GST threshold check (adjacent, informational)',
      'Based on confirmed turnover alone, the general threshold check is below ₹20 lakh. Other compulsory-registration conditions and exemptions have not been fully evaluated. This is not a final tax opinion and is not a document for this journey.',
      'conditional',
      turnoverValue === null ? 'unresolved' : 'pending',
      'src-gst-telangana',
      's. 22',
      undefined,
      'Review GST note',
    ),
  );

  requirements.push(
    req(
      'REQ-UDYAM',
      'Udyam classification (separate optional opportunity)',
      'Udyam is an adjacent MSME registration opportunity. Both investment and turnover limits must be evaluated. Turnover alone does not prove Micro classification and Udyam is not a compulsory document for Shops and Establishments registration.',
      'conditional',
      investment === null ? 'unresolved' : 'pending',
      'src-udyam',
      'U1',
      undefined,
      'Record verified investment',
    ),
  );

  requirements.push(
    req(
      'REQ-STALE',
      'Legacy checklist reconciliation against the current online service',
      'The legacy TG-iPASS service page still lists the old timeline and checklist. Before any legacy item is treated as mandatory, the latest online service, prescribed form, fees and checklist must be re-verified and dated.',
      'conditional',
      'unresolved',
      'src-ipass-legacy',
      'L2',
      undefined,
      'Open Research Lab',
    ),
  );

  if (profile.isManufacturingWorkshop === true) {
    requirements.push(
      req(
        'REQ-FACTORY',
        'Manufacturing / factory determination (outside active rule pack)',
        'The owner described a manufacturing operation. Factory licensing is not part of the tailoring-shop journey. Factory applicability under current labour legislation (including the OSHWC Code, effective 21 November 2025) must be escalated rather than invented.',
        'applicable',
        'unresolved',
        'src-tg-se-act-1988',
        'outside pack',
        undefined,
        'Escalate factory question',
      ),
    );
  }

  if (profile.premisesCount > 1) {
    requirements.push(
      req(
        'REQ-MULTI',
        'Additional establishments — separate registration check',
        `The owner reports ${profile.premisesCount} establishments. Each establishment may need its own registration; confirm each premises address and local authority before preparing intimation.`,
        'conditional',
        'unresolved',
        'src-tg-se-act-1988',
        's. 3',
        undefined,
        'Confirm each premises',
      ),
    );
  }

  // --- Collections ----------------------------------------------------------
  const missingDocs = requirements
    .filter((r) => r.applicability !== 'not_applicable' && r.status === 'missing')
    .map((r) => r.name);
  const unmet = requirements
    .filter((r) => r.applicability !== 'not_applicable' && r.status === 'unmet')
    .map((r) => r.name);
  const unresolved: string[] = [];
  if (!stateKnown) unresolved.push('The state of operation is not yet known, so the jurisdiction and applicable rule pack cannot be established.');
  if (stateKnown && !inTelangana) unresolved.push(`The business is located in ${state}. Only the Telangana Shops and Establishments journey is implemented; other states are not supported.`);
  if (multiState) unresolved.push('The business operates in more than one state. The Telangana-only rule pack does not cover the other jurisdiction.');
  if (profile.reportedWorkers !== null && !countKnown) {
    unresolved.push(
      employeeAmbiguous
        ? 'The reported workforce count includes a trainee, contractor or part-time worker. The legally relevant employee count cannot be established from the available facts.'
        : `Reported workforce of ${profile.reportedWorkers} is not yet confirmed as the legally relevant employee count under the statutory definition.`,
    );
  }
  if (profile.isManufacturingWorkshop === true) unresolved.push('A manufacturing workshop was described. Factory licensing is outside the active tailoring-shop rule pack and needs human review.');
  if (profile.premisesProofAvailable === false) unresolved.push('The owner cannot supply premises proof (rental deed or ownership proof). The requirement is unmet until evidence is available or the local authority confirms an alternative.');
  if (addressConflict) unresolved.push(`A document conflicts with another business record${conflictDoc ? ` (${conflictDoc.name})` : ''}. Both values are preserved and human clarification is required.`);
  if (inTelangana) {
    unresolved.push('Renewal obligations under Section 4 remain applicable and require verification; no lifetime validity is claimed from G.O.Ms.No.8.');
    unresolved.push(municipalityKnown ? `Municipal trade licence applicability for ${profile.municipality} needs local verification; no ULB rule pack is approved.` : 'The exact town / municipality is not yet known, so the municipal trade licence check is unresolved.');
    unresolved.push('Legacy checklist items and timeline are superseded/unre-verified after G.O.Ms.No.8; they are not treated as verified current procedure.');
  }
  if (investment === null) unresolved.push('Udyam classification is unresolved because verified investment information is not available.');

  // --- Status ---------------------------------------------------------------
  const coreFactsMissing =
    !stateKnown ||
    profile.premisesOwnership === 'UNKNOWN' ||
    profile.reportedWorkers === null ||
    turnoverValue === null ||
    !profile.premisesCountConfirmed;
  const infoGaps =
    !countKnown ||
    profile.isManufacturingWorkshop === null ||
    profile.interstateOperations === null ||
    !profile.commencementDate ||
    (inTelangana && (!profile.district || !profile.municipality));

  let status: DecisionStatus;
  if (notTelangana) status = 'unresolved';
  else if (addressConflict || profile.isManufacturingWorkshop === true) status = 'human_review_required';
  else if (multiState) status = 'human_review_required';
  else if (employeeAmbiguous) status = 'unresolved';
  else if (coreFactsMissing || infoGaps) status = 'information_collection';
  else if (profile.premisesProofAvailable === false) status = 'blocked';
  else status = 'determined';

  let readiness: ReadinessStatus;
  if (['unresolved', 'human_review_required', 'blocked'].includes(status)) readiness = 'NEEDS_CLARIFICATION';
  else if (status === 'information_collection') readiness = 'NEEDS_INFORMATION';
  else if (missingDocs.length > 0 || unmet.length > 0 || unresolved.length > 0) readiness = 'NEEDS_DOCUMENT_VERIFICATION';
  else readiness = 'READY_FOR_DRAFT';

  // --- Pathway --------------------------------------------------------------
  let pathway: Pathway;
  if (notTelangana) pathway = 'outside_rule_pack';
  else if (inTelangana) pathway = 'shops_establishments';
  else pathway = 'not_determined';

  const form = inTelangana ? 'Self-registration on intimation' : notTelangana ? 'Escalation required' : 'Not determined';

  const hasBlockingUncertainty = ['unresolved', 'human_review_required', 'blocked'].includes(status);
  const pendingRequired = requirements.filter(
    (r) => r.applicability !== 'not_applicable' && ['missing', 'unmet', 'pending', 'unresolved'].includes(r.status),
  ).length;

  // --- Evidence -------------------------------------------------------------
  const evidenceSourceIds = Array.from(
    new Set(rules.filter((r) => r.status !== 'not_triggered').map((r) => r.sourceId)),
  );
  if (evidenceSourceIds.length === 0) evidenceSourceIds.push('src-tg-se-act-1988');
  if (inTelangana) {
    for (const id of ['src-go-rt-383', 'src-go-ms-8', 'src-ipass-legacy']) {
      if (!evidenceSourceIds.includes(id)) evidenceSourceIds.push(id);
    }
  }
  const evidence: Evidence[] = evidenceSourceIds
    .map((sid) => SOURCE_MAP[sid])
    .filter(Boolean)
    .flatMap((s) => {
      const ruleClauses = rules
        .filter((r) => r.status !== 'not_triggered' && r.sourceId === s.id)
        .map((r) => r.clause);
      const clauses = s.clauses.filter((c) => {
        const cid = c.id.includes('–') ? c.id.split('–') : [c.id];
        return ruleClauses.some((rc) => cid.some((part) => rc.includes(part))) || ruleClauses.length === 0;
      });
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
        status: s.status,
      }));
    });

  // --- Adaptive questions ---------------------------------------------------
  const questions = pendingQuestions(profile);

  // --- Decision trace -------------------------------------------------------
  const triggered = rules.filter((r) => r.status === 'triggered');
  const trace: TraceStep[] = [
    {
      id: 'trace-facts',
      kind: 'fact',
      title: 'Business facts',
      summary: `${profile.legalName} · ${profile.activity} · ${formatState(profile)} · turnover ${formatCrore(profile.turnoverCrore)} · reported workforce ${profile.reportedWorkers ?? 'not provided'}`,
      status: 'complete',
      details: [
        `Business ID: ${profile.businessId} · profile version ${profile.profileVersion}`,
        `Activity: ${profile.activity} (${profile.businessClassification})`,
        `Premises: ${profile.premisesOwnership.toLowerCase()} · ${profile.premisesCount} establishment(s) ${profile.premisesCountConfirmed ? '(confirmed)' : '(subject to confirmation)'}`,
        `Jurisdiction: state ${profile.state ?? 'not yet known'} · district ${profile.district ?? 'not yet known'} · municipality ${profile.municipality ?? 'not yet known'}`,
        `Workforce: reported ${profile.reportedWorkers ?? 'not provided'} · verified legal count ${verifiedCount ?? 'not established'} · status ${profile.employeeCountStatus}`,
        `Turnover: ${formatCrore(profile.turnoverCrore)} · interstate: ${profile.interstateOperations === null ? 'unknown' : profile.interstateOperations ? 'yes' : 'no'}`,
      ],
    },
    {
      id: 'trace-classification',
      kind: 'classification',
      title: 'Coverage, employee count and exemption',
      summary: !inTelangana
        ? 'Jurisdiction or coverage not established'
        : !countKnown
          ? 'Employee count not verified — exemption not evaluated'
          : exemptionApplies
            ? `Partial exemption applies under G.O.Rt.No.383 (${verifiedCount} employees, up to ten) — registration provisions retained`
            : `Partial exemption does not apply (${verifiedCount} employees, above ten) — applicable Act evaluated`,
      status: !inTelangana || !countKnown ? 'unresolved' : 'complete',
      details: [
        `Business classification: ${profile.businessClassification} (${profile.isManufacturingWorkshop === null ? 'workshop status unknown' : profile.isManufacturingWorkshop ? 'manufacturing workshop' : 'standalone shop'})`,
        `Reported count: ${profile.reportedWorkers ?? 'not provided'} · includes owner: ${profile.workforceIncludesOwner === null ? 'unknown' : profile.workforceIncludesOwner ? 'yes' : 'no'} · trainees/contractors: ${profile.hasTraineesOrContractors === null ? 'unknown' : profile.hasTraineesOrContractors ? 'yes' : 'no'}`,
        `Verified legal employee count: ${verifiedCount ?? 'not established'}`,
        `Partial exemption: ${exemptionApplies ? 'applies (partial)' : countKnown && inTelangana ? 'does not apply' : 'not determined'}`,
        `Retained registration provisions: ${exemptionApplies ? RETAINED_REGISTRATION_PROVISIONS.join(', ') : 'Section 3 applies directly'}`,
      ],
    },
    {
      id: 'trace-rules',
      kind: 'rule',
      title: 'Rule evaluation',
      summary: `${triggered.length} rules triggered · ${rules.filter((r) => r.status === 'unresolved').length} unresolved · ruleset ${RULESET_VERSION}`,
      status: hasBlockingUncertainty ? 'unresolved' : status === 'information_collection' ? 'active' : 'complete',
      details: rules.map((r) => `${r.ruleId} · ${r.title} → ${r.status.replace('_', ' ')}`),
    },
    {
      id: 'trace-evidence',
      kind: 'evidence',
      title: 'Evidence',
      summary: `${evidence.length} supporting extracts from ${evidenceSourceIds.length} dated source${evidenceSourceIds.length === 1 ? '' : 's'}`,
      status: 'complete',
      details: evidence.map((e) => `${e.sourceId} v${e.version} · ${e.clause} · ${e.page} · effective ${e.effectiveAt}`),
    },
    {
      id: 'trace-outcome',
      kind: 'outcome',
      title: 'Outcome',
      summary: `Candidate pathway: ${PATHWAY_LABEL[pathway]} · ${form} · ${BUSINESS_STATUS[status]}`,
      status: hasBlockingUncertainty ? 'blocked' : status === 'information_collection' ? 'active' : pendingRequired ? 'active' : 'complete',
      details: [
        `Business status: ${BUSINESS_STATUS[status]}`,
        `Registration process: ${inTelangana ? 'Self-registration on intimation (G.O.Ms.No.8)' : 'Not determined'}`,
        `Renewal: verify current position (no lifetime validity claimed)`,
        `Municipal trade licence: ${inTelangana ? (municipalityKnown ? 'NEEDS_LOCAL_VERIFICATION' : 'UNRESOLVED') : 'Not evaluated'}`,
        `GST adjacent check: ${turnoverValue === null ? 'TURNOVER_UNKNOWN' : belowGstThreshold ? 'BELOW_GENERAL_THRESHOLD' : 'ABOVE_GENERAL_THRESHOLD_NEEDS_EVALUATION'} · final determination NOT_COMPLETED`,
        `Udyam adjacent check: ${udyam}`,
        `Readiness: ${readiness} · Official submission: false · Approval granted: false`,
        missingDocs.length ? `Missing documents: ${missingDocs.join('; ')}` : 'No missing documents detected',
        unmet.length ? `Unmet requirements: ${unmet.join('; ')}` : 'No unmet requirements',
        unresolved.length ? `Unresolved: ${unresolved.join(' ')}` : 'No unresolved conditions',
      ],
    },
  ];

  const basis = [
    caseId,
    RULESET_VERSION,
    profile.businessId,
    profile.legalName,
    profile.state ?? '',
    profile.district ?? '',
    profile.municipality ?? '',
    profile.premisesOwnership,
    profile.premisesCount,
    profile.premisesCountConfirmed ? 1 : 0,
    profile.reportedWorkers ?? '',
    verifiedCount ?? '',
    profile.employeeCountStatus,
    profile.workforceIncludesOwner ?? '',
    profile.hasTraineesOrContractors ?? '',
    profile.isManufacturingWorkshop ?? '',
    profile.interstateOperations ?? '',
    profile.turnoverCrore ?? '',
    profile.investmentCrore ?? '',
    profile.commencementDate ?? '',
    profile.premisesProofAvailable ? 1 : 0,
    profile.operatingStates.join(','),
    docs.map((d) => `${d.id}:${d.state}:${d.checks.consistency}`).sort().join('|'),
  ].join('::');
  const decisionId = `${options.simulation ? 'SIM' : 'DEC'}-${fnv(basis)}`;

  let summary: string;
  if (status === 'information_collection') {
    summary = `Information collection is in progress for ${profile.legalName}. No final pathway is determined yet.${questions[0] ? ` Next question: ${questions[0]}` : ''}`;
  } else if (status === 'unresolved' && notTelangana) {
    summary = `${profile.legalName} is in ${state}. The active rule pack covers Telangana only; no rules are invented for ${state}. Human review is requested.`;
  } else if (status === 'unresolved' && employeeAmbiguous) {
    summary = 'The reported workforce includes a trainee, contractor or part-time worker. The legally relevant employee count is unresolved; the partial exemption is not applied until clarification.';
  } else if (status === 'human_review_required' && addressConflict) {
    summary = `Documents conflict with another business record${conflictDoc ? ` (${conflictDoc.name})` : ''}. Both values are preserved; the decision is held for human clarification.`;
  } else if (status === 'human_review_required' && multiState) {
    summary = 'The business reports operations beyond Telangana. The Telangana Shops and Establishments pathway applies to the Telangana shop only; the other jurisdiction is unsupported and escalated.';
  } else if (status === 'human_review_required' && profile.isManufacturingWorkshop === true) {
    summary = 'A manufacturing workshop was described. Factory questions are outside the active tailoring-shop rule pack and are escalated for human review.';
  } else if (status === 'blocked') {
    summary = 'The owner cannot supply premises proof. The requirement is unmet, so a complete mock intimation cannot be prepared yet.';
  } else {
    summary = exemptionApplies
      ? `Shops & Establishments registration applies under Section 3. The up-to-ten-employee partial exemption (G.O.Rt.No.383) applies, but registration provisions are retained. Current procedure: self-registration on intimation (G.O.Ms.No.8). ${pendingRequired} item(s) remain open in the checklist; readiness is ${readiness}.`
      : `Shops & Establishments registration applies under Section 3. With ${verifiedCount} verified employees the up-to-ten partial exemption does not apply; the applicable Act and notifications are evaluated. Current procedure: self-registration on intimation (G.O.Ms.No.8). ${pendingRequired} item(s) remain open; readiness is ${readiness}.`;
  }

  return {
    decisionId,
    caseId,
    evaluatedAt,
    rulesetVersion: RULESET_VERSION,
    journey: 'TELANGANA_SHOPS_ESTABLISHMENTS',
    jurisdiction: inTelangana ? (multiState ? 'MULTI_STATE_UNSUPPORTED' : 'TELANGANA') : notTelangana ? (multiState ? 'MULTI_STATE_UNSUPPORTED' : 'OTHER_STATE_UNSUPPORTED') : 'NOT_ESTABLISHED',
    pathway,
    pathwayLabel: PATHWAY_LABEL[pathway],
    form,
    status,
    businessStatus: BUSINESS_STATUS[status],
    summary,
    employeeCount: verifiedCount,
    employeeCountStatus: profile.employeeCountStatus === 'CONFIRMED' ? 'CONFIRMED' : profile.employeeCountStatus === 'NEEDS_CLARIFICATION' ? 'NEEDS_CLARIFICATION' : 'UNKNOWN',
    applicableFramework: inTelangana ? 'TELANGANA_SHOPS_AND_ESTABLISHMENTS_ACT_1988' : null,
    partialExemption: inTelangana && countKnown ? exemptionApplies : null,
    exemptionSource: inTelangana && countKnown ? (exemptionApplies ? 'GO_RT_383_2025' : null) : null,
    retainedRegistrationProvisions: exemptionApplies ? RETAINED_REGISTRATION_PROVISIONS : [],
    retainedSections: exemptionApplies ? RETAINED_SECTIONS : [],
    registrationProcess: inTelangana ? SELF_REGISTRATION_PROCESS : null,
    processSource: inTelangana ? 'GO_MS_8_2026' : null,
    renewalStatus: 'UNRESOLVED_VERIFY_CURRENT_POSITION',
    municipalTradeLicence: inTelangana ? (municipalityKnown ? 'CONDITIONAL_NEEDS_LOCAL_VERIFICATION' : 'UNRESOLVED') : 'UNRESOLVED',
    gstTurnoverCheck: turnoverValue === null ? 'TURNOVER_UNKNOWN' : belowGstThreshold ? 'BELOW_GENERAL_THRESHOLD' : 'ABOVE_GENERAL_THRESHOLD_NEEDS_EVALUATION',
    gstFinalDetermination: 'NOT_COMPLETED',
    udyamCheck: udyam,
    readiness,
    pendingQuestions: questions,
    officialSubmission: false,
    approvalGranted: false,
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
