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

export const NOW = '2026-12-23T09:40:00.000Z';

function fact(source: string, provenance: FactMeta['provenance'], confirmed: boolean, verified: FactMeta['verified'] = 'verified'): FactMeta {
  return { source, provenance, confirmed, verified, updatedAt: '2026-12-18T10:15:00.000Z' };
}

export function makeBaseProfile(): BusinessProfile {
  return {
    legalName: 'Annapurna Foods Pvt. Ltd.',
    entityType: 'Private Limited Company',
    registrationNumber: 'CIN U15490TG2024PTC000000 (demo)',
    state: 'Telangana',
    address: 'Demo Industrial Premises, Telangana.',
    activity: 'Food manufacturing',
    products: ['Packaged Indian savoury snacks — namkeen', 'Mixture and sev'],
    productCategory: 'General Manufacturing — Standardised Packaged Snacks',
    productClassification: 'Standardised food (savoury snacks, category 14.2.1)',
    classificationConfirmed: true,
    ingredients: [
      { name: 'Rice flour', classification: 'standardised' },
      { name: 'Gram flour (besan)', classification: 'standardised' },
      { name: 'Edible vegetable oil', classification: 'standardised' },
      { name: 'Spices and salt', classification: 'standardised' },
    ],
    turnoverCrore: 1.2,
    capacityKgPerDay: 300,
    premisesCount: 1,
    operatingStates: ['Telangana'],
    importing: false,
    exporting: false,
    proprietaryFood: false,
    nonSpecifiedIngredients: false,
    hasProductApproval: false,
    milling: false,
    facts: {
      legalName: fact('Business registration (demo document)', 'document_extracted', true),
      entityType: fact('Business registration (demo document)', 'document_extracted', true),
      turnoverCrore: fact('Owner statement — voice consultation, 18 Dec 2026', 'owner_confirmed', true, 'unverified'),
      capacityKgPerDay: fact('Machinery & equipment list', 'document_extracted', true),
      premisesCount: fact('Owner statement — voice consultation, 18 Dec 2026', 'owner_confirmed', true),
      state: fact('Premises proof — lease deed', 'document_extracted', true),
      address: fact('Premises proof — lease deed', 'document_extracted', true),
      activity: fact('Owner statement — voice consultation', 'owner_confirmed', true),
      productCategory: fact('Product list declaration + deterministic classifier', 'inferred', true, 'unverified'),
      classificationConfirmed: fact('Owner confirmation, 18 Dec 2026', 'owner_confirmed', true),
      ingredients: fact('Product list declaration', 'document_extracted', true),
      importing: fact('Owner statement — voice consultation', 'owner_confirmed', true),
      exporting: fact('Owner statement — voice consultation', 'owner_confirmed', true),
      proprietaryFood: fact('Deterministic classifier from product declaration', 'inferred', false, 'unverified'),
      nonSpecifiedIngredients: fact('Deterministic classifier from ingredient list', 'inferred', false, 'unverified'),
      milling: fact('Deterministic classifier from activity', 'inferred', false, 'unverified'),
    },
  };
}

const CHECKS_OK = {
  presence: 'pass',
  legibility: 'pass',
  completeness: 'pass',
  relevance: 'pass',
  consistency: 'pass',
  authenticity: 'not_verified',
} as const;

