import type {
  ActivityEvent,
  AuditEntry,
  BusinessProfile,
  ChatMessage,
  DocumentItem,
  Escalation,
  FactMeta,
  NotificationItem,
  RegulatorySource,
  RuleRegistryEntry,
  ScenarioDefinition,
  TwinVersion,
} from '@/types';
import { RULE_REGISTRY, SOURCES } from '@/services/regulatory/sources';

export const NOW = '2026-12-24T09:30:00.000Z';

const BASELINE_ADDRESS = '12-3-45, Besant Road, Hyderabad, Telangana (demo)';

function fact(
  source: string,
  provenance: FactMeta['provenance'],
  confirmed: boolean,
  verified: FactMeta['verified'] = 'verified',
  updatedAt = '2026-12-24T09:20:00.000Z',
): FactMeta {
  return { source, provenance, confirmed, verified, updatedAt };
}

/**
 * Seeded primary business: Lakshmi Tailoring Shop.
 * Facts she has not yet provided stay empty/unknown. The case starts in
 * INFORMATION_COLLECTION. Nothing is finalised before the owner speaks.
 */
export function makeBaseProfile(): BusinessProfile {
  return {
    businessId: 'LAKSHMI-001',
    legalName: 'Lakshmi Tailoring Shop',
    entityType: null,
    registrationNumber: null,
    activity: 'Tailoring services',
    businessActivity: 'TAILORING_SERVICES',
    businessClassification: 'TAILORING_SHOP',
    services: ['Tailoring and stitching', 'Alterations'],
    annualTurnoverValue: 1200000,
    turnoverCrore: 0.12,
    premisesOwnership: 'RENTED',
    premisesCount: 1,
    premisesCountConfirmed: false,
    state: null,
    district: null,
    municipality: null,
    address: null,
    operatingStates: [],
    interstateOperations: null,
    reportedWorkers: 3,
    verifiedLegalEmployeeCount: null,
    employeeCountStatus: 'NEEDS_CLARIFICATION',
    workforceIncludesOwner: null,
    hasTraineesOrContractors: null,
    commencementDate: null,
    isManufacturingWorkshop: null,
    investmentCrore: null,
    gstRegistered: null,
    udyamRegistered: null,
    premisesProofAvailable: true,
    profileVersion: 1,
    facts: {
      legalName: fact('Seeded case — fictional demonstration business', 'SYSTEM_CALCULATED', true),
      activity: fact('Owner voice statement — demo transcription', 'USER_CONFIRMED', true),
      businessClassification: fact('Deterministic classifier from activity: tailoring services', 'SYSTEM_CALCULATED', true),
      turnoverCrore: fact('Owner statement “12 lakh” — numeric read-back confirmed', 'USER_CONFIRMED', true),
      premisesOwnership: fact('Owner answer “Kiraye pe” — read back and confirmed', 'USER_CONFIRMED', true),
      reportedWorkers: fact('Owner answer “3 log” — raw reported count, not yet clarified', 'USER_CONFIRMED', true, 'unverified'),
      verifiedLegalEmployeeCount: fact('Definition clarification pending', 'UNKNOWN', false, 'pending'),
      state: fact('Jurisdiction question not answered yet', 'UNKNOWN', false, 'pending'),
      district: fact('Not asked yet — district unknown', 'UNKNOWN', false, 'pending'),
      municipality: fact('Not asked yet — municipality unknown', 'UNKNOWN', false, 'pending'),
      premisesCount: fact('Owner has not confirmed whether one establishment only', 'UNKNOWN', false, 'pending'),
      interstateOperations: fact('Not asked yet', 'UNKNOWN', false, 'pending'),
      commencementDate: fact('Not asked yet', 'UNKNOWN', false, 'pending'),
      isManufacturingWorkshop: fact('Not asked yet', 'UNKNOWN', false, 'pending'),
      entityType: fact('Not asked yet — legal entity structure unknown', 'UNKNOWN', false, 'pending'),
      investmentCrore: fact('Verified investment information not provided', 'UNKNOWN', false, 'pending'),
    },
  };
}

