import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActivityEvent,
  AuditEntry,
  BusinessProfile,
  ChatMessage,
  DocCategory,
  DocumentItem,
  Escalation,
  EscalationStatus,
  NotificationItem,
  RegulatorySource,
  RuleRegistryEntry,
  ScenarioId,
  TwinVersion,
} from '@/types';
import {
  NOW,
  SCENARIOS,
  makeBaseActivity,
  makeBaseAudit,
  makeBaseDocuments,
  makeBaseEscalations,
  makeBaseMessages,
  makeBaseNotifications,
  makeBaseProfile,
  makeBaseRegistry,
  makeBaseSettings,
  makeBaseSources,
  makeBaseVersions,
  type SettingsState,
} from '@/services/api/seed';

export interface NewDocumentInput {
  name: string;
  category: DocCategory;
  fileName: string;
  sizeKb: number;
}

interface AppState {
  caseId: string;
  businessId: string;
  profile: BusinessProfile;
  twinVersion: number;
  versions: TwinVersion[];
  documents: DocumentItem[];
  messages: ChatMessage[];
  escalations: Escalation[];
  activity: ActivityEvent[];
  audit: AuditEntry[];
  notifications: NotificationItem[];
  settings: SettingsState;
  scenariosApplied: ScenarioId[];
  activeScenario: ScenarioId | null;
  sources: RegulatorySource[];
  registry: RuleRegistryEntry[];
  ruleApprovals: Record<string, RuleRegistryEntry['approval']>;
  reportHistory: { id: string; kind: string; at: string; title: string }[];

  resetDemo: () => void;
  startNewCase: (businessName: string, state: string) => void;
  applyScenario: (id: ScenarioId) => void;
  commitProfile: (patch: Partial<BusinessProfile>, summary: string) => void;
  addDocument: (input: NewDocumentInput) => string;
  removeDocument: (id: string) => void;
  revalidateDocument: (id: string) => void;
  addEscalation: (input: {
    issueCategory: string;
    ruleId: string;
    scenario?: string;
    conflict: string;
    evidence: string[];
    requestedClarification: string;
  }) => string;
  updateEscalation: (id: string, patch: Partial<Escalation>, note?: { author: string; text: string; kind?: 'note' | 'status' }) => void;
  addMessage: (msg: Omit<ChatMessage, 'id' | 'at'> & { id?: string; at?: string }) => string;
  confirmCandidate: (messageId: string, index: number, accept: boolean) => void;
  confirmCandidates: (messageId: string, accept: boolean[]) => Partial<BusinessProfile>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<SettingsState>) => void;
  setRuleApproval: (ruleId: string, approval: RuleRegistryEntry['approval']) => void;
  logActivity: (kind: ActivityEvent['kind'], title: string, detail: string) => void;
  logAudit: (action: string, detail: string, actor?: string) => void;
  addReport: (kind: string, title: string) => void;
  clearScenarioBadge: () => void;
}

function baseSlice() {
  const profile = makeBaseProfile();
  const documents = makeBaseDocuments();
  return {
    caseId: 'NSX-2026-00417',
    businessId: 'BIZ-ANP-001',
    profile,
    twinVersion: 1,
    versions: makeBaseVersions(),
    documents,
    messages: makeBaseMessages(),
    escalations: makeBaseEscalations(),
    activity: makeBaseActivity(),
    audit: makeBaseAudit(),
    notifications: makeBaseNotifications(),
    settings: makeBaseSettings(),
    scenariosApplied: [] as ScenarioId[],
    activeScenario: null as ScenarioId | null,
    sources: makeBaseSources(),
    registry: makeBaseRegistry(),
    ruleApprovals: {} as Record<string, RuleRegistryEntry['approval']>,
    reportHistory: [] as AppState['reportHistory'],
  };
}

let docSeq = 0;

