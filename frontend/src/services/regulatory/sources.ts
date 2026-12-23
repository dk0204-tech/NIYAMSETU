import type { RegulatorySource, RuleRegistryEntry } from '@/types';

/**
 * Synthetic demonstration corpus. Titles and structures mirror how FSSAI
 * instruments are organised, but every extract, date and hash here is demo
 * data for NiyamSetu X. This is not an official FSSAI service.
 */
export const SOURCES: RegulatorySource[] = [
  {
    id: 'src-licensing',
    title: 'FSS (Licensing and Registration of Food Businesses) Regulations, 2011 — Schedule 4 (Consolidated Demo Edition)',
    authority: 'Food Safety and Standards Authority of India (FSSAI)',
    version: '2.1-demo',
    publishedAt: '2024-03-18',
    effectiveAt: '2024-04-01',
    status: 'active',
    contentHash: 'sha256:9c41e7b2a0d5f8831c6e0a4f7b2d9e35a6c1f8d04b7e2a9c3d5f1608a4b7c2e9',
    url: 'https://www.fssai.gov.in/ (demo reference only)',
    clauses: [
      {
        id: '4.1',
        page: 'p. 42',
        heading: 'Turnover bands — general manufacturing',
        text:
          'A food business operator engaged in general manufacturing shall be eligible for Registration where annual turnover does not exceed rupees one crore and fifty lakh; for a State Licence where annual turnover exceeds rupees one crore and fifty lakh but does not exceed rupees fifty crore; and for a Central Licence where annual turnover exceeds rupees fifty crore.',
        conditions: ['General manufacturing category', 'Turnover measured on preceding financial year'],
        candidateClassification: 'General Manufacturing',
      },
      {
        id: '4.2',
        page: 'p. 43',
        heading: 'Special categories requiring Central Licence',
        text:
          'Proprietary food, food containing non-specified ingredients, and food imported into India shall be licensed by the Central Licensing Authority, irrespective of turnover.',
        conditions: ['Proprietary food = yes', 'Non-specified ingredient = yes', 'Importing = yes'],
        candidateClassification: 'Central Licence category',
      },
      {
        id: '4.3',
        page: 'p. 44',
        heading: 'Non-specified food — prior product approval',
        text:
          'Food containing an ingredient that is not specified in the food products standards shall not be manufactured or sold without prior approval of the Authority for that product.',
        conditions: ['Non-specified ingredient present', 'Separate product approval evidenced'],
        candidateClassification: 'Unmet prerequisite',
      },
      {
        id: '4.4',
        page: 'p. 46',
        heading: 'Premises, layout and equipment',
        text:
          'An application for a licence shall be accompanied by a layout plan of the processing unit and a list of machinery and equipment. A unit with a production capacity above one hundred kilograms per day shall furnish these particulars even where it is eligible for Registration.',
        conditions: ['Production capacity > 100 kg/day', 'Licence pathway (State or Central)'],
        candidateClassification: 'Documentary requirement',
      },
      {
        id: '4.5',
        page: 'p. 47',
        heading: 'Premises proof and identity',
        text:
          'The applicant shall submit proof of possession of the premises and identity proof of the authorised signatory. The address on the premises proof shall be consistent with the address declared in the application.',
        conditions: ['Premises proof present', 'Address consistent with declaration'],
        candidateClassification: 'Documentary requirement',
      },
    ],
    diff: {
      added: [
        'Clause 4.3: prior product approval made an explicit prerequisite for non-specified ingredients.',
        'Clause 4.4: layout plan and machinery list required above 100 kg/day even for Registration.',
      ],
      modified: [
        'Clause 4.1: Registration ceiling raised to ₹1.5 crore; State ceiling set at ₹50 crore.',
        'Clause 4.2: proprietary food added to the Central Licence list.',
      ],
      superseded: ['Earlier turnover ceilings of ₹12 lakh (Registration) and ₹20 crore (State) are superseded.'],
      affectedRules: ['R-FSSAI-001', 'R-FSSAI-002', 'R-FSSAI-003', 'R-FSSAI-011'],
    },
  },
  {
    id: 'src-amendment-2023',
    title: 'FSSAI Notification — Revised Turnover Thresholds for General Manufacturing (Demo)',
    authority: 'Food Safety and Standards Authority of India (FSSAI)',
    version: '1.0-demo',
    publishedAt: '2023-11-02',
    effectiveAt: '2023-12-01',
    status: 'active',
    contentHash: 'sha256:4b8d02f6e1a97c35d0f4b7e2a9c3d5f1608a4b7c2e9d1f3a6c8e0b2d4f6a8c1e',
    url: 'https://www.fssai.gov.in/ (demo reference only)',
    clauses: [
      {
        id: '1',
        page: 'p. 1',
        heading: 'Revised bands',
        text:
          'For general manufacturing, the revised annual turnover bands are: up to ₹1.5 crore — Registration; above ₹1.5 crore up to ₹50 crore — State Licence; above ₹50 crore — Central Licence. These bands do not apply to special categories.',
        conditions: ['General manufacturing only'],
        candidateClassification: 'General Manufacturing',
      },
    ],
  },
  {
    id: 'src-old-circular',
    title: 'FSSAI Licensing Thresholds — Circular (Superseded Demo Edition)',
    authority: 'Food Safety and Standards Authority of India (FSSAI)',
    version: '1.0-demo',
    publishedAt: '2020-06-15',
    effectiveAt: '2020-07-01',
    status: 'superseded',
    supersededBy: 'src-amendment-2023',
    contentHash: 'sha256:1f7a9c3e5b2d8f604a1c6e9b3d7f2058c4e8a1b6d9f3c7e0a2b5d8f1c4e7a9b',
    url: 'https://www.fssai.gov.in/ (demo reference only)',
    clauses: [
      {
        id: '2',
        page: 'p. 2',
        heading: 'Earlier turnover ceilings (superseded)',
        text:
          'Registration up to ₹12 lakh; State Licence above ₹12 lakh up to ₹20 crore; Central Licence above ₹20 crore. This circular is superseded by the 2023 notification for general manufacturing.',
        conditions: ['Superseded — retained for audit only'],
        candidateClassification: 'General Manufacturing (historical)',
      },
    ],
    diff: {
      added: ['Clause 4.3 product-approval prerequisite.', 'Clause 4.4 layout plan threshold.'],
      modified: [
        'Registration ceiling: ₹12 lakh (old circular) → ₹1.5 crore (Notification 2023).',
        'State ceiling: ₹20 crore → ₹50 crore.',
      ],
      superseded: [
        'Old circular clause 2 superseded in full by Notification 2023, clause 1.',
        'Turnover interpretation for general manufacturing only; special categories excluded.',
      ],
      affectedRules: ['R-FSSAI-001', 'R-FSSAI-002', 'R-FSSAI-003'],
    },
  },
  {
    id: 'src-product-approval',
    title: 'FSSAI Procedure for Approval of Non-Specified Food and Food Ingredients (Demo)',
    authority: 'Food Safety and Standards Authority of India (FSSAI)',
    version: '1.2-demo',
    publishedAt: '2023-08-21',
    effectiveAt: '2023-09-01',
    status: 'active',
    contentHash: 'sha256:7d2e4b9a1c6f3e805b2d7f1a4c9e6b3d8f2a5c7e1b4d6f9a3c8e0b2d5f7a1c4',
    url: 'https://www.fssai.gov.in/ (demo reference only)',
    clauses: [
      {
        id: '3.1',
        page: 'p. 6',
        heading: 'Approval before manufacture',
        text:
          'A food business operator using a non-specified ingredient shall obtain separate product approval before applying for a Central Licence for that product. Absence of approval is an unmet prerequisite, not a documentary shortfall.',
        conditions: ['Non-specified ingredient', 'No product approval on record'],
        candidateClassification: 'Unmet prerequisite',
      },
    ],
  },
  {
    id: 'src-layout',
    title: 'FSSAI Guidance Note — Layout Plan and Machinery Details for Licensing (Demo)',
    authority: 'Food Safety and Standards Authority of India (FSSAI)',
    version: '1.0-demo',
    publishedAt: '2023-04-10',
    effectiveAt: '2023-05-01',
    status: 'active',
    contentHash: 'sha256:5c8e2a6d1f9b4e703a6d2f9c1b5e8a4d7f3c6e0b2a9d5f1c8e4b7a0d3f6c9e2',
    url: 'https://www.fssai.gov.in/ (demo reference only)',
    clauses: [
      {
        id: '2.2',
        page: 'p. 3',
        heading: 'Contents of a layout plan',
        text:
          'The layout plan shall show the processing area, storage, washing and sanitary facilities and the flow of raw material to finished product. Machinery and equipment details shall list each processing unit with capacity.',
        conditions: ['Specific to processing units with manufacture'],
        candidateClassification: 'Documentary requirement',
      },
    ],
  },
  {
    id: 'src-proprietary',
    title: 'FSSAI Proprietary Food Provisions — Central Licence Requirement (Demo)',
    authority: 'Food Safety and Standards Authority of India (FSSAI)',
    version: '1.1-demo',
    publishedAt: '2023-06-12',
    effectiveAt: '2023-07-01',
    status: 'active',
    contentHash: 'sha256:2a9d5f1c8e4b7a0d3f6c9e2b5d8a4c7f1e3b6d0a9c2f5e8b4d7a0c3f6e9b2d',
    url: 'https://www.fssai.gov.in/ (demo reference only)',
    clauses: [
      {
        id: '1.4',
        page: 'p. 4',
        heading: 'Proprietary food — Central Licence',
        text:
          'A proprietary food product which is not a standardised food shall be manufactured only under a Central Licence, and the application shall include the declaration of the proprietary product formulation.',
        conditions: ['Proprietary food = yes'],
        candidateClassification: 'Central Licence category',
      },
    ],
  },
];

