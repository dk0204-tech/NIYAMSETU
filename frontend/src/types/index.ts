export type Pathway = 'shops_establishments' | 'not_determined' | 'outside_rule_pack';

export type FactProvenance =
  | 'USER_CONFIRMED'
  | 'DOCUMENT_EXTRACTED'
  | 'AI_INFERRED'
  | 'SYSTEM_CALCULATED'
  | 'UNKNOWN'
  | 'CONFLICTED';

export type VerificationStatus = 'verified' | 'unverified' | 'conflict' | 'pending';

export interface FactMeta {
  source: string;
  provenance: FactProvenance;
  confirmed: boolean;
  verified: VerificationStatus;
  updatedAt: string;
}

export type EmployeeCountStatus = 'UNKNOWN' | 'NEEDS_CLARIFICATION' | 'CONFIRMED';
export type PremisesOwnership = 'RENTED' | 'OWNED' | 'UNKNOWN';

/** Structured, versioned business profile (the Digital Business Twin). */
export interface BusinessProfile {
  businessId: string;
  legalName: string;
  entityType: string | null;
  registrationNumber: string | null;
  activity: string;
  businessActivity: string;
  businessClassification: string;
  services: string[];
  annualTurnoverValue: number | null;
  turnoverCrore: number | null;
  premisesOwnership: PremisesOwnership;
  premisesCount: number;
  premisesCountConfirmed: boolean;
  state: string | null;
  district: string | null;
  municipality: string | null;
  address: string | null;
  operatingStates: string[];
  interstateOperations: boolean | null;
  reportedWorkers: number | null;
  verifiedLegalEmployeeCount: number | null;
  employeeCountStatus: EmployeeCountStatus;
  workforceIncludesOwner: boolean | null;
  hasTraineesOrContractors: boolean | null;
  commencementDate: string | null;
  isManufacturingWorkshop: boolean | null;
  investmentCrore: number | null;
  gstRegistered: boolean | null;
  udyamRegistered: boolean | null;
  premisesProofAvailable: boolean;
  profileVersion: number;
  facts: Record<string, FactMeta>;
}

export type DocCategory =
  | 'identity'
  | 'premises'
  | 'employee_list'
  | 'nameboard'
  | 'photo'
  | 'business_details'
  | 'gst'
  | 'udyam'
  | 'form'
  | 'other';

export type DocState = 'uploaded' | 'processing' | 'extracted' | 'compared' | 'validated' | 'needs_review';

export type CheckResult = 'pass' | 'fail' | 'review' | 'not_verified' | 'pending';

export interface DocChecks {
  presence: CheckResult;
  legibility: CheckResult;
  completeness: CheckResult;
  relevance: CheckResult;
  consistency: CheckResult;
  authenticity: CheckResult; // never "authentic" just from parsing — only 'not_verified' or 'review'
}

export interface ExtractedField {
  label: string;
  value: string;
  status: 'match' | 'mismatch' | 'unconfirmed';
}

export interface DocumentItem {
  id: string;
  name: string;
  category: DocCategory;
  fileName: string;
  sizeKb: number;
  uploadedAt: string;
  state: DocState;
  checks: DocChecks;
  extracted: ExtractedField[];
  note?: string;
}

export type RequirementApplicability = 'applicable' | 'conditional' | 'not_applicable';
export type RequirementStatus = 'met' | 'missing' | 'unmet' | 'unresolved' | 'pending' | 'not_applicable' | 'verified';

export interface Requirement {
  id: string;
  name: string;
  description: string;
  applicability: RequirementApplicability;
  status: RequirementStatus;
  sourceId: string;
  clause: string;
  docCategory?: DocCategory;
  actionLabel?: string;
}

export type RuleStatus = 'triggered' | 'not_triggered' | 'unresolved' | 'blocked';

export interface RuleEvaluation {
  ruleId: string;
  title: string;
  version: string;
  status: RuleStatus;
  conditions: { label: string; met: boolean | 'unknown' }[];
  factsUsed: string[];
  outcome: string;
  sourceId: string;
  clause: string;
}

export interface Evidence {
  sourceId: string;
  title: string;
  authority: string;
  publishedAt: string;
  effectiveAt: string;
  version: string;
  clause: string;
  page: string;
  extract: string;
  status: 'active' | 'superseded' | 'under_review';
}

export interface TraceStep {
  id: string;
  kind: 'fact' | 'classification' | 'rule' | 'evidence' | 'outcome';
  title: string;
  summary: string;
  details: string[];
  status: 'complete' | 'active' | 'blocked' | 'unresolved';
}

export type DecisionStatus =
  | 'information_collection'
  | 'needs_confirmation'
  | 'ready_for_evaluation'
  | 'determined'
  | 'blocked'
  | 'unresolved'
  | 'human_review_required';

