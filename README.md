# NiyamSetu X

**AI-powered Regulatory Intelligence and Government Interface Navigator — demo build.**

NiyamSetu X is a dark enterprise web app that helps Indian MSMEs prepare for food-safety
compliance. The demo case is a fictional business, **Annapurna Foods Pvt. Ltd.**, and the
journey covers FSSAI registration and licensing readiness.

> **Demo notice.** All businesses, people, documents, sources and decisions are fictional
> and for demonstration only. NiyamSetu X is **not** an official FSSAI service. It never
> files an application and never claims an approval. Draft reports are labelled
> **MOCK — NOT FILED**. Voice input without a speech provider is labelled as a demo
> transcription. Document authenticity is always `not_verified`.

## Quick start

Requirements: Node 18+ and Python 3.11+.

### Frontend (works alone)

```bash
cd frontend
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. With no `VITE_API_URL`, the app uses its built-in
deterministic demo backend. All state is saved in the browser (`localStorage`), and
uploaded documents never leave the browser.

### Backend (optional, for API demos)

```bash
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --port 8000
```

- API: <http://127.0.0.1:8000/api/v1>
- Swagger: <http://127.0.0.1:8000/docs>
- Uses SQLite by default (`backend/niyamsetu.db`). Set `DATABASE_URL` for PostgreSQL.
- To connect the UI to the API, copy `frontend/.env.example` to `frontend/.env` and
  keep `VITE_API_URL=http://127.0.0.1:8000`. In Settings, use **Test connection**.
- Alembic migration: `cd backend && alembic upgrade head` (optional; the app creates
  tables on startup for the demo).

All backend responses use the envelope `{ "data": ..., "meta": { "demo": true, "ruleset": ... } }`.

## Tests and checks

```bash
cd frontend && npx tsc --noEmit && npm run build
cd backend && python -m unittest discover -s tests -v
```

- `backend/tests/test_engine.py` — 12 deterministic rule-engine tests.
- `backend/tests/test_api.py` — API smoke tests on a temporary SQLite database.

## Screens

| Route | Purpose |
| --- | --- |
| `/dashboard` | Case overview, workflow progress, next actions, recent activity |
| `/business-twin` | Confirmed business facts with source, provenance and version history |
| `/consultation` | Voice/text consultation in Telugu, Hindi, English or code-mixed speech |
| `/regulatory` | Applicable rules, pathway, forms and missing requirements |
| `/documents` | Upload, extract, compare and validate documents |
| `/readiness` | Readiness checks and mock report generation (decision pack, mock Form A/B) |
| `/simulator` | "What if" changes with live deterministic results and commit/reset |
| `/research-lab` | Regulatory sources, clause extraction, rule registry and human approval |
| `/escalations` | Human-review escalation requests (never dispatched externally) |
| `/settings` | Backend connection, audit export, reset demo data, disclosures |

The sidebar has a case selector and the top bar has a breadcrumb, command launcher
(`Ctrl/Cmd + K`), notifications and profile.

## Deterministic rule engine

The statutory decision is **not** made by an LLM. It is a versioned, rule-based engine
(`ruleset fssai-general-demo@2.1.0`) written twice with the same logic:

- frontend: `frontend/src/services/regulatory/engine.ts`
- backend: `backend/app/rules/engine.py`

General manufacturing bands (demo):

| Annual turnover | Pathway | Form |
| --- | --- | --- |
| ≤ ₹1.5 crore | Registration | Form A |
| > ₹1.5 crore and ≤ ₹50 crore | State licence | Form B |
| > ₹50 crore | Central licence | Form B |

Special conditions that can raise the pathway or hold the decision:

- proprietary food, non-specified ingredients or ingredients that are not standardised;
- import activity;
- grain, cereal or pulse milling (minimum State licence);
- an unresolved product or ingredient classification holds the decision;
- non-specified food without product approval gives Central pathway plus an unmet prerequisite;
- more than one premises is handled as a condition and does not change the band;
- exporting does not by itself force a Central licence.

Each decision returns a deterministic `decisionId`, the triggered rules, missing
documents, unmet prerequisites, unresolved questions, pending requirements and
conditions. Simulation decisions start with `SIM-`. The rule registry contains one
pending rule (`R-FSSAI-031`) that cannot be approved until its tests pass.

## Demo scenarios