function extractionFor(category: DocCategory, profile: BusinessProfile) {
  switch (category) {
    case 'layout_plan':
      return [
        { label: 'Unit address', value: profile.address, status: 'match' as const },
        { label: 'Processing area', value: '1,600 sq ft (extracted)', status: 'match' as const },
        { label: 'Flow', value: 'Raw material → frying → packing', status: 'match' as const },
      ];
    case 'machinery':
      return [
        { label: 'Rated capacity', value: `${profile.capacityKgPerDay} kg/day`, status: 'match' as const },
        { label: 'Equipment', value: 'Fryer, mixer, pouch sealing line (extracted)', status: 'match' as const },
      ];
    case 'premises':
      return [{ label: 'Premises address', value: profile.address, status: 'match' as const }];
    case 'identity':
      return [{ label: 'Name', value: 'Ravi Kumar Annapurna', status: 'match' as const }];
    case 'gst':
      return [
        { label: 'Legal name', value: profile.legalName, status: 'match' as const },
        { label: 'Registered address', value: profile.address, status: 'match' as const },
      ];
    case 'product_list':
      return [
        { label: 'Products', value: profile.products.join('; '), status: 'match' as const },
        { label: 'Food category', value: profile.productCategory, status: 'match' as const },
      ];
    case 'water_test':
      return [{ label: 'Result', value: 'Potable — within IS 10500 limits (extracted demo)', status: 'match' as const }];
    case 'product_approval':
      return [{ label: 'Product approval reference', value: 'Approval ref. not provided (demo)', status: 'unconfirmed' as const }];
    default:
      return [{ label: 'Extracted text', value: 'No structured fields detected in this demo document.', status: 'unconfirmed' as const }];
  }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...baseSlice(),

      resetDemo: () => set({ ...baseSlice() }),

      startNewCase: (businessName, state) => {
        const base = baseSlice();
        const at = new Date().toISOString();
        const num = String(418 + Math.floor(Math.random() * 80));
        base.caseId = `NSX-2026-00${num}`;
        base.businessId = `BIZ-NEW-${num}`;
        base.profile = {
          ...base.profile,
          legalName: businessName,
          state,
          address: `Demo Industrial Premises, ${state}.`,
          operatingStates: [state],
          products: ['Packaged Indian savoury snacks — namkeen'],
        };
        base.documents = [];
        const clearedChecks = {
          presence: 'pending' as const,
          legibility: 'pending' as const,
          completeness: 'pending' as const,
          relevance: 'pending' as const,
          consistency: 'pending' as const,
          authenticity: 'not_verified' as const,
        };
        base.activity = [
          { id: `act-new-${at}`, at, kind: 'system', title: 'New case created', detail: `${businessName} · ${state}. Documents start empty; upload documents to continue.` },
        ];
        base.audit = [
          { id: `aud-new-${at}`, at, actor: 'Owner', action: 'CASE_CREATED', detail: `${base.caseId} — ${businessName}` },
        ];
        base.notifications = [];
        base.escalations = [];
        base.messages = makeBaseMessages();
        base.versions = [
          {
            version: 1,
            at,
            summary: 'Twin created for new case.',
            mode: 'seed',
            changes: [{ field: 'legalName', from: '—', to: businessName }],
          },
        ];
        void clearedChecks;
        set(base);
      },

      applyScenario: (id) => {
        const base = baseSlice();
        const at = new Date().toISOString();
        const scenario = SCENARIOS.find((s) => s.id === id);

        if (id === 's1') {
          base.profile = {
            ...base.profile,
            turnoverCrore: 2.0,
            facts: {
              ...base.profile.facts,
              turnoverCrore: {
                source: `Scenario S1 — owner update (${at.slice(0, 10)})`,
                provenance: 'owner_confirmed',
                confirmed: true,
                verified: 'verified',
                updatedAt: at,
              },
            },
          };
          base.twinVersion = 2;
          base.versions = [
            ...base.versions,
            {
              version: 2,
              at,
              summary: 'Turnover increased to ₹2.0 crore. Category unchanged (general manufacturing).',
              mode: 'commit',
              changes: [{ field: 'turnoverCrore', from: '₹1.2 crore', to: '₹2.0 crore' }],
            },
          ];
          base.activity = [
            { id: `act-${at}`, at, kind: 'fact', title: 'Business fact updated — turnover', detail: '₹1.2 crore → ₹2.0 crore (confirmed update). Re-evaluation triggered.' },
            ...base.activity,
          ];
          base.audit = [
            { id: `aud-s1-${at}`, at, actor: 'Demo scenario S1', action: 'FACT_UPDATED', detail: 'turnoverCrore 1.2 → 2.0, confirmed by owner.' },
            ...base.audit,
          ];
        }

        if (id === 's2') {
          base.documents = base.documents.filter((d) => d.category !== 'layout_plan' && d.category !== 'machinery');
          base.activity = [
            { id: `act-s2-${at}`, at, kind: 'document', title: 'Documents removed — layout plan and machinery list', detail: 'Both documents removed for demonstration. Re-evaluation detects two missing documents.' },
            ...base.activity,
          ];
          base.audit = [
            { id: `aud-s2-${at}`, at, actor: 'Demo scenario S2', action: 'DOCUMENT_REMOVED', detail: 'processing_unit_layout.pdf, machinery_equipment_list.pdf' },
            ...base.audit,
          ];
        }

        if (id === 's3') {
          base.profile = {
            ...base.profile,
            classificationConfirmed: false,
            productClassification: 'Unresolved — requires clarification',
            ingredients: [
              ...base.profile.ingredients,
              { name: 'Moringa leaf protein isolate (demo)', classification: 'unresolved', note: 'No confirmed entry in standardised food categories (demo).' },
            ],
            facts: {
              ...base.profile.facts,
              classificationConfirmed: {
                source: `Scenario S3 — new ingredient declaration (${at.slice(0, 10)})`,
                provenance: 'owner_confirmed',
                confirmed: false,
                verified: 'conflict',
                updatedAt: at,
              },
              ingredients: {
                source: 'New ingredient declaration (demo)',
                provenance: 'owner_confirmed',
                confirmed: true,
                verified: 'unverified',
                updatedAt: at,
              },
            },
          };
          base.messages = [
            ...base.messages,
            {
              id: `msg-s3-owner-${at}`,
              role: 'owner',
              text: 'We want to add moringa leaf protein isolate to one snack variant.',
              at,
              language: 'en-IN',
              demo: true,
              factCandidates: [
                { label: 'Ingredient', value: 'Moringa leaf protein isolate (demo)', field: 'ingredients', status: 'pending' },
              ],
            },
            {
              id: `msg-s3-ai-${at}`,
              role: 'niyamsetu',
              text: 'I have recorded the new ingredient. Its classification is not confirmed in the approved standards, so I cannot issue a final pathway. Please confirm: is this ingredient listed in the Food Products Standards, or does it have separate product approval?',
              at,
              language: 'en-IN',
            },
          ];
          const esc = get().addEscalationTo(base, {
            issueCategory: 'Ambiguous product classification',
            ruleId: 'R-FSSAI-020',
            scenario: 'S3',
            conflict: 'New ingredient “Moringa leaf protein isolate (demo)” has no confirmed classification in the approved standards. Eligibility band cannot be finalised.',
            evidence: ['Ingredient declaration (owner, demo)', 'R-FSSAI-020 — unresolved classification rule', 'Source: src-licensing cl. 4.2'],
            requestedClarification: 'Confirm whether the ingredient is standardised or whether separate product approval has been obtained.',
          });
          base.escalations = [esc, ...base.escalations];
          base.activity = [
            { id: `act-s3-${at}`, at, kind: 'rule', title: 'Classification unresolved', detail: 'R-FSSAI-020 raised. Clarification requested from owner and escalation created.' },
            ...base.activity,
          ];
          base.audit = [
            { id: `aud-s3-${at}`, at, actor: 'Demo scenario S3', action: 'CLASSIFICATION_UNRESOLVED', detail: 'Ingredient "Moringa leaf protein isolate" added with unresolved classification.' },
            ...base.audit,
          ];
        }

        if (id === 's4') {
          base.profile = {
            ...base.profile,
            proprietaryFood: true,
            nonSpecifiedIngredients: true,
            hasProductApproval: false,
            productClassification: 'Proprietary / non-specified food (demo)',
            classificationConfirmed: true,
            ingredients: [
              ...base.profile.ingredients,
              { name: 'Non-specified botanical extract (demo)', classification: 'non_specified', note: 'Not listed in the food products standards.' },
            ],
            facts: {
              ...base.profile.facts,
              proprietaryFood: {
                source: 'Scenario S4 — product formulation review (demo)',
                provenance: 'owner_confirmed',
                confirmed: true,
                verified: 'verified',
                updatedAt: at,
              },
              nonSpecifiedIngredients: {
                source: 'Scenario S4 — ingredient review (demo)',
                provenance: 'owner_confirmed',
                confirmed: true,
                verified: 'verified',
                updatedAt: at,
              },
              hasProductApproval: {
                source: 'Scenario S4 — no approval on record',
                provenance: 'system',
                confirmed: true,
                verified: 'verified',
                updatedAt: at,
              },
            },
          };
          const esc = get().addEscalationTo(base, {
            issueCategory: 'Unmet prerequisite — product approval',
            ruleId: 'R-FSSAI-011',
            scenario: 'S4',
            conflict: 'Product contains a non-specified ingredient and requires a Central Licence. No separate product approval is evidenced.',
            evidence: ['Ingredient declaration (demo)', 'R-FSSAI-011 — non-specified ingredient rule', 'Source: src-product-approval cl. 3.1'],
            requestedClarification: 'Provide the product approval reference or confirm that approval has not been sought.',
          });
          base.escalations = [esc, ...base.escalations];
          base.activity = [
            { id: `act-s4-${at}`, at, kind: 'rule', title: 'Unmet prerequisite identified', detail: 'R-FSSAI-011 triggered → Central Licence. Product approval is missing before application.' },
            ...base.activity,
          ];
          base.audit = [
            { id: `aud-s4-${at}`, at, actor: 'Demo scenario S4', action: 'PREREQUISITE_UNMET', detail: 'Non-specified ingredient without product approval; Central Licence.' },
            ...base.audit,
          ];
        }

        if (id === 's5') {
          base.documents = [
            ...base.documents.map((d) =>
              d.category === 'premises'
                ? {
                    ...d,
                    state: 'needs_review' as const,
                    checks: { ...d.checks, consistency: 'fail' as const },
                    extracted: [
                      { label: 'Premises address', value: 'Plot 42, Gachibowli, Telangana. (demo)', status: 'mismatch' as const },
                      { label: 'Lessor', value: 'Demo Industrial Estates (fictional)', status: 'match' as const },
                      { label: 'Lease term', value: '9 years from 01 Apr 2025 (demo)', status: 'match' as const },
                    ],
                    note: 'Extracted address does not match the business twin address.',
                  }
                : d,
            ),
            {
              id: 'doc-premises-utility',
              name: 'Electricity Bill — Processing Unit',
              category: 'premises',
              fileName: 'electricity_bill_unit.pdf',
              sizeKb: 198,
              uploadedAt: at,
              state: 'needs_review',
              checks: { presence: 'pass', legibility: 'pass', completeness: 'pass', relevance: 'pass', consistency: 'fail', authenticity: 'not_verified' },
              extracted: [
                { label: 'Service address', value: 'Survey 18, Medchal, Telangana. (demo)', status: 'mismatch' },
                { label: 'Connection type', value: 'Commercial (demo)', status: 'match' },
              ],
              note: 'Second premises document shows a third, different address.',
            },
          ];
          const esc = get().addEscalationTo(base, {
            issueCategory: 'Conflicting premises addresses',
            ruleId: 'R-FSSAI-020',
            scenario: 'S5',
            conflict:
              'Business twin address: “Demo Industrial Premises, Telangana.” Lease deed shows “Plot 42, Gachibowli, Telangana.” Electricity bill shows “Survey 18, Medchal, Telangana.” No address is chosen automatically.',
            evidence: ['Registered Lease Deed (uploaded)', 'Electricity Bill — Processing Unit (uploaded)', 'Source: src-licensing cl. 4.5 — address consistency'],
            requestedClarification: 'Confirm the legally correct premises address and upload a matching premises proof.',
          });
          base.escalations = [esc, ...base.escalations];
          base.activity = [
            { id: `act-s5-${at}`, at, kind: 'escalation', title: 'Escalation created — conflicting premises addresses', detail: 'Three different addresses found across the twin and two premises documents. Human review requested.' },
            ...base.activity,
          ];
          base.audit = [
            { id: `aud-s5-${at}`, at, actor: 'Demo scenario S5', action: 'ESCALATION_CREATED', detail: 'Premises address conflict; no unsupported address selected.' },
            ...base.audit,
          ];
        }

        if (id === 'b1') {
          base.notifications = [
            {
              id: 'ntf-b1',
              title: 'Superseded regulatory source detected',
              body: 'The 2020 thresholds circular is superseded by the 2023 notification. Rules R-FSSAI-001, 002 and 003 are affected.',
              at,
              read: false,
              href: '/app/research-lab',
              tone: 'warn',
            },
            ...base.notifications,
          ];
          base.activity = [
            { id: `act-b1-${at}`, at, kind: 'rule', title: 'Superseded source detected', detail: 'src-old-circular v1.0 superseded by src-amendment-2023. 3 rules flagged for impact review.' },
            ...base.activity,
          ];
          base.audit = [
            { id: `aud-b1-${at}`, at, actor: 'Source monitor (demo)', action: 'SOURCE_SUPERSEDED', detail: 'src-old-circular → supersededBy src-amendment-2023.' },
            ...base.audit,
          ];
        }

        if (id === 'b2') {
          base.documents = base.documents.map((d) =>
            d.category === 'gst'
              ? {
                  ...d,
                  state: 'needs_review' as const,
                  checks: { ...d.checks, consistency: 'fail' as const },
                  extracted: [
                    { label: 'Legal name', value: 'Annapurna Snacks Pvt Ltd (demo)', status: 'mismatch' as const },
                    { label: 'GSTIN', value: '36AAECA1234F1Z5 (demo)', status: 'match' as const },
                    { label: 'Registered address', value: 'Demo Industrial Premises, Telangana.', status: 'match' as const },
                  ],
                  note: 'Legal name on the GST certificate differs from the business twin.',
                }
              : d,
          );
          const esc = get().addEscalationTo(base, {
            issueCategory: 'Cross-document legal-name inconsistency',
            ruleId: 'R-FSSAI-020',
            scenario: 'B2',
            conflict: 'Business twin legal name “Annapurna Foods Pvt. Ltd.” differs from GST certificate “Annapurna Snacks Pvt Ltd (demo)”.',
            evidence: ['GST Registration Certificate (uploaded)', 'Business registration record (demo)', 'Source: src-licensing cl. 4.5'],
            requestedClarification: 'Confirm which legal name is correct and upload the matching registration certificate.',
          });
          base.escalations = [esc, ...base.escalations];
          base.activity = [
            { id: `act-b2-${at}`, at, kind: 'document', title: 'Cross-document inconsistency detected', detail: 'GST certificate legal name differs from the business twin. Escalation created.' },
            ...base.activity,
          ];
          base.audit = [
            { id: `aud-b2-${at}`, at, actor: 'Demo scenario B2', action: 'DOCUMENT_INCONSISTENT', detail: 'doc-gst legal name mismatch.' },
            ...base.audit,
          ];
        }

        base.scenariosApplied = Array.from(new Set([...base.scenariosApplied, id]));
        base.activeScenario = id;
        if (scenario) {
          base.notifications = [
            {
              id: `ntf-${id}-${at}`,
              title: `Scenario ${scenario.code} applied`,
              body: scenario.expected,
              at,
              read: false,
              href: id === 'b1' ? '/app/research-lab' : '/app/regulatory',
              tone: id === 's1' ? 'ok' : 'warn',
            },
            ...base.notifications,
          ];
        }
        set(base);
      },

      commitProfile: (patch, summary) => {
        const state = get();
        const at = new Date().toISOString();
        const changes: TwinVersion['changes'] = [];
        const facts = { ...state.profile.facts };
        (Object.keys(patch) as (keyof BusinessProfile)[]).forEach((key) => {
          if (key === 'facts') return;
          const before = state.profile[key];
          const after = patch[key];
          if (JSON.stringify(before) !== JSON.stringify(after)) {
            changes.push({ field: String(key), from: fmtValue(before), to: fmtValue(after) });
            const existing = facts[String(key)];
            facts[String(key)] = {
              source: 'Owner edit — Business Twin',
              provenance: 'owner_confirmed',
              confirmed: true,
              verified: existing?.verified ?? 'verified',
              updatedAt: at,
            };
          }
        });
        if (!changes.length) return;
        const version = state.twinVersion + 1;
        set({
          profile: { ...state.profile, ...patch, facts },
          twinVersion: version,
          versions: [...state.versions, { version, at, summary, mode: 'commit', changes }],
          activity: [
            { id: `act-${at}`, at, kind: 'fact', title: 'Business facts updated', detail: `${summary} (twin v${version})` },
            ...state.activity,
          ],
          audit: [
            { id: `aud-commit-${at}`, at, actor: 'Owner', action: 'TWIN_COMMIT', detail: `${summary} → v${version}` },
            ...state.audit,
          ],
        });
      },

      addDocument: (input) => {
        const id = `doc-upload-${Date.now()}-${(docSeq += 1)}`;
        const at = new Date().toISOString();
        const state = get();
        const doc: DocumentItem = {
          id,
          name: input.name,
          category: input.category,
          fileName: input.fileName,
          sizeKb: input.sizeKb,
          uploadedAt: at,
          state: 'uploaded',
          checks: {
            presence: 'pass',
            legibility: 'pending',
            completeness: 'pending',
            relevance: 'pending',
            consistency: 'pending',
            authenticity: 'not_verified',
          },
          extracted: [],
        };
        set({
          documents: [doc, ...state.documents],
          activity: [
            { id: `act-${at}`, at, kind: 'document', title: `Document uploaded — ${input.name}`, detail: `${input.fileName} · ${input.sizeKb} KB · category ${input.category}` },
            ...state.activity,
          ],
          audit: [
            { id: `aud-doc-${at}`, at, actor: 'Document pipeline', action: 'DOCUMENT_UPLOADED', detail: `${input.fileName} (${input.category})` },
            ...state.audit,
          ],
        });

        const advance = (patch: Partial<DocumentItem>, delay: number) => {
          window.setTimeout(() => {
            set((s) => ({
              documents: s.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
            }));
          }, delay);
        };
        const profile = get().profile;
        advance({ state: 'processing' }, 250);
        advance({ state: 'extracted', extracted: extractionFor(input.category, profile) }, 950);
        advance(
          {
            state: 'compared',
            checks: { presence: 'pass', legibility: 'pass', completeness: 'pass', relevance: 'pass', consistency: 'pass', authenticity: 'not_verified' },
          },
          1550,
        );
        advance(
          {
            state: 'validated',
            checks: { presence: 'pass', legibility: 'pass', completeness: 'pass', relevance: 'pass', consistency: 'pass', authenticity: 'not_verified' },
            extracted: extractionFor(input.category, profile).map((e) => ({ ...e, status: e.status === 'unconfirmed' ? 'match' : e.status })),
          },
          2150,
        );
        return id;
      },

      revalidateDocument: (id) => {
        const state = get();
        const doc = state.documents.find((d) => d.id === id);
        if (!doc) return;
        const p = state.profile;
        const extracted = doc.extracted.map((f) => {
          const label = f.label.toLowerCase();
          let status = f.status;
          if (label.includes('address') || label.includes('unit')) {
            status = f.value.trim().toLowerCase() === p.address.trim().toLowerCase() ? 'match' : 'mismatch';
          } else if (label.includes('legal name')) {
            status = f.value.trim().toLowerCase() === p.legalName.trim().toLowerCase() ? 'match' : 'mismatch';
          } else if (label.includes('rated capacity')) {
            status = f.value.toLowerCase().includes(String(p.capacityKgPerDay)) ? 'match' : 'mismatch';
          } else if (label.includes('name') && doc.category === 'identity') {
            status = 'match';
          }
          return { ...f, status: status as 'match' | 'mismatch' | 'unconfirmed' };
        });
        const hasMismatch = extracted.some((f) => f.status === 'mismatch');
        const at = new Date().toISOString();
        set({
          documents: state.documents.map((d) =>
            d.id === id
              ? {
                  ...d,
                  extracted,
                  state: hasMismatch ? 'needs_review' : 'validated',
                  checks: {
                    ...d.checks,
                    consistency: hasMismatch ? 'fail' : 'pass',
                    presence: 'pass',
                    legibility: 'pass',
                    completeness: 'pass',
                    relevance: 'pass',
                    authenticity: 'not_verified',
                  },
                  note: hasMismatch ? 'One or more extracted fields do not match the business twin.' : undefined,
                }
              : d,
          ),
          audit: [{ id: `aud-reval-${at}`, at, actor: 'Document pipeline', action: 'DOCUMENT_REVALIDATED', detail: `${doc.fileName} → ${hasMismatch ? 'needs_review' : 'validated'}` }, ...state.audit],
          activity: [{ id: `act-reval-${at}`, at, kind: 'document', title: `Document re-validated — ${doc.name}`, detail: hasMismatch ? 'Consistency check failed; marked needs review.' : 'All consistency checks passed.' }, ...state.activity],
        });
      },

      removeDocument: (id) => {
        const state = get();
        const doc = state.documents.find((d) => d.id === id);
        if (!doc) return;
        const at = new Date().toISOString();
        set({
          documents: state.documents.filter((d) => d.id !== id),
          activity: [
            { id: `act-${at}`, at, kind: 'document', title: `Document removed — ${doc.name}`, detail: `${doc.fileName} removed from the case.` },
            ...state.activity,
          ],
          audit: [{ id: `aud-rm-${at}`, at, actor: 'Owner', action: 'DOCUMENT_REMOVED', detail: doc.fileName }, ...state.audit],
        });
      },

      addEscalation: (input) => {
        const state = get();
        const esc = get().addEscalationTo(state, input);
        const at = new Date().toISOString();
        set({
          escalations: [esc, ...state.escalations],
          activity: [
            { id: `act-${at}`, at, kind: 'escalation', title: `Escalation created — ${input.issueCategory}`, detail: `${esc.id} · ${input.ruleId}` },
            ...state.activity,
          ],
          audit: [{ id: `aud-esc-${at}`, at, actor: 'Owner', action: 'ESCALATION_CREATED', detail: `${esc.id} (${input.issueCategory})` }, ...state.audit],
        });
        return esc.id;
      },

      updateEscalation: (id, patch, note) => {
        const at = new Date().toISOString();
        set((s) => {
          const target = s.escalations.find((e) => e.id === id);
          if (!target) return {};
          const notes = [...target.notes];
          if (note) {
            notes.push({ id: `note-${Date.now()}`, author: note.author, at, kind: note.kind ?? 'note', text: note.text });
          } else if (patch.status && patch.status !== target.status) {
            notes.push({
              id: `note-${Date.now()}`,
              author: 'Regulatory reviewer (demo)',
              at,
              kind: 'status',
              text: `Status changed: ${target.status.replace('_', ' ')} → ${patch.status.replace('_', ' ')}`,
            });
          }
          return {
            escalations: s.escalations.map((e) => (e.id === id ? { ...e, ...patch, notes } : e)),
            activity: [
              {
                id: `act-${at}`,
                at,
                kind: 'escalation' as const,
                title: `Escalation ${id} updated`,
                detail: patch.status ? `Status: ${patch.status.replace('_', ' ')}` : 'Clarification note added.',
              },
              ...s.activity,
            ],
            audit: [
              { id: `aud-esc-up-${at}`, at, actor: 'Regulatory reviewer (demo)', action: 'ESCALATION_UPDATED', detail: `${id}${patch.status ? ` → ${patch.status}` : ' — note added'}` },
              ...s.audit,
            ],
          };
        });
      },

      addMessage: (msg) => {
        const id = msg.id ?? `msg-${Date.now()}-${Math.floor(Math.random() * 999)}`;
        const at = msg.at ?? new Date().toISOString();
        set((s) => ({ messages: [...s.messages, { ...msg, id, at }] }));
        return id;
      },

      confirmCandidate: (messageId, index, accept) => {
        const state = get();
        const message = state.messages.find((m) => m.id === messageId);
        const candidate = message?.factCandidates?.[index];
        if (!message || !candidate) return;
        const updated = state.messages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                factCandidates: m.factCandidates?.map((c, i) => (i === index ? { ...c, status: accept ? ('confirmed' as const) : ('rejected' as const) } : c)),
              }
            : m,
        );
        set({ messages: updated });
        if (accept) {
          const patch = coerceCandidate(candidate.field, candidate.value);
          get().commitProfile(patch, `Fact confirmed from voice consultation: ${candidate.label}`);
        }
      },

      confirmCandidates: (messageId, accept) => {
        const state = get();
        const message = state.messages.find((m) => m.id === messageId);
        if (!message?.factCandidates) return {};
        const patch: Partial<BusinessProfile> = {};
        const updated = state.messages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                factCandidates: m.factCandidates?.map((c, i) => {
                  if (c.status !== 'pending') return c;
                  const ok = accept[i] ?? true;
                  if (ok) Object.assign(patch, coerceCandidate(c.field, c.value));
                  return { ...c, status: ok ? ('confirmed' as const) : ('rejected' as const) };
                }),
              }
            : m,
        );
        set({ messages: updated });
        if (Object.keys(patch).length) {
          get().commitProfile(patch, `Facts confirmed from voice consultation (${Object.keys(patch).length})`);
        }
        return patch;
      },

      markNotificationRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
      markAllNotificationsRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setRuleApproval: (ruleId, approval) => {
        const at = new Date().toISOString();
        set((s) => ({
          ruleApprovals: { ...s.ruleApprovals, [ruleId]: approval },
          audit: [
            { id: `aud-rule-${at}`, at, actor: 'Regulatory reviewer (demo)', action: 'RULE_REVIEW', detail: `${ruleId} → ${approval}` },
            ...s.audit,
          ],
          activity: [
            { id: `act-rule-${at}`, at, kind: 'rule', title: `Rule ${ruleId} review: ${approval.replace('_', ' ')}`, detail: approval === 'active' ? 'Rule approved and active.' : `Rule marked ${approval.replace('_', ' ')}; not executable.` },
            ...s.activity,
          ],
        }));
      },
      logActivity: (kind, title, detail) => {
        const at = new Date().toISOString();
        set((s) => ({ activity: [{ id: `act-${at}-${Math.random().toString(36).slice(2, 6)}`, at, kind, title, detail }, ...s.activity] }));
      },
      logAudit: (action, detail, actor = 'Owner') => {
        const at = new Date().toISOString();
        set((s) => ({ audit: [{ id: `aud-${at}`, at, actor, action, detail }, ...s.audit] }));
      },
      addReport: (kind, title) => {
        const at = new Date().toISOString();
        set((s) => ({ reportHistory: [{ id: `rep-${Date.now()}`, kind, at, title }, ...s.reportHistory] }));
        get().logActivity('report', `Report generated — ${title}`, 'Generated locally as a demonstration document. Not filed with any authority.');
        get().logAudit('REPORT_GENERATED', title);
      },
      clearScenarioBadge: () => set({ activeScenario: null }),

      // internal helper carried on the store object shape
      addEscalationTo: (base: ReturnType<typeof baseSlice>, input) => buildEscalation(base.escalations.length, base.caseId, base.profile.legalName, input),
    }),
    {
      name: 'niyamsetu-x-demo-v1',
      partialize: (state) => {
        const { ...rest } = state;
        return rest;
      },
    },
  ),
);