/** Confirmed Telangana baseline used by the demonstration scenarios. */
export function makeBaselineProfile(employeeCount = 3): BusinessProfile {
  const isOwnerOnly = employeeCount <= 3;
  const count = employeeCount;
  return {
    ...makeBaseProfile(),
    entityType: 'Sole proprietorship',
    registrationNumber: null,
    premisesOwnership: 'RENTED',
    premisesCount: 1,
    premisesCountConfirmed: true,
    state: 'Telangana',
    district: 'Hyderabad',
    municipality: 'Greater Hyderabad Municipal Corporation (GHMC)',
    address: BASELINE_ADDRESS,
    operatingStates: ['Telangana'],
    interstateOperations: false,
    reportedWorkers: count,
    verifiedLegalEmployeeCount: count,
    employeeCountStatus: 'CONFIRMED',
    workforceIncludesOwner: isOwnerOnly,
    hasTraineesOrContractors: false,
    commencementDate: '2021-06-01',
    isManufacturingWorkshop: false,
    investmentCrore: null,
    premisesProofAvailable: true,
    profileVersion: 2,
    facts: {
      legalName: fact('Seeded case — fictional demonstration business', 'SYSTEM_CALCULATED', true),
      activity: fact('Owner voice statement — demo transcription', 'USER_CONFIRMED', true),
      businessClassification: fact('Deterministic classifier from activity: tailoring services', 'SYSTEM_CALCULATED', true),
      turnoverCrore: fact('Owner statement “12 lakh” — numeric read-back confirmed', 'USER_CONFIRMED', true),
      premisesOwnership: fact('Owner answer “Kiraye pe” — confirmed', 'USER_CONFIRMED', true),
      reportedWorkers: fact('Owner interview — reported workforce', 'USER_CONFIRMED', true),
      verifiedLegalEmployeeCount: fact('Owner clarification — count includes owner; no trainees or contractors', 'USER_CONFIRMED', true),
      state: fact('Owner answer — “Sirf Telangana”', 'USER_CONFIRMED', true),
      district: fact('Owner answer — Hyderabad', 'USER_CONFIRMED', true),
      municipality: fact('Owner answer — GHMC area', 'USER_CONFIRMED', true),
      address: fact('Premises rental deed (demo document)', 'DOCUMENT_EXTRACTED', true, 'unverified'),
      premisesCount: fact('Owner answer — only one shop', 'USER_CONFIRMED', true),
      interstateOperations: fact('Owner answer — operates only in Telangana', 'USER_CONFIRMED', true),
      commencementDate: fact('Owner answer — since 2021', 'USER_CONFIRMED', true, 'unverified'),
      isManufacturingWorkshop: fact('Owner answer — standalone tailoring shop', 'USER_CONFIRMED', true),
      entityType: fact('Owner answer — sole proprietorship', 'USER_CONFIRMED', true),
      investmentCrore: fact('Verified investment information not provided', 'UNKNOWN', false, 'pending'),
    },
  };
}

function checksOk() {
  return {
    presence: 'pass',
    legibility: 'pass',
    completeness: 'pass',
    relevance: 'pass',
    consistency: 'pass',
    authenticity: 'not_verified',
  } as const;
}

/** Lakshmi has not uploaded any documents at the information-collection stage. */
export function makeBaseDocuments(): DocumentItem[] {
  return [];
}

