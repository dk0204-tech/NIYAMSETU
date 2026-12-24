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
  PremisesOwnership,
  RegulatorySource,
  RuleRegistryEntry,
  ScenarioId,
  TwinVersion,
} from '@/types';
import {
  NOW,
  SCENARIOS,
  makeBaselineDocuments,
  makeBaselineProfile,
  makeBaselineVersions,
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

function baseSlice() {
  return {
    caseId: 'NSX-2026-00417',
    businessId: 'LAKSHMI-001',
    profile: makeBaseProfile(),
    twinVersion: 1,
    versions: makeBaseVersions(),
    documents: makeBaseDocuments(),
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

/** Confirmed Telangana baseline with supporting records (used by scenarios). */
function baselineSlice(employeeCount = 3) {
  const base = baseSlice();
  base.profile = makeBaselineProfile(employeeCount);
  base.twinVersion = 2;
  base.versions = makeBaselineVersions(employeeCount);
  base.documents = makeBaselineDocuments();
  base.messages = [
    ...makeBaseMessages(),
    {
      id: 'msg-6',
      role: 'owner',
      text: 'Sirf Telangana mein kaam karti hoon, Hyderabad mein. GHMC area. Teen logon mein main bhi hoon, koi trainee ya contractor nahi. Standalone tailoring shop hai, sirf ek dukaan, since 2021, only Telangana.',
      at: '2026-12-24T09:28:00.000Z',
      language: 'Hindi–English (code-mixed)',
      demo: true,
      factCandidates: [
        { label: 'State', value: 'Telangana', field: 'state', status: 'confirmed' },
        { label: 'District', value: 'Hyderabad', field: 'district', status: 'confirmed' },
        { label: 'Town / municipality', value: 'Greater Hyderabad Municipal Corporation (GHMC)', field: 'municipality', status: 'confirmed' },
        { label: 'Count includes owner', value: 'Yes', field: 'workforceIncludesOwner', status: 'confirmed' },
        { label: 'Trainees or contractors', value: 'No', field: 'hasTraineesOrContractors', status: 'confirmed' },
        { label: 'Manufacturing workshop', value: 'No', field: 'isManufacturingWorkshop', status: 'confirmed' },
        { label: 'Establishments', value: '1', field: 'premisesCount', status: 'confirmed' },
      ],
    },
    {
      id: 'msg-7',
      role: 'niyamsetu',
      text: 'Thank you. I saved the confirmed facts. Supported records are on file. The candidate pathway is Shops & Establishments registration under Section 3; the current procedure is self-registration on intimation (G.O.Ms.No.8). The partial exemption limit, municipal check and document checklist stay visible with their evidence.',
      at: '2026-12-24T09:29:00.000Z',
      language: 'en-IN',
    },
  ];
  base.activity = [
    { id: 'act-b1', at: '2026-12-24T09:29:00.000Z', kind: 'system', title: 'Demo baseline — confirmed Telangana case', detail: 'Lakshmi’s interview is complete: Telangana (Hyderabad, GHMC), standalone tailoring shop, confirmed employee count, supporting records uploaded.' },
    ...base.activity,
  ];
  base.notifications = [];
  base.escalations = [];
  return base;
}

let docSeq = 0;

function extractionFor(category: DocCategory, profile: BusinessProfile) {
  switch (category) {
    case 'premises':
      return [
        { label: 'Premises address', value: profile.address ?? 'Address not yet confirmed', status: profile.address ? ('match' as const) : ('unconfirmed' as const) },
        { label: 'Premises type', value: 'Rented shop premises (extracted demo)', status: 'match' as const },
      ];
    case 'identity':
      return [
        { label: 'Name', value: 'Lakshmi Devi', status: 'match' as const },
        { label: 'Document type', value: 'Aadhaar (masked demo copy)', status: 'match' as const },
        { label: 'Address', value: profile.address ?? 'Address not yet confirmed', status: profile.address ? ('match' as const) : ('unconfirmed' as const) },
      ];
    case 'employee_list':
      return [
        { label: 'Reported employees', value: String(profile.reportedWorkers ?? 'Not stated'), status: 'match' as const },
        {
          label: 'Trainees / contractors',
          value: profile.hasTraineesOrContractors ? 'Yes — legal treatment to be clarified' : 'None',
          status: profile.hasTraineesOrContractors ? ('unconfirmed' as const) : ('match' as const),
        },
      ];
    case 'nameboard':
      return [{ label: 'Nameboard language', value: 'Telugu lettering (extracted demo)', status: 'unconfirmed' as const }];
    case 'photo':
      return [{ label: 'Photographs', value: '1 portrait found (extracted demo)', status: 'unconfirmed' as const }];
    case 'business_details':
      return [
        { label: 'Business name', value: profile.legalName, status: 'match' as const },
        { label: 'Activity', value: profile.activity, status: 'match' as const },
      ];
    case 'gst':
      return [{ label: 'Legal name', value: profile.legalName, status: 'match' as const }];
    case 'udyam':
      return [{ label: 'Enterprise name', value: profile.legalName, status: 'match' as const }];
    default:
      return [{ label: 'Extracted text', value: 'No structured fields detected in this demo document.', status: 'unconfirmed' as const }];
  }
}

function ts() {
  return new Date().toISOString();
}

function factMeta(source: string, at: string, verified: 'verified' | 'unverified' | 'pending' = 'verified') {
  return { source, provenance: 'USER_CONFIRMED' as const, confirmed: true, verified, updatedAt: at };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...baseSlice(),

      resetDemo: () => set({ ...baseSlice() }),

      startNewCase: (businessName, state) => {
        const base = baseSlice();
        const at = ts();
        const num = String(418 + Math.floor(Math.random() * 80));
        base.caseId = `NSX-2026-00${num}`;
        base.businessId = `BIZ-NEW-${num}`;
        const knownState = state && state !== 'Not yet known' ? state : null;
        base.profile = {
          ...makeBaseProfile(),
          legalName: businessName,
          businessId: base.businessId,
          annualTurnoverValue: null,
          turnoverCrore: null,
          premisesOwnership: 'UNKNOWN' as PremisesOwnership,
          reportedWorkers: null,
          employeeCountStatus: 'UNKNOWN',
          state: knownState,
          operatingStates: knownState ? [knownState] : [],
          facts: {
            legalName: factMeta('New case created by owner', at),
          },
        };
        base.activity = [
          { id: `act-new-${at}`, at, kind: 'system', title: 'New case created', detail: `${businessName}${knownState ? ` · ${knownState}` : ' · jurisdiction not yet known'}. Information collection starts now.` },
        ];
        base.audit = [{ id: `aud-new-${at}`, at, actor: 'Owner', action: 'CASE_CREATED', detail: `${base.caseId} — ${businessName}` }];
        base.notifications = [];
        base.escalations = [];
        base.messages = makeBaseMessages().slice(0, 2);
        base.versions = [
          { version: 1, at, summary: 'Twin created for new case.', mode: 'seed', changes: [{ field: 'legalName', from: '—', to: businessName }] },
        ];
        set(base);
      },

      applyScenario: (id) => {
        const at = ts();
        const scenario = SCENARIOS.find((s) => s.id === id);
        let next = id === 'b1' || id === 'b2' ? baseSlice() : baselineSlice(3);

        if (id === 's1') {
          const profile = makeBaselineProfile(11);
          profile.reportedWorkers = 11;
          profile.verifiedLegalEmployeeCount = 11;
          profile.employeeCountStatus = 'CONFIRMED';
          profile.workforceIncludesOwner = false;
          profile.facts.verifiedLegalEmployeeCount = factMeta('Scenario S1 — owner update: 11 employees, clarified count', at);
          profile.facts.reportedWorkers = factMeta('Scenario S1 — owner update: 11 employees', at);
          next.profile = profile;
          next.twinVersion = 3;
          next.versions = [
            ...makeBaselineVersions(3),
            {
              version: 3,
              at,
              summary: 'Employee count changed from 3 to 11. Partial exemption for up to ten employees no longer applies; registration and procedure stay the same.',
              mode: 'commit',
              changes: [
                { field: 'reportedWorkers', from: '3', to: '11' },
                { field: 'verifiedLegalEmployeeCount', from: '3', to: '11' },
              ],
            },
          ];
          next.documents = makeBaselineDocuments().map((d) =>
            d.category === 'employee_list'
              ? { ...d, fileName: 'employee_list_11_workers.pdf', extracted: [{ label: 'Reported employees', value: '11 employees', status: 'match' as const }, { label: 'Trainees / contractors', value: 'None', status: 'match' as const }] }
              : d,
          );
          next.activity = [
            { id: `act-s1-${at}`, at, kind: 'fact', title: 'Employee count updated 3 → 11', detail: 'G.O.Rt.No.383 partial exemption no longer applies. Registration under Section 3 and self-registration on intimation (G.O.Ms.No.8) are unchanged; applicable provisions re-evaluated.' },
            ...next.activity,
          ];
          next.audit = [{ id: `aud-s1-${at}`, at, actor: 'Demo scenario S1', action: 'FACT_UPDATED', detail: 'verifiedLegalEmployeeCount 3 → 11. Partial exemption no longer applies.' }, ...next.audit];
        }

        if (id === 's2') {
          next.documents = next.documents.filter((d) => d.category !== 'premises');
          next.activity = [
            { id: `act-s2-${at}`, at, kind: 'document', title: 'Premises rental deed removed', detail: 'Missing-document detection: premises proof is required/conditional support. Readiness drops until it is uploaded again.' },
            ...next.activity,
          ];
          next.audit = [{ id: `aud-s2-${at}`, at, actor: 'Demo scenario S2', action: 'DOCUMENT_REMOVED', detail: 'rental_deed_besant_road.pdf removed for demonstration.' }, ...next.audit];
        }

        if (id === 's3') {
          const profile = makeBaselineProfile(3);
          profile.hasTraineesOrContractors = true;
          profile.verifiedLegalEmployeeCount = null;
          profile.employeeCountStatus = 'NEEDS_CLARIFICATION';
          profile.facts.hasTraineesOrContractors = factMeta('Scenario S3 — one of the three is a trainee', at);
          profile.facts.verifiedLegalEmployeeCount = { source: 'Scenario S3 — statutory treatment unclear', provenance: 'UNKNOWN', confirmed: false, verified: 'pending', updatedAt: at };
          profile.facts.reportedWorkers = factMeta('Owner statement — reported 3 (includes a trainee)', at, 'unverified');
          next.profile = profile;
          next.documents = next.documents.map((d) =>
            d.category === 'employee_list'
              ? { ...d, fileName: 'employee_list_3_including_trainee.pdf', extracted: [{ label: 'Reported employees', value: '3 (includes 1 trainee)', status: 'match' as const }, { label: 'Trainees / contractors', value: 'Yes — 1 trainee', status: 'unconfirmed' as const }] }
              : d,
          );
          const esc = get().addEscalationTo(next, {
            issueCategory: 'Ambiguous eligibility — employee count definition',
            ruleId: 'R-TGSE-003',
            scenario: 'S3',
            conflict: 'Reported count is 3 and includes a trainee. Whether the trainee counts as an employee under the statutory definition cannot be established from the available facts. Raw count preserved; no classification made.',
            evidence: ['Employee list (uploaded, demo)', 'R-TGSE-003 — verified legal count required', 'G.O.Rt.No.383 (23-09-2025), para 1 — up to ten employees', 'Telangana Shops and Establishments Act, 1988 — statutory definition to verify'],
            requestedClarification: 'Confirm the trainee’s engagement terms (stipend, duration, written training agreement) so the legally relevant employee count can be verified.',
          });
          next.escalations = [esc];
          next.messages = [
            ...next.messages,
            { id: `msg-s3-owner-${at}`, role: 'owner', text: 'Teen logon mein ek trainee bhi hai.', at, language: 'Hindi–English (code-mixed)', demo: true, factCandidates: [{ label: 'Trainees or contractors', value: 'Yes', field: 'hasTraineesOrContractors', status: 'pending' }] },
            { id: `msg-s3-ai-${at}`, role: 'niyamsetu', text: 'I preserved the reported count of 3. I cannot yet establish whether the trainee counts under the statutory definition, so the up-to-ten-employee exemption is not applied. Please clarify the engagement terms.', at, language: 'en-IN' },
          ];
          next.activity = [
            { id: `act-s3-${at}`, at, kind: 'rule', title: 'Employee-count eligibility unresolved', detail: 'R-TGSE-003: raw count preserved, exemption not applied, escalation created.' },
            ...next.activity,
          ];
          next.audit = [{ id: `aud-s3-${at}`, at, actor: 'Demo scenario S3', action: 'ELIGIBILITY_UNRESOLVED', detail: 'Trainee included in reported count; legal treatment unclear.' }, ...next.audit];
        }

        if (id === 's4') {
          const profile = makeBaselineProfile(3);
          profile.premisesProofAvailable = false;
          profile.facts.premisesProofAvailable = { source: 'Scenario S4 — owner states no written rental deed exists', provenance: 'USER_CONFIRMED', confirmed: true, verified: 'verified', updatedAt: at };
          next.profile = profile;
          next.documents = next.documents.filter((d) => d.category !== 'premises');
          const esc = get().addEscalationTo(next, {
            issueCategory: 'Requirement not met — premises proof cannot be supplied',
            ruleId: 'R-TGSE-016',
            scenario: 'S4',
            conflict: 'The owner cannot supply a written rental deed or ownership proof for the premises. The requirement is UNMET, not merely missing. Mock intimation preparation is blocked to prevent a false ready-to-draft status.',
            evidence: ['Owner statement — oral tenancy, no written deed (demo)', 'R-TGSE-016 — premises proof requirement', 'TG-iPASS legacy checklist cl. L2 — rental deed or sale deed (reconciliation pending)', 'G.O.Ms.No.8 (23-06-2026) — current procedure is self-registration on intimation'],
            requestedClarification: 'Confirm what lawful-possession evidence the local authority or online service accepts where no written rental deed exists (for example a landlord certificate or utility record).',
          });
          next.escalations = [esc];
          next.activity = [
            { id: `act-s4-${at}`, at, kind: 'escalation', title: 'Requirement unmet — premises proof', detail: 'R-TGSE-016: owner cannot supply rental deed or ownership proof. Intimation preparation blocked; next action is human review.' },
            ...next.activity,
          ];
          next.audit = [{ id: `aud-s4-${at}`, at, actor: 'Demo scenario S4', action: 'REQUIREMENT_UNMET', detail: 'Premises proof unavailable; blocked from ready-to-draft.' }, ...next.audit];
        }

        if (id === 's5') {
          next.documents = [
            ...next.documents.map((d) =>
              d.category === 'premises'
                ? {
                    ...d,
                    state: 'needs_review' as const,
                    checks: { ...d.checks, consistency: 'fail' as const },
                    extracted: [
                      { label: 'Premises address', value: 'Plot 42, Gachibowli, Hyderabad, Telangana (demo)', status: 'mismatch' as const },
                      { label: 'Landlord', value: 'S. Raheem (fictional demo)', status: 'match' as const },
                      { label: 'Tenancy', value: '11 months renewable (demo)', status: 'match' as const },
                    ],
                    note: 'Rental deed address differs from the business twin and employer identity record. Both values are preserved.',
                  }
                : d,
            ),
          ];
          const esc = get().addEscalationTo(next, {
            issueCategory: 'Conflicting premises addresses',
            ruleId: 'R-TGSE-014',
            scenario: 'S5',
            conflict: 'Business twin / employer identity record: “12-3-45, Besant Road, Hyderabad, Telangana (demo)”. Rental deed: “Plot 42, Gachibowli, Hyderabad, Telangana (demo)”. No address is chosen automatically; both values are preserved.',
            evidence: ['Premises Rental Deed (uploaded, address mismatch)', 'Employer Identity Proof (uploaded, Besant Road)', 'R-TGSE-014 — document conflict rule', 'Telangana Shops and Establishments Act, 1988, s. 3 — registration particulars'],
            requestedClarification: 'Confirm the legally correct premises address and upload a rental deed that matches it.',
          });
          next.escalations = [esc];
          next.activity = [
            { id: `act-s5-${at}`, at, kind: 'escalation', title: 'Escalation created — conflicting premises addresses', detail: 'Two different addresses preserved. Decision held for human clarification; pathway unresolved.' },
            ...next.activity,
          ];
          next.audit = [{ id: `aud-s5-${at}`, at, actor: 'Demo scenario S5', action: 'ESCALATION_CREATED', detail: 'Premises address conflict; no unsupported value selected.' }, ...next.audit];
        }

        if (id === 's6') {
          const profile = makeBaselineProfile(3);
          profile.operatingStates = ['Telangana', 'Karnataka'];
          profile.interstateOperations = true;
          profile.premisesCount = 2;
          profile.premisesCountConfirmed = true;
          profile.facts.interstateOperations = factMeta('Scenario S6 — second shop in Karnataka', at);
          profile.facts.premisesCount = factMeta('Scenario S6 — two establishments', at);
          next.profile = profile;
          const esc = get().addEscalationTo(next, {
            issueCategory: 'Interstate / additional jurisdiction unsupported',
            ruleId: 'R-TGSE-013',
            scenario: 'S6',
            conflict: 'Lakshmi now operates a second tailoring shop in Karnataka. The Telangana-only rule pack covers the Telangana shop; no approved rule pack exists for Karnataka and its requirements are not invented.',
            evidence: ['Owner update — second location outside Telangana (demo)', 'R-TGSE-013 — additional jurisdiction rule', 'G.O.Rt.No.383 — Telangana Shops and Establishments Act, 1988 only'],
            requestedClarification: 'Obtain the Karnataka premises address, local authority and a Karnataka regulatory review before preparing anything for the second shop.',
          });
          next.escalations = [esc];
          next.activity = [
            { id: `act-s6-${at}`, at, kind: 'escalation', title: 'Interstate expansion — additional jurisdiction escalated', detail: 'Telangana rule pack is not sufficient for the whole business. Karnataka marked unsupported; no rules invented.' },
            ...next.activity,
          ];
          next.audit = [{ id: `aud-s6-${at}`, at, actor: 'Demo scenario S6', action: 'JURISDICTION_UNSUPPORTED', detail: 'Second state (Karnataka) added; escalated.' }, ...next.audit];
        }

        if (id === 'b1') {
          next.notifications = [
            {
              id: 'ntf-b1',
              title: 'Superseded legacy checklist detected',
              body: 'The legacy TG-iPASS timeline (seven-day processing / deemed registration) is superseded by G.O.Ms.No.8 (self-registration on intimation). Its checklist items stay conditional, not mandatory.',
              at,
              read: false,
              href: '/app/research-lab',
              tone: 'warn',
            },
            ...next.notifications,
          ];
          next.activity = [
            { id: `act-b1-${at}`, at, kind: 'rule', title: 'Stale source detected', detail: 'src-ipass-legacy marked superseded by src-go-ms-8. R-TGSE-007 and R-TGSE-012 flagged for impact review.' },
            ...next.activity,
          ];
          next.audit = [{ id: `aud-b1-${at}`, at, actor: 'Source monitor (demo)', action: 'SOURCE_SUPERSEDED', detail: 'src-ipass-legacy → supersededBy src-go-ms-8.' }, ...next.audit];
        }

        if (id === 'b2') {
          next = baselineSlice(3);
          next.documents = next.documents.map((d) =>
            d.category === 'identity'
              ? {
                  ...d,
                  state: 'needs_review' as const,
                  checks: { ...d.checks, consistency: 'fail' as const },
                  extracted: [
                    { label: 'Name', value: 'Lakshmi Tailors (demo)', status: 'mismatch' as const },
                    { label: 'Document type', value: 'Aadhaar (masked demo copy)', status: 'match' as const },
                    { label: 'Address', value: '12-3-45, Besant Road, Hyderabad, Telangana (demo)', status: 'match' as const },
                  ],
                  note: 'Name on the employer identity proof differs from the business twin name.',
                }
              : d,
          );
          const esc = get().addEscalationTo(next, {
            issueCategory: 'Cross-document employer-name inconsistency',
            ruleId: 'R-TGSE-014',
            scenario: 'B2',
            conflict: 'Business twin name “Lakshmi Tailoring Shop” differs from the name on the employer identity proof, “Lakshmi Tailors (demo)”. Both values are preserved for clarification.',
            evidence: ['Employer Identity Proof (uploaded, name mismatch)', 'Business twin v2 — legal name', 'R-TGSE-014 — document conflict rule'],
            requestedClarification: 'Confirm the correct business/employer name and upload identity or business records that match.',
          });
          next.escalations = [esc];
          next.activity = [
            { id: `act-b2-${at}`, at, kind: 'document', title: 'Cross-document inconsistency detected', detail: 'Employer identity proof name differs from business twin. Escalation created.' },
            ...next.activity,
          ];
          next.audit = [{ id: `aud-b2-${at}`, at, actor: 'Demo scenario B2', action: 'DOCUMENT_INCONSISTENT', detail: 'doc-employer-id name mismatch.' }, ...next.audit];
        }

        next.scenariosApplied = Array.from(new Set([...next.scenariosApplied, id]));
        next.activeScenario = id;
        if (scenario) {
          next.notifications = [
            {
              id: `ntf-${id}-${at}`,
              title: `Scenario ${scenario.code} applied`,
              body: scenario.expected,
              at,
              read: false,
              href: id === 'b1' ? '/app/research-lab' : id === 'b2' ? '/app/escalations' : '/app/regulatory',
              tone: id === 's6' ? 'warn' : 'info',
            },
            ...next.notifications,
          ];
        }
        set(next);
      },

      commitProfile: (patch, summary) => {
        const state = get();
        const at = ts();
        const changes: TwinVersion['changes'] = [];
        const facts = { ...state.profile.facts };
        (Object.keys(patch) as (keyof BusinessProfile)[]).forEach((key) => {
          if (key === 'facts' || key === 'profileVersion') return;
          const before = state.profile[key];
          const after = patch[key];
          if (JSON.stringify(before) !== JSON.stringify(after)) {
            changes.push({ field: String(key), from: fmtValue(before), to: fmtValue(after) });
            const existing = facts[String(key)];
            facts[String(key)] = {
              source: 'Owner edit — Business Twin',
              provenance: 'USER_CONFIRMED',
              confirmed: true,
              verified: existing?.verified ?? 'verified',
              updatedAt: at,
            };
          }
        });
        if (!changes.length) return;
        const version = state.twinVersion + 1;
        set({
          profile: { ...state.profile, ...patch, profileVersion: version, facts },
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
        const at = ts();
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
            extracted: extractionFor(input.category, profile).map((e) => ({ ...e, status: e.status === 'unconfirmed' ? 'unconfirmed' : 'match' })),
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
          if (label.includes('address') && label.includes('premises')) {
            status = p.address && f.value.trim().toLowerCase() === p.address.trim().toLowerCase() ? 'match' : 'mismatch';
          } else if (label.includes('address') && doc.category === 'identity') {
            status = p.address ? (f.value.trim().toLowerCase() === p.address.trim().toLowerCase() ? 'match' : 'mismatch') : 'unconfirmed';
          } else if (label.includes('legal name') || label.includes('business name') || label === 'name') {
            const text = f.value.toLowerCase();
            status = doc.category === 'identity'
              ? 'match'
              : text === p.legalName.toLowerCase()
                ? 'match'
                : 'mismatch';
          } else if (label.includes('reported employees')) {
            const n = p.reportedWorkers;
            status = n !== null && f.value.startsWith(String(n)) ? 'match' : n === null ? 'unconfirmed' : 'match';
          }
          return { ...f, status: status as 'match' | 'mismatch' | 'unconfirmed' };
        });
        const hasMismatch = extracted.some((f) => f.status === 'mismatch');
        const at = ts();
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
                  note: hasMismatch ? 'One or more extracted fields do not match the business twin. Both values are preserved.' : undefined,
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
        const at = ts();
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
        const esc = buildEscalation(state.escalations.length, state.caseId, state.profile.legalName, input);
        const at = ts();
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
        const at = ts();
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
        const at = msg.at ?? ts();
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
          const patch = coerceCandidate(candidate.field, candidate.value, state.profile);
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
                  if (ok) Object.assign(patch, coerceCandidate(c.field, c.value, { ...state.profile, ...patch }));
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
        const at = ts();
        set((s) => ({
          ruleApprovals: { ...s.ruleApprovals, [ruleId]: approval },
          audit: [{ id: `aud-rule-${at}`, at, actor: 'Regulatory reviewer (demo)', action: 'RULE_REVIEW', detail: `${ruleId} → ${approval}` }, ...s.audit],
          activity: [
            { id: `act-rule-${at}`, at, kind: 'rule', title: `Rule ${ruleId} review: ${approval.replace('_', ' ')}`, detail: approval === 'active' ? 'Rule approved and active.' : `Rule marked ${approval.replace('_', ' ')}; not executable.` },
            ...s.activity,
          ],
        }));
      },
      logActivity: (kind, title, detail) => {
        const at = ts();
        set((s) => ({ activity: [{ id: `act-${at}-${Math.random().toString(36).slice(2, 6)}`, at, kind, title, detail }, ...s.activity] }));
      },
      logAudit: (action, detail, actor = 'Owner') => {
        const at = ts();
        set((s) => ({ audit: [{ id: `aud-${at}`, at, actor, action, detail }, ...s.audit] }));
      },
      addReport: (kind, title) => {
        const at = ts();
        set((s) => ({ reportHistory: [{ id: `rep-${Date.now()}`, kind, at, title }, ...s.reportHistory] }));
        get().logActivity('report', `Report generated — ${title}`, 'Generated locally as a demonstration document. Not filed with any authority.');
        get().logAudit('REPORT_GENERATED', title);
      },
      clearScenarioBadge: () => set({ activeScenario: null }),
      addEscalationTo: (base, input) => buildEscalation(base.escalations.length, base.caseId, base.profile.legalName, input),
    }),
    {
      name: 'niyamsetu-demo-v2',
      partialize: (state) => {
        const { ...rest } = state;
        return rest;
      },
    },
  ),
);