export type BusinessStatus =
  | 'INFORMATION_COLLECTION'
  | 'NEEDS_CONFIRMATION'
  | 'READY_FOR_EVALUATION'
  | 'DETERMINED'
  | 'BLOCKED'
  | 'UNRESOLVED'
  | 'HUMAN_REVIEW_REQUIRED';

export type ReadinessStatus = 'NEEDS_INFORMATION' | 'NEEDS_DOCUMENT_VERIFICATION' | 'NEEDS_CLARIFICATION' | 'READY_FOR_DRAFT' | 'BLOCKED';

export interface Decision {
  decisionId: string;
  caseId: string;
  evaluatedAt: string;
  rulesetVersion: string;
  journey: 'TELANGANA_SHOPS_ESTABLISHMENTS';
  jurisdiction: 'TELANGANA' | 'NOT_ESTABLISHED' | 'MULTI_STATE_UNSUPPORTED' | 'OTHER_STATE_UNSUPPORTED';
  pathway: Pathway;
  pathwayLabel: string;
  form: string;
  status: DecisionStatus;
  businessStatus: BusinessStatus;
  summary: string;
  employeeCount: number | null;
  employeeCountStatus: 'UNKNOWN' | 'NEEDS_CLARIFICATION' | 'CONFIRMED';
  applicableFramework: string | null;
  partialExemption: boolean | null;
  exemptionSource: string | null;
  retainedRegistrationProvisions: string[];
  retainedSections: string[];
  registrationProcess: string | null;
  processSource: string | null;
  renewalStatus: 'UNRESOLVED_VERIFY_CURRENT_POSITION';
  municipalTradeLicence: 'UNRESOLVED' | 'CONDITIONAL_NEEDS_LOCAL_VERIFICATION';
  gstTurnoverCheck: 'BELOW_GENERAL_THRESHOLD' | 'ABOVE_GENERAL_THRESHOLD_NEEDS_EVALUATION' | 'TURNOVER_UNKNOWN';
  gstFinalDetermination: 'NOT_COMPLETED';
  udyamCheck: 'INVESTMENT_UNKNOWN' | 'MICRO' | 'SMALL' | 'MEDIUM' | 'NOT_DETERMINED';
  readiness: ReadinessStatus;
  pendingQuestions: string[];
  officialSubmission: false;
  approvalGranted: false;
  rules: RuleEvaluation[];
  requirements: Requirement[];
  missingDocs: string[];
  unmet: string[];
  unresolved: string[];
  trace: TraceStep[];
  evidence: Evidence[];
  simulation?: boolean;
}

export type EscalationStatus = 'open' | 'under_review' | 'returned' | 'resolved';

export interface Escalation {
  id: string;
  caseId: string;
  businessName: string;
  issueCategory: string;
  ruleId: string;
  scenario?: string;
  conflict: string;
  evidence: string[];
  requestedClarification: string;
  status: EscalationStatus;
  createdAt: string;
  assignedTo?: string;
  notes: { id: string; author: string; at: string; text: string; kind: 'note' | 'status' }[];
  dispatched: false; // no authorised government channel is connected
}

export interface ChatMessage {
  id: string;
  role: 'owner' | 'niyamsetu' | 'system';
  text: string;
  at: string;
  language?: string;
  demo?: boolean;
  factCandidates?: { label: string; value: string; field: string; status: 'pending' | 'confirmed' | 'rejected' }[];
}

export interface TwinVersion {
  version: number;
  at: string;
  summary: string;
  changes: { field: string; from: string; to: string }[];
  mode: 'commit' | 'seed';
}

export interface ActivityEvent {
  id: string;
  at: string;
  kind: 'fact' | 'rule' | 'document' | 'simulation' | 'escalation' | 'voice' | 'report' | 'system';
  title: string;
  detail: string;
}

export interface RegulatorySource {
  id: string;
  title: string;
  authority: string;
  version: string;
  publishedAt: string;
  effectiveAt: string;
  status: 'active' | 'superseded' | 'under_review';
  contentHash: string;
  url: string;
  supersededBy?: string;
  clauses: { id: string; page: string; heading: string; text: string; conditions: string[]; candidateClassification: string }[];
  diff?: { added: string[]; modified: string[]; superseded: string[]; affectedRules: string[] };
}

export interface RuleRegistryEntry {
  ruleId: string;
  title: string;
  category: string;
  version: string;
  effectiveAt: string;
  approval: 'active' | 'pending_review' | 'changes_requested' | 'rejected' | 'draft';
  testStatus: 'passed' | 'not_run' | 'failed';
  sourceId: string;
  clause: string;
  tests: { id: string; name: string; expectation: string; result: 'pass' | 'fail' | 'not_run' }[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  href?: string;
  tone?: 'info' | 'warn' | 'ok';
}

export type ScenarioId = 's1' | 's2' | 's3' | 's4' | 's5' | 's6' | 'b1' | 'b2';

export interface ScenarioDefinition {
  id: ScenarioId;
  code: string;
  title: string;
  description: string;
  expected: string;
  kind: 'mandatory' | 'bonus';
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
}