/** Supporting records uploaded after the interview (demo baseline for scenarios). */
export function makeBaselineDocuments(): DocumentItem[] {
  return [
    {
      id: 'doc-premises',
      name: 'Premises Rental Deed',
      category: 'premises',
      fileName: 'rental_deed_besant_road.pdf',
      sizeKb: 1180,
      uploadedAt: '2026-12-24T09:22:00.000Z',
      state: 'validated',
      checks: { ...checksOk() },
      extracted: [
        { label: 'Premises address', value: BASELINE_ADDRESS, status: 'match' },
        { label: 'Landlord', value: 'S. Raheem (fictional demo)', status: 'match' },
        { label: 'Tenancy', value: '11 months renewable (demo)', status: 'match' },
      ],
    },
    {
      id: 'doc-employees',
      name: 'Employee List',
      category: 'employee_list',
      fileName: 'employee_list_3_workers.pdf',
      sizeKb: 214,
      uploadedAt: '2026-12-24T09:24:00.000Z',
      state: 'validated',
      checks: { ...checksOk() },
      extracted: [
        { label: 'Reported employees', value: '3 (including the owner)', status: 'match' },
        { label: 'Trainees / contractors', value: 'None', status: 'match' },
      ],
    },
    {
      id: 'doc-employer-id',
      name: 'Employer Identity Proof',
      category: 'identity',
      fileName: 'lakshmi_aadhaar_masked_demo.pdf',
      sizeKb: 356,
      uploadedAt: '2026-12-24T09:26:00.000Z',
      state: 'validated',
      checks: { ...checksOk() },
      extracted: [
        { label: 'Name', value: 'Lakshmi Devi', status: 'match' },
        { label: 'Document type', value: 'Aadhaar (masked demo copy)', status: 'match' },
        { label: 'Address', value: BASELINE_ADDRESS, status: 'match' },
      ],
    },
  ];
}

export function makeBaseVersions(): TwinVersion[] {
  return [
    {
      version: 1,
      at: '2026-12-24T09:20:00.000Z',
      summary: 'Twin created from Lakshmi’s first statement. Jurisdiction and clarified employee count are not yet known.',
      mode: 'seed',
      changes: [
        { field: 'legalName', from: '—', to: 'Lakshmi Tailoring Shop' },
        { field: 'activity', from: '—', to: 'Tailoring services' },
        { field: 'turnoverCrore', from: '—', to: '₹12 lakh' },
        { field: 'premisesOwnership', from: '—', to: 'RENTED' },
        { field: 'reportedWorkers', from: '—', to: '3 (raw reported count)' },
      ],
    },
  ];
}

export function makeBaselineVersions(employeeCount = 3): TwinVersion[] {
  return [
    ...makeBaseVersions(),
    {
      version: 2,
      at: '2026-12-24T09:28:00.000Z',
      summary: 'Interview completed: Telangana jurisdiction, premises and clarified workforce confirmed. Employee count ' + employeeCount + '.',
      mode: 'commit',
      changes: [
        { field: 'state', from: '—', to: 'Telangana' },
        { field: 'district', from: '—', to: 'Hyderabad' },
        { field: 'municipality', from: '—', to: 'Greater Hyderabad Municipal Corporation (GHMC)' },
        { field: 'verifiedLegalEmployeeCount', from: '—', to: String(employeeCount) },
        { field: 'employeeCountStatus', from: 'NEEDS_CLARIFICATION', to: 'CONFIRMED' },
        { field: 'isManufacturingWorkshop', from: '—', to: 'No' },
      ],
    },
  ];
}

export function makeBaseMessages(): ChatMessage[] {
  return [
    {
      id: 'msg-0',
      role: 'system',
      text: 'Demo transcription workspace. No live speech-provider credentials are connected, so recordings use the labelled demonstration workflow. Whisper is the first candidate speech-to-text provider behind the provider abstraction; it is not claimed to handle Indian-language code-mixing perfectly.',
      at: '2026-12-24T09:15:00.000Z',
    },
    {
      id: 'msg-1',
      role: 'niyamsetu',
      text: 'Namaste, I am NiyamSetu. Tell me about your business in Telugu, Hindi, English, or a mix. For example: “Mein tailoring ki dukaan chalati hoon, saal ka 12 lakh turnover hai.”',
      at: '2026-12-24T09:15:05.000Z',
      language: 'en-IN',
    },
    {
      id: 'msg-2',
      role: 'owner',
      text: 'Mein tailoring ki dukaan chalati hoon, saal ka 12 lakh turnover hai.',
      at: '2026-12-24T09:16:00.000Z',
      language: 'Hindi–English (code-mixed)',
      demo: true,
      factCandidates: [
        { label: 'Business activity', value: 'Tailoring services', field: 'activity', status: 'confirmed' },
        { label: 'Annual turnover', value: '0.12', field: 'turnoverCrore', status: 'confirmed' },
      ],
    },
    {
      id: 'msg-3',
      role: 'niyamsetu',
      text: 'I heard ₹12 lakh annual turnover. Is that correct? I saved it only after your confirmation. Dukaan kiraye pe hai ya apni? — Is the shop premises rented or owned?',
      at: '2026-12-24T09:16:10.000Z',
      language: 'en-IN',
    },
    {
      id: 'msg-4',
      role: 'owner',
      text: 'Kiraye pe, 3 log.',
      at: '2026-12-24T09:17:00.000Z',
      language: 'Hindi–English (code-mixed)',
      demo: true,
      factCandidates: [
        { label: 'Premises', value: 'RENTED', field: 'premisesOwnership', status: 'confirmed' },
        { label: 'Reported workforce', value: '3', field: 'reportedWorkers', status: 'confirmed' },
      ],
    },
    {
      id: 'msg-5',
      role: 'niyamsetu',
      text: 'Recorded: premises rented, and 3 reported workers. I keep the reported count separate from the legally relevant employee count until we clarify it. Sirf Telangana mein kaam karte hain ya kisi aur state mein bhi? — Do you operate only in Telangana, or in another state too?',
      at: '2026-12-24T09:17:10.000Z',
      language: 'en-IN',
    },
  ];
}

