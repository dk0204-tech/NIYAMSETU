import type { AuditEntry, BusinessProfile, Decision, DocumentItem, Escalation, TwinVersion } from '@/types';
import { formatCrore } from '@/services/regulatory/engine';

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

function applicationForm(ctx: ReportContext) {
  const { profile, decision } = ctx;
  const isA = decision.form === 'Form A';
  return `
    <h2>${isA ? 'Form A — Basic Registration (Mock)' : 'Form B — Licence Application (Mock)'}</h2>
    <p class="muted">Prepared from the business twin. All fields are demo data. This is not an FSSAI submission.</p>
    <h3>1. Applicant details</h3>
    ${fieldRow('Legal name', profile.legalName, 'confirmed')}
    ${fieldRow('Entity type', profile.entityType, 'confirmed')}
    ${fieldRow('Registration number', profile.registrationNumber, 'confirmed')}
    ${fieldRow('Premises address', profile.address, 'confirmed')}
    ${fieldRow('State', profile.state, 'confirmed')}
    ${fieldRow('Authorised signatory', 'Ravi Kumar Annapurna, Managing Director', 'unconfirmed')}
    <h3>2. Business and product details</h3>
    ${fieldRow('Activity', profile.activity, 'confirmed')}
    ${fieldRow('Products', profile.products.join('; '), 'confirmed')}
    ${fieldRow('Food category', profile.productCategory, profile.classificationConfirmed ? 'confirmed' : 'unconfirmed')}
    ${fieldRow('Annual turnover', formatCrore(profile.turnoverCrore), 'confirmed')}
    ${fieldRow('Production capacity', `${profile.capacityKgPerDay} kg/day`, 'confirmed')}
    ${fieldRow('Number of premises', String(profile.premisesCount), 'confirmed')}
    ${fieldRow('Importing / Exporting', `${profile.importing ? 'Yes' : 'No'} / ${profile.exporting ? 'Yes' : 'No'}`, 'confirmed')}
    <h3>3. Documents attached</h3>
    <table>
      <thead><tr><th>Document</th><th>File</th><th>Status</th><th>Consistency</th></tr></thead>
      <tbody>
        ${ctx.documents
          .map(
            (d) =>
              `<tr><td>${esc(d.name)}</td><td>${esc(d.fileName)}</td><td>${esc(d.state.replace('_', ' '))}</td><td>${esc(d.checks.consistency)}</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>
    ${!isA ? `<h3>4. Additional licence particulars</h3>${fieldRow('List of directors', 'Ravi Kumar Annapurna (demo)', 'pending')}${fieldRow('Food safety management plan', 'Uploaded in application preparation', 'pending')}${fieldRow('Layout plan & machinery details', decision.missingDocs.some((m) => /layout|machinery/i.test(m)) ? 'Missing' : 'Provided', decision.missingDocs.some((m) => /layout|machinery/i.test(m)) ? 'missing' : 'confirmed')}` : ''}
    <h3>${isA ? '4' : '5'}. Declaration</h3>
    <p>I declare that the information given above is true to the best of my knowledge. The unit will comply with the Food Safety and Standards Act, 2006 and rules made thereunder.</p>
    ${fieldRow('Signature', 'Pending — mock document only', 'pending')}
  `;
}

export function buildReportHtml(kind: ReportKind, ctx: ReportContext): { title: string; html: string } {
  const { profile, decision } = ctx;
  let title = '';
  let body = '';

  if (kind === 'decision-pack') {
    title = `Readiness Decision Pack — ${profile.legalName}`;
    body = `
      <h1>Regulatory Readiness Decision Pack</h1>
      <p class="muted">Case ${esc(ctx.caseId)} · Business ${esc(ctx.businessId)} · Twin v${ctx.twinVersion} · Generated ${esc(ctx.generatedAt.slice(0, 16).replace('T', ' '))} UTC</p>
      <div class="banner"><b>Demonstration document.</b> Fictional business data. No application has been filed with FSSAI or any authority. Authenticity of uploaded documents is not independently verified.</div>
      <h2>A. Business snapshot</h2>
      <div class="grid">
        <div>${fieldRow('Legal name', profile.legalName, 'confirmed')}</div>
        <div>${fieldRow('Entity type', profile.entityType, 'confirmed')}</div>
        <div>${fieldRow('State', profile.state, 'confirmed')}</div>
        <div>${fieldRow('Annual turnover', formatCrore(profile.turnoverCrore), 'confirmed')}</div>
        <div>${fieldRow('Capacity', `${profile.capacityKgPerDay} kg/day`, 'confirmed')}</div>
        <div>${fieldRow('Premises', String(profile.premisesCount), 'confirmed')}</div>
      </div>
      <h2>B. Candidate pathway</h2>
      <div class="row"><span>Candidate pathway</span><b>${esc(decision.pathwayLabel)} (${esc(decision.form)})</b></div>
      <div class="row"><span>Evaluation status</span><b>${esc(decision.status.replace('_', ' '))}</b></div>
      <div class="row"><span>Decision ID</span><b>${esc(decision.decisionId)}</b></div>
      <div class="row"><span>Ruleset</span><b>${esc(decision.rulesetVersion)}</b></div>
      <p>${esc(decision.summary)}</p>
      <h2>C. Rule evaluations</h2>
      <table><thead><tr><th>Rule</th><th>Status</th><th>Outcome</th><th>Source</th></tr></thead><tbody>
        ${decision.rules
          .map(
            (r) =>
              `<tr><td>${esc(r.ruleId)} v${esc(r.version)}<br><span class="muted">${esc(r.title)}</span></td><td>${esc(r.status.replace('_', ' '))}</td><td>${esc(r.outcome)}</td><td>${esc(r.sourceId)} ${esc(r.clause)}</td></tr>`,
          )
          .join('')}
      </tbody></table>
      <h2>D. Requirements</h2>
      <table><thead><tr><th>Requirement</th><th>Applicability</th><th>Status</th><th>Clause</th></tr></thead><tbody>
        ${decision.requirements
          .map(
            (r) =>
              `<tr><td>${esc(r.name)}<br><span class="muted">${esc(r.description)}</span></td><td>${esc(r.applicability.replace('_', ' '))}</td><td>${esc(r.status.replace('_', ' '))}</td><td>${esc(r.clause)}</td></tr>`,
          )
          .join('')}
      </tbody></table>
      <h2>E. Open items</h2>
      <p><b>Missing documents:</b> ${esc(decision.missingDocs.join('; ') || 'None')}</p>
      <p><b>Unmet prerequisites:</b> ${esc(decision.unmet.join('; ') || 'None')}</p>
      <p><b>Unresolved conditions:</b> ${esc(decision.unresolved.join(' ') || 'None')}</p>
      <h2>F. Evidence cited</h2>
      ${decision.evidence
        .map(
          (e) =>
            `<h3>${esc(e.clause)} — ${esc(e.title)} (v${esc(e.version)})</h3><p class="muted">${esc(e.authority)} · published ${esc(e.publishedAt)} · effective ${esc(e.effectiveAt)} · ${esc(e.page)} · ${esc(e.status)}</p><p>“${esc(e.extract)}”</p>`,
        )
        .join('')}
      <h2>G. Recent audit trail</h2>
      <table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Detail</th></tr></thead><tbody>
        ${ctx.audit
          .slice(0, 12)
          .map((a) => `<tr><td>${esc(a.at.slice(0, 16).replace('T', ' '))}</td><td>${esc(a.actor)}</td><td>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`)
          .join('')}
      </tbody></table>
    `;
  }

  if (kind === 'mock-application') {
    title = `Mock ${decision.form} — ${profile.legalName}`;
    body = `
      <h1>${esc(decision.form)} — Mock Application</h1>
      <p class="muted">Case ${esc(ctx.caseId)} · ${esc(profile.legalName)} · Generated ${esc(ctx.generatedAt.slice(0, 16).replace('T', ' '))} UTC</p>
      <div class="banner"><span class="stamp">MOCK — NOT FILED</span> &nbsp; This application was generated locally for demonstration. It has not been submitted to FSSAI.</div>
      ${applicationForm(ctx)}
    `;
  }

  if (kind === 'escalation') {
    const e = ctx.escalation;
    title = `Escalation Request — ${e?.id ?? 'Draft'}`;
    body = `
      <h1>Human Review / Escalation Request</h1>
      <p class="muted">${esc(e?.id ?? 'Draft')} · Case ${esc(ctx.caseId)} · ${esc(profile.legalName)}</p>
      <div class="banner"><b>Not dispatched.</b> No authorised channel to FSSAI or any government authority is connected. This document records an internal human-review request only.</div>
      <h2>Issue</h2>
      <div class="row"><span>Category</span><b>${esc(e?.issueCategory ?? '—')}</b></div>
      <div class="row"><span>Relevant rule</span><b>${esc(e?.ruleId ?? '—')}</b></div>
      <div class="row"><span>Status</span><b>${esc((e?.status ?? 'open').replace('_', ' '))}</b></div>
      <p>${esc(e?.conflict ?? '')}</p>
      <h2>Evidence</h2>
      <ul>${(e?.evidence ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h2>Requested clarification</h2>
      <p>${esc(e?.requestedClarification ?? '')}</p>
      <h2>Reviewer notes</h2>
      <ul>${(e?.notes ?? []).map((n) => `<li>${esc(n.author)} · ${esc(n.at.slice(0, 16).replace('T', ' '))} — ${esc(n.text)}</li>`).join('') || '<li>No notes yet.</li>'}</ul>
    `;
  }

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${STYLE}</style></head><body><div class="sheet">${body}<div class="footer">NiyamSetu X — demonstration output. Fictional business data (Annapurna Foods Pvt. Ltd.). Not an official FSSAI service. Generated ${esc(ctx.generatedAt)}.</div></div></body></html>`;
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