export function makeBaseDocuments(): DocumentItem[] {
  return [
    {
      id: 'doc-id',
      name: 'Authorised Signatory ID Proof',
      category: 'identity',
      fileName: 'authorised_signatory_pan_aadhaar.pdf',
      sizeKb: 412,
      uploadedAt: '2026-12-18T10:20:00.000Z',
      state: 'validated',
      checks: { ...CHECKS_OK },
      extracted: [
        { label: 'Name', value: 'Ravi Kumar Annapurna', status: 'match' },
        { label: 'Role', value: 'Managing Director', status: 'match' },
        { label: 'Document type', value: 'PAN + Aadhaar (masked demo copy)', status: 'match' },
      ],
    },
    {
      id: 'doc-premises',
      name: 'Premises Proof — Registered Lease Deed',
      category: 'premises',
      fileName: 'lease_deed_premises.pdf',
      sizeKb: 1284,
      uploadedAt: '2026-12-18T10:24:00.000Z',
      state: 'validated',
      checks: { ...CHECKS_OK },
      extracted: [
        { label: 'Premises address', value: 'Demo Industrial Premises, Telangana.', status: 'match' },
        { label: 'Lessor', value: 'Demo Industrial Estates (fictional)', status: 'match' },
        { label: 'Lease term', value: '9 years from 01 Apr 2025 (demo)', status: 'match' },
      ],
    },
    {
      id: 'doc-product',
      name: 'Product List & Category Declaration',
      category: 'product_list',
      fileName: 'product_list_declaration.pdf',
      sizeKb: 268,
      uploadedAt: '2026-12-18T10:28:00.000Z',
      state: 'validated',
      checks: { ...CHECKS_OK },
      extracted: [
        { label: 'Products', value: 'Packaged Indian savoury snacks — namkeen, mixture and sev', status: 'match' },
        { label: 'Food category', value: '14.2.1 — Namkeen / savoury snacks (standardised)', status: 'match' },
        { label: 'Ingredients', value: 'Rice flour, gram flour, edible vegetable oil, spices, salt', status: 'match' },
      ],
    },
    {
      id: 'doc-layout',
      name: 'Processing Unit Layout Plan',
      category: 'layout_plan',
      fileName: 'processing_unit_layout.pdf',
      sizeKb: 842,
      uploadedAt: '2026-12-18T10:32:00.000Z',
      state: 'validated',
      checks: { ...CHECKS_OK },
      extracted: [
        { label: 'Unit', value: 'Demo Industrial Premises, Telangana.', status: 'match' },
        { label: 'Processing area', value: '1,850 sq ft', status: 'match' },
        { label: 'Flow', value: 'Raw material → mixing → frying → packing', status: 'match' },
      ],
    },
    {
      id: 'doc-machinery',
      name: 'Machinery & Equipment List',
      category: 'machinery',
      fileName: 'machinery_equipment_list.pdf',
      sizeKb: 356,
      uploadedAt: '2026-12-18T10:35:00.000Z',
      state: 'validated',
      checks: { ...CHECKS_OK },
      extracted: [
        { label: 'Batch fryer', value: '2 units · 120 kg/batch (demo)', status: 'match' },
        { label: 'Mixer', value: '1 unit · 150 kg/batch (demo)', status: 'match' },
        { label: 'Rated capacity', value: '300 kg/day', status: 'match' },
      ],
    },
    {
      id: 'doc-gst',
      name: 'GST Registration Certificate',
      category: 'gst',
      fileName: 'gst_registration_certificate.pdf',
      sizeKb: 524,
      uploadedAt: '2026-12-18T10:38:00.000Z',
      state: 'validated',
      checks: { ...CHECKS_OK },
      extracted: [
        { label: 'Legal name', value: 'Annapurna Foods Pvt. Ltd.', status: 'match' },
        { label: 'GSTIN', value: '36AAECA1234F1Z5 (demo)', status: 'match' },
        { label: 'Registered address', value: 'Demo Industrial Premises, Telangana.', status: 'match' },
      ],
    },
    {
      id: 'doc-water',
      name: 'Water Quality Test Report',
      category: 'water_test',
      fileName: 'water_quality_test_report.pdf',
      sizeKb: 610,
      uploadedAt: '2026-12-18T10:42:00.000Z',
      state: 'validated',
      checks: { ...CHECKS_OK },
      extracted: [
        { label: 'Sample source', value: 'Borewell — processing unit', status: 'match' },
        { label: 'Result', value: 'Potable — within IS 10500 limits (demo)', status: 'match' },
      ],
    },
  ];
}