export function makeBaseEscalations(): Escalation[] {
  return [];
}

export function makeBaseActivity(): ActivityEvent[] {
  return [
    { id: 'act-1', at: '2026-12-24T09:20:00.000Z', kind: 'system', title: 'Case seeded — information collection', detail: 'Lakshmi Tailoring Shop (LAKSHMI-001). Jurisdiction, clarified employee count and local authority are not yet known.' },
    { id: 'act-2', at: '2026-12-24T09:17:00.000Z', kind: 'voice', title: 'Voice facts recorded — premises and workforce', detail: 'Premises rented; 3 reported workers. Raw count preserved; legal count still needs clarification.' },
    { id: 'act-3', at: '2026-12-24T09:16:00.000Z', kind: 'voice', title: 'Voice statement — tailoring shop, ₹12 lakh', detail: 'Turnover read back and confirmed. Activity classified as TAILORING_SHOP by the deterministic extractor.' },
    { id: 'act-4', at: '2026-12-24T09:20:00.000Z', kind: 'rule', title: 'Deterministic ruleset evaluated', detail: 'tg-shops-establishments@1.0.0 · status INFORMATION_COLLECTION. No pathway is finalised before jurisdiction and employee count are confirmed.' },
  ];
}

export function makeBaseNotifications(): NotificationItem[] {
  return [
    {
      id: 'ntf-1',
      title: 'Jurisdiction not yet established',
      body: 'Answer the state question so the Telangana Shops and Establishments rule pack can be evaluated.',
      at: '2026-12-24T09:20:00.000Z',
      read: false,
      href: '/app/consultation',
      tone: 'info',
    },
    {
      id: 'ntf-2',
      title: 'Legacy checklist under reconciliation',
      body: 'The older TG-iPASS timeline and checklist are superseded/unverified after G.O.Ms.No.8. They are not shown as current mandatory procedure.',
      at: '2026-12-24T09:20:00.000Z',
      read: true,
      href: '/app/research-lab',
      tone: 'warn',
    },
  ];
}

export function makeBaseAudit(): AuditEntry[] {
  return [
    { id: 'aud-1', at: '2026-12-24T09:20:00.000Z', actor: 'System', action: 'CASE_SEEDED', detail: 'Case NSX-2026-00417 for Lakshmi Tailoring Shop (LAKSHMI-001).' },
    { id: 'aud-2', at: '2026-12-24T09:20:00.000Z', actor: 'Rule engine', action: 'EVALUATE', detail: 'Ruleset tg-shops-establishments@1.0.0, deterministic. Status INFORMATION_COLLECTION.' },
    { id: 'aud-3', at: '2026-12-24T09:17:00.000Z', actor: 'Voice pipeline', action: 'VOICE_TRANSCRIBED', detail: 'Demo transcription · premises rented, reported workforce 3 — candidates saved after owner confirmation.' },
  ];
}