All scenarios start from a fresh baseline, so each one is reproducible. Reset from
Settings or use **Simulate** presets. The baseline outcome is **Registration, Form A,
status conditional** (the application-preparation requirement is pending).

| ID | Change | Expected outcome |
| --- | --- | --- |
| S1 | Turnover ₹2 crore | State licence, Form B |
| S2 | Remove layout plan and machinery list | Missing-document list includes both |
| S3 | Add unresolved ingredient, classification unconfirmed | Decision held — needs clarification |
| S4 | Non-specified food without product approval | Central pathway plus unmet prerequisite |
| S5 | Conflicting premises addresses in documents | Escalation, needs clarification |
| B1 | Superseded regulatory source | Shown as superseded and not used as active basis |
| B2 | Legal name inconsistency | Consistency check fails, document needs review |

## Voice, documents and reports

- **Voice consultation** uses the browser speech engine when available. Without it, a
  labelled demo transcription workflow and text fallback are shown. The ten states
  cover idle, permission, listening, transcribing, extracting, confirming, saving,
  speaking, error and unsupported. Numbers are always proposed as candidates and are
  saved only after explicit owner confirmation.
- **Documents** accept PDF, JPG and PNG up to 10 MB by drag-drop or file picker. The
  workflow is uploaded → processing → extracted → compared → validated or needs_review.
  Checks are presence, legibility, completeness, relevance, consistency and authenticity.
  Authenticity is always `not_verified`.
- **Reports** (decision pack, mock Form A/B, escalation request) are generated locally
  in the browser as styled HTML with a print-to-PDF option. They are clearly marked
  mock and not filed.

## API overview (`/api/v1`)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Service and provider status |
| GET | `/demo/seed` | Re-seed reference data and the demo case |
| POST | `/cases` | Create a case |
| GET | `/cases/{id}` | Case summary with decision |
| GET | `/cases/{id}/profile` | Business twin and versions |
| PATCH | `/cases/{id}/facts` | Update confirmed facts, bump version, re-evaluate |
| GET, POST | `/cases/{id}/messages` | Consultation messages and extracted candidates |
| POST | `/cases/{id}/voice` | Demo voice transcript and candidate extraction (422 without text) |
| GET, POST | `/cases/{id}/documents` | List and add documents |
| DELETE | `/cases/{id}/documents/{docId}` | Remove a document and re-evaluate |
| POST | `/cases/{id}/evaluate` | Run the deterministic engine |
| GET | `/cases/{id}/decision` | Current decision |
| POST | `/cases/{id}/simulate` | Simulate changes without saving |
| POST | `/cases/{id}/draft` | Generate `decision-pack` or `mock-application` |
| GET, POST | `/cases/{id}/escalations` | List and create escalations |
| PATCH | `/escalations/{id}` | Update escalation status or add a note |
| GET | `/cases/{id}/decision-pack` | Full decision pack |
| GET | `/cases/{id}/audit` | Audit log |
| GET, POST | `/admin/sources` | Regulatory sources (read/add) |
| GET | `/admin/rules` | Rule registry |
| POST | `/admin/rules/{id}/tests` | Mark rule tests as passed |
| POST | `/admin/rules/{id}/review` | Approve, reject or request changes (409 until tests pass) |

## Project layout

```
backend/
  app/           FastAPI app, models, schemas, seed, rules, extraction
  alembic/       Initial migration
  tests/         Engine and API tests
frontend/
  src/
    app/         Router and providers
    components/  Shell, sidebar, top bar, command palette, UI kit
    pages/       The 10 screens
    services/    Rule engine, sources, seed, API client, voice, reports
    stores/      Zustand state (persisted demo)
    hooks/       Derived decision
    types/       Shared TypeScript types
```

## Providers and deployment

- External speech (`BHASHINI_API_KEY`) and LLM (`LLM_API_KEY`) keys are optional.
  Without them, the app runs in deterministic demo mode and says so in the UI.
- Backend environment variables are listed in `backend/.env.example`; the frontend
  variables are in `frontend/.env.example`.
- `backend/Dockerfile` gives a simple container build. PostgreSQL/pgvector can replace
  SQLite by setting `DATABASE_URL`.

## Known limits

- Demo data only. No real FSSAI portal, payment, filing or approval.
- Document parsing and authenticity checks are simulated, not real.
- Uploaded files stay in the browser session and are not sent to the backend.
- Speech recognition depends on the browser; without it the demo workflow is labelled.