export function makeBaseVersions(): TwinVersion[] {
  return [
    {
      version: 1,
      at: '2026-12-18T10:45:00.000Z',
      summary: 'Initial twin created from voice consultation and uploaded documents.',
      mode: 'seed',
      changes: [
        { field: 'legalName', from: '—', to: 'Annapurna Foods Pvt. Ltd.' },
        { field: 'turnoverCrore', from: '—', to: '₹1.2 crore' },
        { field: 'capacityKgPerDay', from: '—', to: '300 kg/day' },
        { field: 'productCategory', from: '—', to: 'General Manufacturing — Standardised Packaged Snacks' },
      ],
    },
  ];
}

export function makeBaseMessages(): ChatMessage[] {
  return [
    {
      id: 'msg-0',
      role: 'system',
      text: 'Demo transcription workspace. No live speech-recognition or voice provider credentials are connected, so recordings use the labelled demonstration workflow.',
      at: '2026-12-23T09:30:00.000Z',
    },
    {
      id: 'msg-1',
      role: 'niyamsetu',
      text: 'Namaste. I am NiyamSetu X. Tell me about your business in Telugu, Hindi, English, or a mix. For example: “Anna, nenu Hyderabad lo snacks manufacture chesthunna. Annual turnover one crore twenty lakhs undhi.”',
      at: '2026-12-23T09:30:05.000Z',
      language: 'en-IN',
    },
  ];
}

export function makeBaseEscalations(): Escalation[] {
  return [
    {
      id: 'ESC-2026-0102',
      caseId: 'NSX-2026-00417',
      businessName: 'Annapurna Foods Pvt. Ltd.',
      issueCategory: 'Human verification — demo',
      ruleId: 'R-FSSAI-020',
      conflict:
        'Historical example (resolved): the owner described the product as “snack” before the product list was uploaded. Classification was verified as standardised savoury snacks.',
      evidence: ['Historical voice consultation (demo)', 'Product List & Category Declaration'],
      requestedClarification: 'Confirm whether the product uses only standardised ingredients.',
      status: 'resolved',
      createdAt: '2026-12-18T09:05:00.000Z',
      assignedTo: 'Regulatory reviewer (demo)',
      notes: [
        {
          id: 'note-0',
          author: 'Regulatory reviewer (demo)',
          at: '2026-12-18T09:50:00.000Z',
          kind: 'note',
          text: 'Product list confirms standardised savoury snack category. No non-specified ingredients. Case resolved.',
        },
      ],
      dispatched: false,
    },
  ];
}

export function makeBaseActivity(): ActivityEvent[] {
  return [
    { id: 'act-1', at: '2026-12-18T10:45:00.000Z', kind: 'system', title: 'Business twin v1 created', detail: 'Initial profile built from voice consultation and seven documents.' },
    { id: 'act-2', at: '2026-12-18T10:42:00.000Z', kind: 'document', title: 'Water Quality Test Report validated', detail: 'Checks passed except independent authenticity verification (not available).' },
    { id: 'act-3', at: '2026-12-18T10:38:00.000Z', kind: 'document', title: 'GST Registration Certificate uploaded', detail: 'Legal name and address matched the business twin.' },
    { id: 'act-4', at: '2026-12-18T10:40:00.000Z', kind: 'rule', title: 'Regulatory rule executed', detail: 'R-FSSAI-001 triggered → Registration band. Ruleset fssai-general-demo@2.1.0.' },
    { id: 'act-5', at: '2026-12-18T10:30:00.000Z', kind: 'voice', title: 'Voice consultation recorded', detail: 'Telugu-English code-mixed statement. Facts extracted: manufacturing, Telangana, snacks, ₹1.2 crore.' },
    { id: 'act-6', at: '2026-12-18T09:50:00.000Z', kind: 'escalation', title: 'Escalation ESC-2026-0102 resolved', detail: 'Historical classification query closed by reviewer.' },
    { id: 'act-7', at: '2026-12-18T10:44:00.000Z', kind: 'fact', title: 'Business fact confirmed', detail: 'Annual turnover ₹1.2 crore confirmed by owner (voice).' },
  ];
}