export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: 's1',
    code: 'S1',
    title: 'Business information changes — employees 3 → 11',
    description: 'Lakshmi now has 11 employees. The confirmed Telangana baseline is applied and the employee count changes from 3 to 11.',
    expected: 'The up-to-ten partial exemption (G.O.Rt.No.383) no longer applies. Applicable provisions are re-evaluated for the establishment. Registration remains required under Section 3 and the current procedure stays self-registration on intimation (G.O.Ms.No.8).',
    kind: 'mandatory',
  },
  {
    id: 's2',
    code: 'S2',
    title: 'Missing information or documentation',
    description: 'Remove the premises rental deed from the verified baseline checklist.',
    expected: 'Premises proof is identified as missing with its source, the owner can upload it, and readiness drops to needs-document-verification.',
    kind: 'mandatory',
  },
  {
    id: 's3',
    code: 'S3',
    title: 'Ambiguous eligibility — trainee or contractor in the count',
    description: 'The reported employee count includes a trainee/contractor, so the legally relevant count cannot be established.',
    expected: 'The raw count is preserved, clarification is requested, the partial exemption is not applied, and an escalation is created.',
    kind: 'mandatory',
  },
  {
    id: 's4',
    code: 'S4',
    title: 'Requirement not met — premises proof cannot be supplied',
    description: 'Lakshmi has no written rental deed and cannot supply premises proof.',
    expected: 'The premises proof requirement is UNMET, its source is shown with the next action (escalate / local verification), and ready-to-draft preparation is prevented.',
    kind: 'mandatory',
  },
  {
    id: 's5',
    code: 'S5',
    title: 'Human intervention — conflicting premises address',
    description: 'An uploaded premises record shows a different address from the rental deed and business profile.',
    expected: 'Both addresses are preserved, no value is chosen automatically, the pathway stays unresolved and a clarification package is created.',
    kind: 'mandatory',
  },
  {
    id: 's6',
    code: 'S6',
    title: 'Interstate expansion — new location outside Telangana',
    description: 'Lakshmi opens a second tailoring shop in Karnataka.',
    expected: 'The Telangana-only rule pack is not sufficient. The other state is marked unsupported, its requirements are not invented, and the case is escalated.',
    kind: 'mandatory',
  },
  {
    id: 'b1',
    code: 'B1',
    title: 'Outdated application checklist detected',
    description: 'Run stale-source detection against the legacy TG-iPASS service page.',
    expected: 'The legacy seven-day / deemed-registration timeline is flagged as superseded by G.O.Ms.No.8 and its checklist items stay conditional, not mandatory.',
    kind: 'bonus',
  },
  {
    id: 'b2',
    code: 'B2',
    title: 'Conflicting employer name on identity proof',
    description: 'The employer identity proof shows “Lakshmi Tailors” while the business twin records “Lakshmi Tailoring Shop”.',
    expected: 'Consistency check fails, both values are preserved, and an escalation is created.',
    kind: 'bonus',
  },
];

export interface SettingsState {
  name: string;
  email: string;
  role: string;
  workspaceName: string;
  language: 'en' | 'te' | 'hi' | 'mixed';
  voiceDemo: boolean;
  autoPlay: boolean;
  notifyEmail: boolean;
  notifyInApp: boolean;
  twoFactor: boolean;
  retentionMonths: number;
}

export function makeBaseSettings(): SettingsState {
  return {
    name: 'Lakshmi Devi',
    email: 'lakshmi@tailoringshop.demo',
    role: 'Proprietor',
    workspaceName: 'Lakshmi Tailoring Shop — Regulatory Workspace',
    language: 'mixed',
    voiceDemo: true,
    autoPlay: false,
    notifyEmail: true,
    notifyInApp: true,
    twoFactor: false,
    retentionMonths: 24,
  };
}

export function makeBaseSources(): RegulatorySource[] {
  return SOURCES.map((s) => ({ ...s, clauses: s.clauses.map((c) => ({ ...c })) }));
}

export function makeBaseRegistry(): RuleRegistryEntry[] {
  return RULE_REGISTRY.map((r) => ({ ...r, tests: r.tests.map((t) => ({ ...t })) }));
}

export { BASELINE_ADDRESS };
