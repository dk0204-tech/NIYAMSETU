export type Pathway = 'registration' | 'state' | 'central' | 'undetermined';

export type FactProvenance = 'owner_confirmed' | 'document_extracted' | 'inferred' | 'system';
export type VerificationStatus = 'verified' | 'unverified' | 'conflict' | 'pending';

export interface FactMeta {
  source: string;
  provenance: FactProvenance;
  confirmed: boolean;
  verified: VerificationStatus;
  updatedAt: string;
}

export type IngredientClass = 'standardised' | 'non_specified' | 'proprietary' | 'unresolved';

export interface Ingredient {
  name: string;
  classification: IngredientClass;
  note?: string;
}

export interface BusinessProfile {
  legalName: string;
  entityType: string;
  registrationNumber: string;
  state: string;
  address: string;
  activity: string;
  products: string[];
  productCategory: string;
  productClassification: string;
  classificationConfirmed: boolean;
  ingredients: Ingredient[];
  turnoverCrore: number;
  capacityKgPerDay: number;
  premisesCount: number;
  operatingStates: string[];
  importing: boolean;
  exporting: boolean;
  proprietaryFood: boolean;
  nonSpecifiedIngredients: boolean;
  hasProductApproval: boolean;
  milling: boolean;
  facts: Record<string, FactMeta>;
}

export type DocCategory =
  | 'identity'
  | 'premises'
  | 'product_list'
  | 'layout_plan'
  | 'machinery'
  | 'water_test'
  | 'gst'
  | 'product_approval'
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
export type RequirementStatus = 'met' | 'missing' | 'unmet' | 'unresolved' | 'pending' | 'not_applicable';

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
  status: 'active' | 'superseded';
}

export interface TraceStep {
  id: string;
  kind: 'fact' | 'classification' | 'rule' | 'evidence' | 'outcome';
  title: string;
  summary: string;
  details: string[];
  status: 'complete' | 'active' | 'blocked' | 'unresolved';
}

export type DecisionStatus = 'determined' | 'conditional' | 'needs_clarification';

export interface Decision {
  decisionId: string;
  caseId: string;
  evaluatedAt: string;
  rulesetVersion: string;
  pathway: Pathway;
  pathwayLabel: string;
  form: 'Form A' | 'Form B' | 'Not determined';
  status: DecisionStatus;
  summary: string;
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

export type ScenarioId = 's1' | 's2' | 's3' | 's4' | 's5' | 'b1' | 'b2';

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