export function makeBaseNotifications(): NotificationItem[] {
  return [
    {
      id: 'ntf-1',
      title: 'Evaluation complete',
      body: 'Candidate pathway: Registration (Form A). Two requirements are pending application preparation.',
      at: '2026-12-18T10:45:00.000Z',
      read: false,
      href: '/app/regulatory',
      tone: 'info',
    },
    {
      id: 'ntf-2',
      title: 'Authenticity not independently verified',
      body: 'Uploaded documents passed consistency checks. NiyamSetu X does not verify government-issued documents with the issuer.',
      at: '2026-12-18T10:42:00.000Z',
      read: true,
      href: '/app/documents',
      tone: 'warn',
    },
  ];
}

export function makeBaseAudit(): AuditEntry[] {
  return [
    { id: 'aud-1', at: '2026-12-18T10:45:00.000Z', actor: 'System', action: 'TWIN_CREATED', detail: 'Business twin v1 for case NSX-2026-00417.' },
    { id: 'aud-2', at: '2026-12-18T10:45:00.000Z', actor: 'Rule engine', action: 'EVALUATE', detail: 'Ruleset fssai-general-demo@2.1.0, deterministic.' },
    { id: 'aud-3', at: '2026-12-18T10:42:00.000Z', actor: 'Document pipeline', action: 'DOCUMENT_VALIDATED', detail: 'Water Quality Test Report — checks passed, authenticity not verified.' },
  ];
}

export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: 's1',
    code: 'S1',
    title: 'Changed business facts',
    description: 'Increase annual turnover from ₹1.2 crore to ₹2.0 crore. Category stays general manufacturing.',
    expected: 'Registration → State Licence (Form B), with layout plan and machinery list confirmed required.',
    kind: 'mandatory',
  },
  {
    id: 's2',
    code: 'S2',
    title: 'Missing documents',
    description: 'Remove the processing-unit layout plan and the machinery/equipment details.',
    expected: 'Missing documents detected: layout plan and machinery list. Pathway unchanged.',
    kind: 'mandatory',
  },
  {
    id: 's3',
    code: 'S3',
    title: 'Ambiguous eligibility',
    description: 'Add an ingredient with no confirmed standardised classification: “Moringa leaf protein isolate”.',
    expected: 'Classification marked unresolved, owner clarification requested, final determination held.',
    kind: 'mandatory',
  },
  {
    id: 's4',
    code: 'S4',
    title: 'Unmet prerequisite',
    description: 'Model a non-specified food product with no separate product approval on record.',
    expected: 'Central Licence category; separate product approval shown as an unmet prerequisite.',
    kind: 'mandatory',
  },
  {
    id: 's5',
    code: 'S5',
    title: 'Human escalation',
    description: 'Premises documents show conflicting addresses. No address is chosen automatically.',
    expected: 'Premises requirement unresolved; escalation created for human review.',
    kind: 'mandatory',
  },
  {
    id: 'b1',
    code: 'B1',
    title: 'Superseded regulatory source',
    description: 'Compare the 2020 circular with the 2023 notification in the Research Lab.',
    expected: 'Superseded source flagged; three licensing-band rules identified as affected.',
    kind: 'bonus',
  },
  {
    id: 'b2',
    code: 'B2',
    title: 'Cross-document legal-name inconsistency',
    description: 'GST certificate shows “Annapurna Snacks Pvt Ltd” while the twin says “Annapurna Foods Pvt. Ltd.”.',
    expected: 'Consistency check fails on the GST certificate; escalation created.',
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
    name: 'Ravi Kumar Annapurna',
    email: 'ravi@annapurnafoods.demo',
    role: 'Managing Director',
    workspaceName: 'Annapurna Foods — Regulatory Workspace',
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
