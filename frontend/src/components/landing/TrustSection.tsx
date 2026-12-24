import { Check, ShieldCheck, X } from 'lucide-react';
import { Reveal } from './Reveal';

const PRINCIPLES = [
  {
    index: '01',
    title: 'Official-source grounding',
    copy: 'Requirements trace back to versioned source records. The demonstration corpus is labelled and kept separate from live official material.',
  },
  {
    index: '02',
    title: 'Deterministic regulatory rules',
    copy: 'The same confirmed facts and the same ruleset version produce the same candidate pathway. No black-box guesswork.',
  },
  {
    index: '03',
    title: 'Versioned regulatory evidence',
    copy: 'Facts, documents and decisions carry provenance, timestamps and version history, so a conclusion can be reconstructed later.',
  },
  {
    index: '04',
    title: 'Human intervention for unresolved cases',
    copy: 'Ambiguity, conflicts and unresolved classifications route to a person for clarification — not to an automatic guess.',
  },
  {
    index: '05',
    title: 'Transparent limitations',
    copy: 'Document checks test presence, consistency and relevance. Authenticity is not independently verified with the issuing authority.',
  },
];

/**
 * Section 07 — trust and transparency. Boundaries are stated in plain language,
 * alongside the evidential principles that shape the product.
 */
export function TrustSection() {
  return (
    <section id="trust" className="lp-section lp-trust" aria-labelledby="trust-title">
      <div className="lp-container">
        <div className="lp-trust-grid">
          <div className="lp-trust-intro">
            <Reveal>
              <p className="lp-kicker">
                <span>07</span>
                <i />
                Trust &amp; transparency
              </p>
              <h2 id="trust-title" className="lp-h2">
                Intelligence with boundaries. <em>Decisions with evidence.</em>
              </h2>
              <p className="lp-lead">
                NiyamSetu X is built to make regulatory readiness explainable — not to overstate what software can decide.
              </p>
            </Reveal>

            <Reveal className="lp-boundary" y={22} delay={0.08}>
              <div className="lp-boundary-head">
                <span className="lp-boundary-mark" aria-hidden="true"><ShieldCheck size={17} strokeWidth={1.6} /></span>
                <div>
                  <p className="lp-mini-label">The boundary</p>
                  <h3>What the platform is — and is not.</h3>
                </div>
              </div>
              <div className="lp-boundary-cols">
                <div>
                  <p className="lp-boundary-label is-do">It helps you</p>
                  <ul>
                    {[
                      'Build a confirmed business model',
                      'Interpret versioned requirements',
                      'Prepare an evidence-backed readiness plan',
                    ].map((item) => (
                      <li key={item}><Check size={13} strokeWidth={2} /> {item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="lp-boundary-label is-dont">It does not</p>
                  <ul>
                    {[
                      'Grant licences, approvals or registrations',
                      'Replace government authorities',
                      'Verify authenticity with the issuer',
                    ].map((item) => (
                      <li key={item}><X size={13} strokeWidth={2} /> {item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </Reveal>
          </div>

          <div className="lp-trust-list">
            {PRINCIPLES.map((principle, i) => (
              <Reveal key={principle.index} className="lp-trust-principle" delay={i * 0.045} y={22} amount={0.3}>
                <span className="lp-trust-index">{principle.index}</span>
                <div>
                  <h3>{principle.title}</h3>
                  <p>{principle.copy}</p>
                </div>
                <span className="lp-trust-rule" aria-hidden="true" />
              </Reveal>
            ))}
          </div>
        </div>

        <Reveal className="lp-disclaimer" y={20}>
          <span className="lp-disclaimer-mark" aria-hidden="true">!</span>
          <p>
            <strong>NiyamSetu X supports regulatory readiness and preparation.</strong> It does not grant licences, approvals or registrations, and it does not replace government authorities. This site and workspace use fictional demonstration data and are not an official FSSAI service.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