function coerceCandidate(field: string, value: string, profile: BusinessProfile): Partial<BusinessProfile> {
  switch (field) {
    case 'turnoverCrore': {
      const n = Number(value);
      if (!Number.isFinite(n)) return {};
      return { turnoverCrore: n, annualTurnoverValue: Math.round(n * 10000000) };
    }
    case 'activity':
      return { activity: value, businessClassification: 'TAILORING_SHOP' };
    case 'premisesOwnership':
      return { premisesOwnership: value as PremisesOwnership };
    case 'reportedWorkers': {
      const n = Number(value);
      if (!Number.isFinite(n)) return {};
      return { reportedWorkers: Math.round(n), employeeCountStatus: 'NEEDS_CLARIFICATION', verifiedLegalEmployeeCount: null };
    }
    case 'workforceIncludesOwner':
      return { workforceIncludesOwner: value === 'Yes' };
    case 'hasTraineesOrContractors': {
      const patch: Partial<BusinessProfile> = { hasTraineesOrContractors: value === 'Yes' };
      if (value === 'No' && profile.workforceIncludesOwner !== null && profile.reportedWorkers !== null && profile.employeeCountStatus !== 'CONFIRMED') {
        patch.verifiedLegalEmployeeCount = profile.reportedWorkers;
        patch.employeeCountStatus = 'CONFIRMED';
      }
      return patch;
    }
    case 'state': {
      const next: Partial<BusinessProfile> = { state: value };
      if (value === 'Telangana') next.operatingStates = ['Telangana'];
      else next.operatingStates = [value];
      return next;
    }
    case 'district':
      return { district: value };
    case 'municipality':
      return { municipality: value };
    case 'interstateOperations':
      return { interstateOperations: value === 'Yes' };
    case 'operatingStatesConfirmed':
      return { operatingStates: ['Telangana'], interstateOperations: false };
    case 'isManufacturingWorkshop':
      return { isManufacturingWorkshop: value === 'Yes' };
    case 'premisesCount':
      return { premisesCount: Math.max(1, Number(value) || 1), premisesCountConfirmed: true };
    case 'commencementDate':
      return { commencementDate: value };
    case 'investmentCrore':
      return { investmentCrore: Number(value) };
    case 'premisesProofAvailable':
      return { premisesProofAvailable: value === 'Yes' };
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
  const at = ts();
  return {
    id: `ESC-2026-${String(101 + count).padStart(4, '0')}`,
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
  if (v === null || v === undefined) return 'Not yet known';
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? (x as { name?: string }).name ?? JSON.stringify(x) : String(x))).join(', ');
  return String(v);
}

export const useDecisionSource = () => {
  const profile = useAppStore((s) => s.profile);
  const documents = useAppStore((s) => s.documents);
  const caseId = useAppStore((s) => s.caseId);
  return { profile, documents, caseId };
};

export { NOW, SCENARIOS };
