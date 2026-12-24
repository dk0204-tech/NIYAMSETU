import type { AuditEntry, BusinessProfile, Decision, DocumentItem, Escalation, TwinVersion } from '@/types';
import { formatCrore, formatState } from '@/services/regulatory/engine';

export type ReportKind = 'decision-pack' | 'mock-application' | 'escalation';

export interface ReportContext {
  caseId: string;
  businessId: string;
  profile: BusinessProfile;
  decision: Decision;
  documents: DocumentItem[];
  twinVersion: number;
  versions: TwinVersion[];
  audit: AuditEntry[];
  escalation?: Escalation;
  generatedAt: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const STYLE = `
  * { box-sizing: border-box; }
  body { font-family: Inter, -apple-system, Segoe UI, sans-serif; color: #16202b; margin: 0; background: #eef2f6; }
  .sheet { max-width: 860px; margin: 24px auto; background: #fff; padding: 44px 48px; border-radius: 8px; }
  h1 { font-size: 24px; margin: 0 0 4px; letter-spacing: -0.02em; }
  h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.08em; color: #51637a; margin: 32px 0 10px; border-bottom: 1px solid #dbe3ec; padding-bottom: 6px; }
  h3 { font-size: 14px; margin: 16px 0 4px; }
  p, li, td, th { font-size: 12.5px; line-height: 1.55; }
  .muted { color: #66788d; }
  .banner { background: #fff6e5; border: 1px solid #f0cf8d; color: #6b4a0c; padding: 10px 14px; border-radius: 6px; font-size: 12px; margin: 14px 0 20px; }
  .stamp { display: inline-block; border: 1.5px solid #b42318; color: #b42318; padding: 2px 10px; border-radius: 4px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th { text-align: left; background: #f4f7fa; border: 1px solid #dbe3ec; padding: 6px 8px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #51637a; }
  td { border: 1px solid #dbe3ec; padding: 6px 8px; vertical-align: top; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; }
  .row { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; border-bottom: 1px dotted #dbe3ec; }
  .row b { font-weight: 600; }
  .pill { display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; background: #eef2f6; }
  .footer { margin-top: 36px; padding-top: 12px; border-top: 1px solid #dbe3ec; font-size: 11px; color: #66788d; }
  @media print { body { background: #fff; } .sheet { margin: 0; padding: 0; max-width: none; } }
`;

function fieldRow(label: string, value: string, state: 'confirmed' | 'pending' | 'missing' | 'unconfirmed') {
  return `<div class="row"><span>${esc(label)}</span><span><b>${esc(value)}</b> <span class="pill">${state}</span></span></div>`;
}

function orUnknown(v: string | null | undefined): string {
  return v && v.trim() ? v : 'Unknown — not yet provided by the owner';
}

function mockIntimation(ctx: ReportContext) {
  const { profile, decision } = ctx;
  const known = (cond: boolean) => (cond ? 'confirmed' : 'pending');
  const countValue = decision.employeeCountStatus === 'CONFIRMED'
    ? String(decision.employeeCount)
    : profile.reportedWorkers !== null
      ? `${profile.reportedWorkers} reported — legally relevant count not yet clarified`
      : 'Not provided';
  return `
    <h2>Mock self-registration on intimation — particulars (readiness aid)</h2>
    <p class="muted">Prepared from the business twin. Current procedure: self-registration on intimation basis, to be issued instantly through the online service (G.O.Ms.No.8 dated 23-06-2026, Gazette 25-06-2026). Field names are descriptive readiness labels; they are not a claim that this matches the live online form. Fill unverified fields on the official service.</p>
    <h3>1. Establishment particulars</h3>
    ${fieldRow('Name of establishment', orUnknown(profile.legalName), 'confirmed')}
    ${fieldRow('Nature of business / activity', orUnknown(profile.activity), 'confirmed')}
    ${fieldRow('Legal entity / employer status', orUnknown(profile.entityType), 'confirmed')}
    ${fieldRow('Employer / applicant name', 'Lakshmi Devi (demo)', 'confirmed')}
    <h3>2. Premises and jurisdiction</h3>
    ${fieldRow('Premises address', orUnknown(profile.address), profile.address ? 'confirmed' : 'pending')}
    ${fieldRow('State', orUnknown(profile.state), profile.state ? 'confirmed' : 'pending')}
    ${fieldRow('District', orUnknown(profile.district), known(!!profile.district))}
    ${fieldRow('Town / municipality / local authority', orUnknown(profile.municipality), known(!!profile.municipality))}
    ${fieldRow('Premises ownership', profile.premisesOwnership === 'UNKNOWN' ? 'Not yet known' : profile.premisesOwnership, known(profile.premisesOwnership !== 'UNKNOWN'))}
    ${fieldRow('Number of establishments', String(profile.premisesCount), profile.premisesCountConfirmed ? 'confirmed' : 'unconfirmed')}
    <h3>3. Workforce and turnover</h3>
    ${fieldRow('Reported workforce (raw count)', profile.reportedWorkers === null ? 'Not provided' : String(profile.reportedWorkers), known(profile.reportedWorkers !== null))}
    ${fieldRow('Clarified legally relevant employee count', countValue, decision.employeeCountStatus === 'CONFIRMED' ? 'confirmed' : 'pending')}
    ${fieldRow('Count includes owner', profile.workforceIncludesOwner === null ? 'Not clarified' : profile.workforceIncludesOwner ? 'Yes' : 'No', known(profile.workforceIncludesOwner !== null))}
    ${fieldRow('Trainees / contractors', profile.hasTraineesOrContractors === null ? 'Not clarified' : profile.hasTraineesOrContractors ? 'Yes — treatment to clarify' : 'No', known(profile.hasTraineesOrContractors !== null))}
    ${fieldRow('Date of commencement', orUnknown(profile.commencementDate), known(!!profile.commencementDate))}
    ${fieldRow('Annual turnover', formatCrore(profile.turnoverCrore), known(profile.turnoverCrore !== null))}
    ${fieldRow('Interstate operations', profile.interstateOperations === null ? 'Not clarified' : profile.interstateOperations ? 'Yes' : 'No', known(profile.interstateOperations !== null))}
    <h3>4. Procedure being prepared</h3>
    ${fieldRow('Procedure', 'Self-registration on intimation through the online service', 'confirmed')}
    ${fieldRow('Procedure source', 'G.O.Ms.No.8 dated 23-06-2026 (Gazette 25-06-2026)', 'confirmed')}
    ${fieldRow('Old timeline (seven-day processing / deemed registration)', 'Not used — superseded legacy source', 'confirmed')}
    ${fieldRow('Renewal obligation', 'Verify current position — no lifetime validity claimed', 'pending')}
    ${fieldRow('Municipal trade licence', 'Separate local check — unresolved / conditional', 'pending')}
    <h3>5. Declaration</h3>
    <p>I declare that the information prepared above comes from my confirmed business profile and supporting records. I understand that this is a readiness aid prepared by NiyamSetu. It is not an official application, I have not been registered by any authority through this document, and I must submit the intimation myself through the official government online service.</p>
    ${fieldRow('Signature', 'Pending — mock document only', 'pending')}
  `;
}

export function buildReportHtml(kind: ReportKind, ctx: ReportContext): { title: string; html: string } {
  const { profile, decision } = ctx;
  let title = '';
  let body = '';

  if (kind === 'decision-pack') {
    const openEsc = ctx.escalation ?? null;
    title = `Regulatory Readiness Decision Pack — ${profile.legalName}`;
    body = `
      <h1>Regulatory Readiness Decision Pack</h1>
      <p class="muted">Case ${esc(ctx.caseId)} · Business ${esc(profile.businessId)} · Twin v${ctx.twinVersion} · Journey Telangana Shops and Establishments · Generated ${esc(ctx.generatedAt.slice(0, 16).replace('T', ' '))} UTC</p>
      <div class="banner"><b>Readiness aid only.</b> Fictional demonstration business data. This document is a regulatory-readiness aid. It is not an official government application, registration certificate or approval. The owner must submit through the official government service.</div>

      <h2>1. Business profile</h2>
      <div class="grid">
        <div>${fieldRow('Business name', profile.legalName, 'confirmed')}</div>
        <div>${fieldRow('Business ID', profile.businessId, 'confirmed')}</div>
        <div>${fieldRow('Activity', profile.activity, 'confirmed')}</div>
        <div>${fieldRow('Legal entity', orUnknown(profile.entityType), known(profile.entityType))}</div>
        <div>${fieldRow('Annual turnover', formatCrore(profile.turnoverCrore), 'confirmed')}</div>
        <div>${fieldRow('Premises', `${profile.premisesOwnership === 'UNKNOWN' ? 'Ownership unknown' : profile.premisesOwnership} · ${profile.premisesCount} establishment(s)`, profile.premisesCountConfirmed ? 'confirmed' : 'pending')}</div>
        <div>${fieldRow('Jurisdiction', `${formatState(profile)} · ${profile.district ?? 'district unknown'} · ${profile.municipality ?? 'municipality unknown'}`, decision.jurisdiction === 'TELANGANA' ? 'confirmed' : 'pending')}</div>
        <div>${fieldRow('Workforce (reported)', profile.reportedWorkers === null ? 'Not provided' : `${profile.reportedWorkers} reported`, 'confirmed')}</div>
        <div>${fieldRow('Verified legal employee count', decision.employeeCount === null ? 'Not established' : String(decision.employeeCount), decision.employeeCountStatus === 'CONFIRMED' ? 'confirmed' : 'pending')}</div>
        <div>${fieldRow('Commencement', orUnknown(profile.commencementDate), known(!!profile.commencementDate))}</div>
      </div>
      <h3>Confirmed facts</h3>
      <ul>${Object.entries(profile.facts).filter(([, f]) => f.confirmed).map(([k, f]) => `<li><b>${esc(k)}</b> — ${esc(f.source)} (${esc(f.provenance)})</li>`).join('') || '<li>None yet.</li>'}</ul>
      <h3>Unresolved / unconfirmed facts</h3>
      <ul>${decision.pendingQuestions.map((q) => `<li>${esc(q)}</li>`).join('') || '<li>No open core questions.</li>'}</ul>

      <h2>2. Applicable pathway</h2>
      <div class="row"><span>Candidate pathway</span><b>${esc(decision.pathwayLabel)}</b></div>
      <div class="row"><span>Business status</span><b>${esc(decision.businessStatus)}</b></div>
      <div class="row"><span>Applicable framework</span><b>${esc(decision.applicableFramework ?? 'Not established')}</b></div>
      <div class="row"><span>Current registration process</span><b>${decision.registrationProcess ? 'Self-registration on intimation through the online service' : 'Not determined'}</b></div>
      <div class="row"><span>Process source</span><b>${esc(decision.processSource ?? '—')} · G.O.Ms.No.8 dated 23-06-2026 · Gazette 25-06-2026</b></div>
      <div class="row"><span>Readiness</span><b>${esc(decision.readiness)}</b></div>
      <div class="row"><span>Official submission</span><b>No</b></div>
      <div class="row"><span>Approval granted</span><b>No</b></div>
      <p>${esc(decision.summary)}</p>

      <h2>3. Why this pathway applies</h2>
      <div class="row"><span>Partial exemption (up to ten employees, G.O.Rt.No.383 dated 23-09-2025, Gazette 24-09-2025)</span><b>${decision.partialExemption === null ? 'Not determined' : decision.partialExemption ? 'Applies — partial only' : 'Does not apply'}</b></div>
      <div class="row"><span>Retained registration provisions</span><b>${decision.retainedRegistrationProvisions.length ? decision.retainedRegistrationProvisions.join(', ') : 'Section 3 applies directly'}</b></div>
      <div class="row"><span>Other retained sections</span><b>${decision.retainedSections.length ? decision.retainedSections.join(', ') : 'Not applied as a limited list'}</b></div>
      <div class="row"><span>Renewal position</span><b>${esc(decision.renewalStatus)} — no lifetime validity is claimed</b></div>
      <p>The partial exemption is not a complete exemption. Sections 3–6 cover registration, renewal, revocation or suspension and appeal. The registration procedure is self-registration on intimation; it is not a conventional approval granted by an authority.</p>
      <h3>Rule evaluations</h3>
      <table><thead><tr><th>Rule</th><th>Status</th><th>Outcome</th><th>Source</th></tr></thead><tbody>
        ${decision.rules
          .map(
            (r) =>
              `<tr><td>${esc(r.ruleId)} v${esc(r.version)}<br><span class="muted">${esc(r.title)}</span></td><td>${esc(r.status.replace('_', ' '))}</td><td>${esc(r.outcome)}</td><td>${esc(r.sourceId)} ${esc(r.clause)}</td></tr>`,
          )
          .join('')}
      </tbody></table>

      <h2>4. Other checks (separate from the main pathway)</h2>
      <div class="row"><span>Municipal trade licence</span><b>${esc(decision.municipalTradeLicence)}</b></div>
      <div class="row"><span>GST turnover check (adjacent, informational)</span><b>${esc(decision.gstTurnoverCheck)} · final determination ${esc(decision.gstFinalDetermination)}</b></div>
      <div class="row"><span>Udyam classification (optional opportunity)</span><b>${esc(decision.udyamCheck)}</b></div>
      <p>GST: Based on the currently confirmed turnover alone, the general ₹20 lakh threshold is not crossed. Other compulsory-registration conditions have not yet been fully evaluated. This is not a final tax opinion. Udyam: both investment and turnover limits must be evaluated; Udyam is not a compulsory document for Shops and Establishments registration.</p>

      <h2>5. Document checklist</h2>
      <table><thead><tr><th>Requirement</th><th>Applicability</th><th>Status</th><th>Source / clause</th></tr></thead><tbody>
        ${decision.requirements
          .map(
            (r) =>
              `<tr><td>${esc(r.name)}<br><span class="muted">${esc(r.description)}</span></td><td>${esc(r.applicability.replace('_', ' '))}</td><td>${esc(r.status.replace('_', ' '))}</td><td>${esc(r.sourceId)} · ${esc(r.clause)}</td></tr>`,
          )
          .join('')}
      </tbody></table>
      <p class="muted">Uploaded records: ${ctx.documents.length === 0 ? 'none yet' : ctx.documents.map((d) => `${esc(d.name)} (${esc(d.state.replace('_', ' '))}, consistency ${esc(d.checks.consistency)}, authenticity not independently verified)`).join('; ')}.</p>

      <h2>6. Mock application (self-registration on intimation)</h2>
      ${mockIntimation(ctx)}

      <h2>7. Escalation</h2>
      ${openEsc
        ? `<div class="row"><span>Reference</span><b>${esc(openEsc.id)} · ${esc(openEsc.issueCategory)}</b></div><p>${esc(openEsc.conflict)}</p><ul>${openEsc.evidence.map((e) => `<li>${esc(e)}</li>`).join('')}</ul><p><b>Requested clarification:</b> ${esc(openEsc.requestedClarification)}</p><p class="muted">Not dispatched to any government authority.</p>`
        : `<p><b>Unresolved questions:</b></p><ul>${decision.unresolved.map((u) => `<li>${esc(u)}</li>`).join('') || '<li>None recorded.</li>'}</ul><p><b>Recommended next step:</b> ${decision.readiness === 'READY_FOR_DRAFT' ? 'Prepare the mock intimation and submit it yourself through the official online service.' : 'Close the open questions and document gaps, or create a human-review escalation for the unresolved items.'}</p>`}

      <h2>8. Limitations</h2>
      <div class="banner"><b>This document is a regulatory-readiness aid. It is not an official government application, registration certificate or approval.</b> The business owner must submit through the official government service themselves. Rules are deterministic and limited to the Telangana Shops and Establishments journey for a tailoring shop. No other state rule pack, GST determination or municipal trade-licence rule pack is active. Parsing a document does not verify its authenticity with the issuer.</div>

      <h2>Evidence cited</h2>
      ${decision.evidence
        .map(
          (e) =>
            `<h3>${esc(e.clause)} — ${esc(e.title)} (v${esc(e.version)})</h3><p class="muted">${esc(e.authority)} · order/publication ${esc(e.publishedAt)} · operative date ${esc(e.effectiveAt)} · ${esc(e.page)} · source status ${esc(e.status)}</p><p>“${esc(e.extract)}”</p>`,
        )
        .join('')}

      <h2>Recent audit trail</h2>
      <table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Detail</th></tr></thead><tbody>
        ${ctx.audit
          .slice(0, 12)
          .map((a) => `<tr><td>${esc(a.at.slice(0, 16).replace('T', ' '))}</td><td>${esc(a.actor)}</td><td>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`)
          .join('')}
      </tbody></table>
    `;
  }

  if (kind === 'mock-application') {
    title = `Mock self-registration on intimation — ${profile.legalName}`;
    body = `
      <h1>Mock Self-Registration on Intimation</h1>
      <p class="muted">Case ${esc(ctx.caseId)} · ${esc(profile.legalName)} · Generated ${esc(ctx.generatedAt.slice(0, 16).replace('T', ' '))} UTC</p>
      <div class="banner"><span class="stamp">MOCK — NOT FILED</span> &nbsp; This document was generated locally for demonstration. It has not been submitted to TG-iPASS or any authority, and it grants no registration or approval.</div>
      ${mockIntimation(ctx)}
    `;
  }

  if (kind === 'escalation') {
    const e = ctx.escalation;
    title = `Escalation Request — ${e?.id ?? 'Draft'}`;
    body = `
      <h1>Human Review / Escalation Request</h1>
      <p class="muted">${esc(e?.id ?? 'Draft')} · Case ${esc(ctx.caseId)} · ${esc(profile.legalName)}</p>
      <div class="banner"><b>Not dispatched.</b> No authorised channel to a government authority is connected. This document records an internal human-review request only. No authority has been contacted.</div>
      <h2>1. Business snapshot</h2>
      <div class="grid">
        <div>${fieldRow('Business', profile.legalName, 'confirmed')}</div>
        <div>${fieldRow('Activity', profile.activity, 'confirmed')}</div>
        <div>${fieldRow('Jurisdiction', formatState(profile), profile.state ? 'confirmed' : 'pending')}</div>
        <div>${fieldRow('Turnover', formatCrore(profile.turnoverCrore), 'confirmed')}</div>
        <div>${fieldRow('Reported workforce', profile.reportedWorkers === null ? 'Not provided' : String(profile.reportedWorkers), 'confirmed')}</div>
        <div>${fieldRow('Verified employee count', decision.employeeCount === null ? 'Not established' : String(decision.employeeCount), decision.employeeCountStatus === 'CONFIRMED' ? 'confirmed' : 'pending')}</div>
      </div>
      <h2>2. Unresolved question</h2>
      <div class="row"><span>Category</span><b>${esc(e?.issueCategory ?? '—')}</b></div>
      <div class="row"><span>Relevant rule</span><b>${esc(e?.ruleId ?? '—')}</b></div>
      <div class="row"><span>Status</span><b>${esc((e?.status ?? 'open').replace('_', ' '))}</b></div>
      <p>${esc(e?.conflict ?? '')}</p>
      <h2>3. Supporting sources and conflicting information</h2>
      <ul>${(e?.evidence ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h2>4. Missing supporting document / facts needed</h2>
      <ul>${decision.missingDocs.map((m) => `<li>${esc(m)}</li>`).join('') || '<li>No missing document flagged; clarification of facts is needed.</li>'}</ul>
      <h2>5. Recommended next step / requested clarification</h2>
      <p>${esc(e?.requestedClarification ?? '')}</p>
      <h2>Reviewer notes</h2>
      <ul>${(e?.notes ?? []).map((n) => `<li>${esc(n.author)} · ${esc(n.at.slice(0, 16).replace('T', ' '))} — ${esc(n.text)}</li>`).join('') || '<li>No notes yet.</li>'}</ul>
    `;
  }

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${STYLE}</style></head><body><div class="sheet">${body}<div class="footer">NiyamSetu — regulatory-readiness demonstration output. Fictional business data (Lakshmi Tailoring Shop). Not an official government service. Not an official application, registration certificate or approval. Generated ${esc(ctx.generatedAt)}.</div></div></body></html>`;
  return { title, html };
}

export function downloadHtml(fileName: string, html: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function printHtml(html: string): void {
  const w = window.open('', '_blank', 'width=900,height=1000');
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  window.setTimeout(() => {
    try {
      w.print();
    } catch {
      /* print is optional */
    }
  }, 350);
}

function known(v: unknown): 'confirmed' | 'pending' {
  return v ? 'confirmed' : 'pending';
}