function coerceCandidate(field: string, value: string): Partial<BusinessProfile> {
  switch (field) {
    case 'turnoverCrore':
      return { turnoverCrore: Number(value) };
    case 'capacityKgPerDay':
      return { capacityKgPerDay: Number(value) };
    case 'products':
      return { products: [value] };
    case 'importing':
      return { importing: value === 'Yes' };
    case 'exporting':
      return { exporting: value === 'Yes' };
    case 'state':
      return { state: value, operatingStates: [value] };
    case 'activity':
      return { activity: value };
    default:
      return {};
  }
}

function buildEscalation(
  count: number,
  caseId: string,
  businessName: string,
  input: {
    issueCategory: string;
    ruleId: string;
    scenario?: string;
    conflict: string;
    evidence: string[];
    requestedClarification: string;
  },
): Escalation {
  const at = new Date().toISOString();
  return {
    id: `ESC-2026-${String(103 + count).padStart(4, '0')}`,
    caseId,
    businessName,
    issueCategory: input.issueCategory,
    ruleId: input.ruleId,
    scenario: input.scenario,
    conflict: input.conflict,
    evidence: input.evidence,
    requestedClarification: input.requestedClarification,
    status: 'open' as EscalationStatus,
    createdAt: at,
    assignedTo: 'Unassigned — human reviewer queue (demo)',
    notes: [],
    dispatched: false,
  };
}

function fmtValue(v: unknown): string {
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? (x as { name?: string }).name ?? JSON.stringify(x) : String(x))).join(', ');
  return String(v ?? '—');
}

// Type augmentation for the internal helper used by applyScenario / addEscalation.
declare module 'zustand' {}
interface AppState {
  addEscalationTo: (
    base: ReturnType<typeof baseSlice>,
    input: {
      issueCategory: string;
      ruleId: string;
      scenario?: string;
      conflict: string;
      evidence: string[];
      requestedClarification: string;
    },
  ) => Escalation;
}

export const useDecisionSource = () => {
  const profile = useAppStore((s) => s.profile);
  const documents = useAppStore((s) => s.documents);
  const caseId = useAppStore((s) => s.caseId);
  return { profile, documents, caseId };
};