export const SOURCE_MAP: Record<string, RegulatorySource> = Object.fromEntries(
  SOURCES.map((s) => [s.id, s]),
);

export const RULE_REGISTRY: RuleRegistryEntry[] = [
  {
    ruleId: 'R-FSSAI-001',
    title: 'General manufacturing — Registration threshold',
    category: 'Licensing band',
    version: '2.1.0',
    effectiveAt: '2024-04-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-amendment-2023',
    clause: 'cl. 1',
    tests: [
      { id: 'T-001', name: '₹1.2 cr general manufacturing → Registration', expectation: 'Registration', result: 'pass' },
      { id: 'T-002', name: '₹2.0 cr general manufacturing → not Registration', expectation: 'Not triggered', result: 'pass' },
      { id: 'T-003', name: 'Boundary ₹1.5 cr → Registration', expectation: 'Registration', result: 'pass' },
    ],
  },
  {
    ruleId: 'R-FSSAI-002',
    title: 'General manufacturing — State licence band',
    category: 'Licensing band',
    version: '2.1.0',
    effectiveAt: '2024-04-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-amendment-2023',
    clause: 'cl. 1',
    tests: [
      { id: 'T-011', name: '₹2.0 cr general manufacturing → State Licence', expectation: 'State Licence', result: 'pass' },
      { id: 'T-012', name: '₹50.01 cr → Central Licence', expectation: 'Not triggered', result: 'pass' },
      { id: 'T-013', name: '₹1.2 cr → not State Licence', expectation: 'Not triggered', result: 'pass' },
    ],
  },
  {
    ruleId: 'R-FSSAI-003',
    title: 'General manufacturing — Central licence band',
    category: 'Licensing band',
    version: '2.1.0',
    effectiveAt: '2024-04-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-amendment-2023',
    clause: 'cl. 1',
    tests: [
      { id: 'T-021', name: '₹60 cr → Central Licence', expectation: 'Central Licence', result: 'pass' },
      { id: 'T-022', name: '₹50 cr boundary → State Licence', expectation: 'Not triggered', result: 'pass' },
    ],
  },
  {
    ruleId: 'R-FSSAI-010',
    title: 'Proprietary food — Central licence',
    category: 'Special category',
    version: '1.1.0',
    effectiveAt: '2023-07-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-proprietary',
    clause: 'cl. 1.4',
    tests: [
      { id: 'T-031', name: 'Proprietary food at ₹1.2 cr → Central Licence', expectation: 'Central Licence', result: 'pass' },
      { id: 'T-032', name: 'Standardised food → not triggered', expectation: 'Not triggered', result: 'pass' },
    ],
  },
  {
    ruleId: 'R-FSSAI-011',
    title: 'Non-specified ingredient — Central licence and product approval',
    category: 'Special category',
    version: '1.2.0',
    effectiveAt: '2023-09-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-product-approval',
    clause: 'cl. 3.1',
    tests: [
      { id: 'T-041', name: 'Non-specified ingredient without approval → unmet prerequisite', expectation: 'Central Licence + unmet', result: 'pass' },
      { id: 'T-042', name: 'Non-specified ingredient with approval → met', expectation: 'Central Licence + met', result: 'pass' },
    ],
  },
  {
    ruleId: 'R-FSSAI-012',
    title: 'Import activity — Central licence',
    category: 'Special category',
    version: '2.1.0',
    effectiveAt: '2024-04-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-licensing',
    clause: 'cl. 4.2',
    tests: [{ id: 'T-051', name: 'Importing = yes → Central Licence', expectation: 'Central Licence', result: 'pass' }],
  },
  {
    ruleId: 'R-FSSAI-013',
    title: 'Grain / cereal / pulse milling — minimum State licence',
    category: 'Special category',
    version: '2.1.0',
    effectiveAt: '2024-04-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-licensing',
    clause: 'cl. 4.2',
    tests: [{ id: 'T-061', name: 'Milling at ₹1.0 cr → State Licence', expectation: 'State Licence', result: 'pass' }],
  },
  {
    ruleId: 'R-FSSAI-014',
    title: 'Multiple premises — separate licence per premises',
    category: 'Operational',
    version: '1.0.0',
    effectiveAt: '2024-04-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-licensing',
    clause: 'cl. 4.4',
    tests: [{ id: 'T-071', name: 'Two premises → requirement added, pathway unchanged', expectation: 'Requirement added', result: 'pass' }],
  },
  {
    ruleId: 'R-FSSAI-020',
    title: 'Unresolved product classification — hold final determination',
    category: 'Uncertainty',
    version: '1.0.0',
    effectiveAt: '2024-04-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-licensing',
    clause: 'cl. 4.2',
    tests: [{ id: 'T-081', name: 'Unresolved ingredient → needs clarification', expectation: 'Needs clarification', result: 'pass' }],
  },
  {
    ruleId: 'R-FSSAI-030',
    title: 'Layout plan and machinery list above 100 kg/day',
    category: 'Documentary',
    version: '1.0.0',
    effectiveAt: '2023-05-01',
    approval: 'active',
    testStatus: 'passed',
    sourceId: 'src-licensing',
    clause: 'cl. 4.4',
    tests: [{ id: 'T-091', name: '300 kg/day → layout + machinery required', expectation: 'Requirement applicable', result: 'pass' }],
  },
  {
    ruleId: 'R-FSSAI-031',
    title: 'Candidate rule — packaged snack limitation of trans fat (pending review)',
    category: 'Product standard',
    version: '0.1.0-draft',
    effectiveAt: '2026-01-01',
    approval: 'pending_review',
    testStatus: 'not_run',
    sourceId: 'src-licensing',
    clause: 'cl. 4.1',
    tests: [
      { id: 'T-101', name: 'Snack products → trans fat declaration required', expectation: 'Requirement applicable', result: 'not_run' },
      { id: 'T-102', name: 'Non-snack products → not applicable', expectation: 'Not triggered', result: 'not_run' },
    ],
  },
];

export const RULESET_VERSION = 'fssai-general-demo@2.1.0';
